// H9 Control • macOS 12+
#ifdef CROSS_BUILD
#import "Mac.h"
#else
#import <Cocoa/Cocoa.h>
#import <IOBluetooth/IOBluetooth.h>
#import <CoreBluetooth/CoreBluetooth.h>
#import <CoreAudio/CoreAudio.h>
#import <Carbon/Carbon.h>
#import <WebKit/WebKit.h>
#import <ServiceManagement/ServiceManagement.h>
#endif
#include <stdlib.h>
#include "Recovery.h"
#define F(...) [NSString stringWithFormat:__VA_ARGS__]
#define Defaults [NSUserDefaults standardUserDefaults]
static double now(void) { return [NSDate timeIntervalSinceReferenceDate]; }

static UInt32 number(AudioObjectID device, UInt32 prop) {
    AudioObjectPropertyAddress a={prop,kAudioObjectPropertyScopeGlobal,0};
    UInt32 value=0,size=sizeof(value);
    return AudioObjectGetPropertyData(device,&a,0,NULL,&size,&value)?0:value;
}
static NSString *audioString(AudioObjectID device, UInt32 prop) {
    AudioObjectPropertyAddress a={prop,kAudioObjectPropertyScopeGlobal,0};
    CFStringRef str=NULL;
    UInt32 size=sizeof(str);
    if(AudioObjectGetPropertyData(device,&a,0,NULL,&size,&str)) return nil;
    return CFBridgingRelease(str);
}
static NSString *plain(NSString *s) {
    return [[s.lowercaseString stringByReplacingOccurrencesOfString:@"-" withString:@""]
            stringByReplacingOccurrencesOfString:@":" withString:@""];
}
static AudioDeviceID findOutput(IOBluetoothDevice *target) {
    AudioObjectPropertyAddress list={kAudioHardwarePropertyDevices,kAudioObjectPropertyScopeGlobal,0};
    AudioObjectPropertyAddress streams={kAudioDevicePropertyStreams,kAudioObjectPropertyScopeOutput,0};
    UInt32 size=0;
    if(AudioObjectGetPropertyDataSize(kAudioObjectSystemObject,&list,0,NULL,&size)||!size) return 0;
    AudioDeviceID *ids=malloc(size);
    if(!ids) return 0;
    NSString *address=plain(target.addressString), *name=target.name.lowercaseString;
    AudioDeviceID match=0, fallback=0;
    unsigned matches=0;
    if(!AudioObjectGetPropertyData(kAudioObjectSystemObject,&list,0,NULL,&size,ids)){
        for(UInt32 i=0;i<size/sizeof(*ids);i++){
            UInt32 kind=number(ids[i],kAudioDevicePropertyTransportType);
            if(kind!=kAudioDeviceTransportTypeBluetooth && kind!=kAudioDeviceTransportTypeBluetoothLE) continue;
            UInt32 bytes=0;
            if(AudioObjectGetPropertyDataSize(ids[i],&streams,0,NULL,&bytes)||!bytes) continue;
            NSString *uid=plain(audioString(ids[i],kAudioDevicePropertyDeviceUID));
            if(address.length==12 && [uid containsString:address]) { match=ids[i]; break; }
            if(name.length && [audioString(ids[i],kAudioObjectPropertyName).lowercaseString isEqualToString:name]){
                fallback=ids[i]; matches++;
            }
        }
    }
    free(ids);
    return match?match:(matches==1?fallback:0);
}
static OSStatus setOutput(AudioDeviceID target) {
    AudioObjectPropertyAddress a={kAudioHardwarePropertyDefaultOutputDevice,kAudioObjectPropertyScopeGlobal,0};
    return AudioObjectSetPropertyData(kAudioObjectSystemObject,&a,0,NULL,sizeof(target),&target);
}

// The Mac's own output volume, 0 to 100, or -1 when the output has none to set.
static BOOL volumeAddress(AudioDeviceID device, AudioObjectPropertyAddress *a) {
    for(UInt32 element=0;element<3;element++){
        *a=(AudioObjectPropertyAddress){kAudioDevicePropertyVolumeScalar,kAudioDevicePropertyScopeOutput,element};
        if(AudioObjectHasProperty(device,a)) return YES;
    }
    return NO;
}
static int readVolume(void) {
    AudioDeviceID device=number(kAudioObjectSystemObject,kAudioHardwarePropertyDefaultOutputDevice);
    AudioObjectPropertyAddress a;
    Float32 level=0; UInt32 size=sizeof(level);
    if(!device || !volumeAddress(device,&a) || AudioObjectGetPropertyData(device,&a,0,NULL,&size,&level)) return -1;
    return (int)(level*100+0.5);
}
static void writeVolume(int percent) {
    AudioDeviceID device=number(kAudioObjectSystemObject,kAudioHardwarePropertyDefaultOutputDevice);
    AudioObjectPropertyAddress a;
    if(!device || !volumeAddress(device,&a)) return;
    Float32 level=MAX(0,MIN(100,percent))/100.0f;
    // Left and right are separate on some outputs; the main element moves both where there is one.
    UInt32 last=a.mElement?2:0;
    for(UInt32 element=a.mElement;element<=last;element++){
        a.mElement=element;
        if(AudioObjectHasProperty(device,&a)) AudioObjectSetPropertyData(device,&a,0,NULL,sizeof(level),&level);
    }
}
// Runs AppleScript without holding up the app. The answer comes back on the main thread.
static void script(NSArray<NSString*> *lines, void (^done)(NSString *answer)) {
    NSTask *task=[NSTask new];
    NSMutableArray *arguments=[NSMutableArray new];
    for(NSString *line in lines){ [arguments addObject:@"-e"]; [arguments addObject:line]; }
    task.executableURL=[NSURL fileURLWithPath:@"/usr/bin/osascript"];
    task.arguments=arguments;
    NSPipe *pipe=[NSPipe pipe];
    task.standardOutput=pipe; task.standardError=[NSFileHandle fileHandleWithNullDevice];
    task.terminationHandler=^(NSTask *finished){
        NSData *data=[pipe.fileHandleForReading readDataToEndOfFile];
        NSString *answer=[[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
        answer=[answer stringByTrimmingCharactersInSet:[NSCharacterSet newlineCharacterSet]];
        if(done) dispatch_async(dispatch_get_main_queue(),^{ done(finished.terminationStatus?nil:answer); });
    };
    if(![task launchAndReturnError:nil] && done) done(nil);
}
static BOOL musicOpen(void) {
    return [NSRunningApplication runningApplicationsWithBundleIdentifier:@"com.apple.Music"].count>0;
}

// A window with no title bar that can still take the keyboard.
@interface KeyPanel:NSPanel
@end
@implementation KeyPanel
-(BOOL)canBecomeKeyWindow { return YES; }
@end

@interface H9Controller:NSObject
#ifndef CROSS_BUILD
<NSMenuDelegate,WKScriptMessageHandler,NSWindowDelegate,CBCentralManagerDelegate,CBPeripheralDelegate>
#endif
{
    NSStatusItem *bar;
    NSMenu *mainMenu,*devices,*history;
    NSMenuItem *label,*state,*detail,*connect,*recover,*releaseItem,*watch,*route,*key,*pick,*audio;
    NSMenuItem *lines[10];
    NSMutableArray<NSString*> *events;
    NSDateFormatter *clock;
    IOBluetoothDevice *target;
    NSString *saved,*notice;
    Session session;
    double lastScan,releaseUntil,noticeUntil,lastTick;
    NSInteger previousStatus;
    BOOL known,up,ready,active,busy,armed,autoRoute,releasing,pendingRelease,handlerOK;
    NSUInteger token;
    EventHotKeyRef hotKey;
    // The panel, the island under the menu bar, and what they are told.
    NSPanel *panelWindow,*islandWindow;
    WKWebView *panelView,*islandView;
    BOOL panelReady,islandReady,islandHeld,warned;
    NSString *island,*offReason,*since,*lastSeen;
    NSUInteger islandTurn;
    NSMutableArray<NSDictionary*> *activity;
    NSArray<IOBluetoothDevice*> *paired;
    double closedAt;
    // Read from the headphones over Low Energy. Reads only: nothing is written and nothing is subscribed to.
    CBCentralManager *central;
    CBPeripheral *headset;
    CBCharacteristic *batteryValue,*statusValue;
    NSMutableArray<NSNumber*> *batteryReadings;
    int battery,noise;
    double lastRead,scanUntil;
    // Apple Music.
    NSDictionary *music;
    NSString *artworkFor;
    double musicAt,lastMusic;
    BOOL musicBusy;
}
-(void)start;
-(void)tick:(id)sender;
-(void)shortcut;
-(void)push;
-(void)showIsland:(NSString*)event;
-(void)askMusic;
@end

static OSStatus pressed(EventHandlerCallRef call,EventRef event,void *context) {
    [(__bridge H9Controller*)context shortcut]; return 0;
}
static NSImage *symbol(NSString *name) {
    return name?[NSImage imageWithSystemSymbolName:name accessibilityDescription:nil]:nil;
}
@implementation H9Controller
-(NSMenuItem*)item:(NSMenu*)menu title:(NSString*)name icon:(NSString*)icon action:(SEL)action {
    NSMenuItem *m=[[NSMenuItem alloc] initWithTitle:name action:action keyEquivalent:@""];
    if(action) m.target=self;
    m.enabled=action!=NULL; m.image=symbol(icon); [menu addItem:m]; return m;
}
-(NSMenu*)menu:(NSString*)name {
    NSMenu *m=[[NSMenu alloc] initWithTitle:name]; m.autoenablesItems=NO; return m;
}
-(void)log:(NSString*)text {
    [events addObject:F(@"%@   %@",[clock stringFromDate:[NSDate date]],text)];
    if(events.count>120) [events removeObjectAtIndex:0];
    NSDateFormatter *short_=[NSDateFormatter new]; short_.dateFormat=@"HH:mm";
    [activity insertObject:@{@"time":[short_ stringFromDate:[NSDate date]],@"text":text} atIndex:0];
    if(activity.count>8) [activity removeLastObject];
    for(NSUInteger i=0;i<10;i++){
        lines[i].hidden=i>=events.count;
        if(i<events.count) lines[i].title=events[events.count-1-i];
    }
}
-(void)notify:(NSString*)s {
    notice=s; noticeUntil=now()+7; [self log:s];
}
-(void)start {
    events=[NSMutableArray new]; clock=[NSDateFormatter new]; clock.dateFormat=@"HH:mm:ss";
    activity=[NSMutableArray new]; batteryReadings=[NSMutableArray new]; battery=-1; noise=-1; offReason=@"timeout";
    [Defaults registerDefaults:@{@"s.reconnect":@YES,@"s.lowWarning":@YES,@"s.notices":@YES,@"s.aurora":@YES,
        @"o.menuBarBattery":@YES,@"o.appearance":@"auto",@"o.warnAt":@15,@"o.tryFor":@30}];
    saved=[Defaults stringForKey:@"deviceAddress"];
    autoRoute=![Defaults boolForKey:@"manualOutput"];
    bar=[[NSStatusBar systemStatusBar] statusItemWithLength:-1.0];
    bar.button.image=symbol(@"headphones"); bar.button.imagePosition=2;
    mainMenu=[self menu:@"H9 Control"]; mainMenu.delegate=self;
#define ADD(title_,icon_,act_) [self item:mainMenu title:title_ icon:icon_ action:act_]
#define SEP [mainMenu addItem:[NSMenuItem separatorItem]]
    label=ADD(@"H9 Control",nil,NULL);
    state=ADD(@"Checking Bluetooth…",nil,NULL);
    detail=ADD(@"",nil,NULL);
    SEP;
    connect=ADD(@"Connect", @"link", @selector(connectNow:));
    recover=ADD(@"Recover for 30 Seconds",@"arrow.clockwise",@selector(recover:));
    releaseItem=ADD(@"Disconnect for iPhone",@"iphone",@selector(disconnect:));
    audio=ADD(@"Use as Sound Output",@"speaker.wave.2",@selector(useOutput:));
    SEP;
    watch=ADD(@"Retry on Next Drop",nil,@selector(toggleWatch:));
    route=ADD(@"Select Output on Connect",nil,@selector(toggleRoute:));
    key=ADD(@"Recovery Shortcut    ⌃⌥⌘H",nil,@selector(toggleKey:));
    SEP;
    pick=ADD(@"Choose Headphones",@"headphones",NULL);
    devices=[self menu:@"Choose Headphones"]; pick.submenu=devices; pick.enabled=YES;
    NSMenuItem *recent=ADD(@"Activity",@"waveform.path.ecg",NULL);
    history=[self menu:@"Activity"]; recent.submenu=history; recent.enabled=YES;
    for(int i=0;i<10;i++) lines[i]=[self item:history title:@"" icon:nil action:NULL];
    [history addItem:[NSMenuItem separatorItem]];
    [self item:history title:@"Copy Session Log" icon:@"doc.on.doc" action:@selector(copyLog:)];
    ADD(@"Bluetooth Settings…",@"gearshape",@selector(settings:));
    SEP;
    ADD(@"Quit H9 Control",nil,@selector(quit:));
    // A click opens the panel. A secondary click, or Control, opens the plain menu.
    bar.button.target=self; bar.button.action=@selector(clicked:);
    [bar.button sendActionOn:NSEventMaskLeftMouseUp|NSEventMaskRightMouseUp];
    [self buildWindows];
    [[NSDistributedNotificationCenter defaultCenter] addObserver:self selector:@selector(musicChanged:)
        name:@"com.apple.Music.playerInfo" object:nil];
    EventTypeSpec t={kEventClassKeyboard,kEventHotKeyPressed};
    handlerOK=InstallEventHandler(GetApplicationEventTarget(),pressed,1,&t,(__bridge void*)self,NULL)==0;
    key.enabled=handlerOK;
    [self log:@"H9 Control started"];
    if(handlerOK && [Defaults boolForKey:@"hotKey"]) [self toggleKey:nil];
    [self tick:nil];
    NSTimer *timer=[NSTimer timerWithTimeInterval:1 target:self selector:@selector(tick:) userInfo:nil repeats:YES];
    timer.tolerance=0.1;
    [[NSRunLoop mainRunLoop] addTimer:timer forMode:NSRunLoopCommonModes];
}
-(void)adopt:(IOBluetoothDevice*)device {
    if(target && device && [target.addressString isEqualToString:device.addressString]) return;
    if(!target && !device) return;
    token++; session.mode=Idle; known=up=ready=active=armed=releasing=pendingRelease=NO;
    noticeUntil=0; target=device;
    if(device){
        saved=device.addressString;
        [Defaults setObject:saved forKey:@"deviceAddress"];
        [self log:@"Paired device selected"];
    } else [self log:@"Selected device unavailable"];
}
-(void)scan:(BOOL)rebuild {
    lastScan=now();
    NSArray *list=[IOBluetoothDevice pairedDevices];
    paired=list;
    IOBluetoothDevice *choice=nil;
    unsigned hits=0;
    if(rebuild) [devices removeAllItems];
    for(NSUInteger i=0;i<list.count;i++){
        IOBluetoothDevice *d=list[i];
        NSString *addr=d.addressString;
        if(!addr.length) continue;
        NSString *n=d.name?:@"Unnamed device";
        if(saved.length?[plain(addr) isEqualToString:plain(saved)]:
            ([n.lowercaseString isEqualToString:@"beoplay h9"] || [n.lowercaseString isEqualToString:@"h9"])){
            choice=d; hits++;
        }
        if(rebuild){
            NSString *tail=addr.length>=5?[addr substringFromIndex:addr.length-5]:addr;
            NSMenuItem *item=[self item:devices title:F(@"%@   ·   %@",n,tail) icon:nil action:@selector(choose:)];
            item.representedObject=d; item.enabled=!busy && !releasing;
            item.state=[plain(addr) isEqualToString:plain(saved)];
        }
    }
    if(!busy && !releasing) [self adopt:hits==1?choice:nil];
    if(rebuild){
        if(!list.count) [self item:devices title:@"No paired devices found" icon:nil action:NULL];
        [devices addItem:[NSMenuItem separatorItem]];
        [self item:devices title:@"Bluetooth Settings…" icon:nil action:@selector(settings:)];
    }
}
-(void)menuWillOpen:(NSMenu*)menu {
    if(menu==mainMenu) { [self scan:YES]; [self tick:nil]; }
}
-(void)choose:(NSMenuItem*)item {
    if(busy || releasing) return;
    [self adopt:item.representedObject]; [self tick:nil];
}
-(void)paint {
    BOOL working=session.mode!=Idle, denied=[CBManager authorization]==2 || [CBManager authorization]==1;
    NSString *text=denied?@"Bluetooth access blocked":!target?@"Choose your paired H9s":
        !up?@"Disconnected":active?@"Connected  ·  Mac output":ready?@"Connected  ·  Audio available":@"Connected  ·  No audio output yet";
    label.title=target.name?:@"H9 Control";
    state.title=text;
    NSString *hint=nil;
    if(denied) hint=@"Check Privacy & Security → Bluetooth";
    else if(releasing) hint=@"Disconnecting from this Mac…";
    else if(working) hint=F(@"%@  ·  %ds left",up?@"Checking audio":F(@"Attempt %u",session.attempts),
                        (int)(session.deadline-now()+0.99));
    else if(busy) hint=@"Finishing Bluetooth request…";
    else if(noticeUntil>now()) hint=notice;
    else if(!target) hint=@"Pair in Bluetooth Settings first";
    else if(armed) hint=@"Recovery armed for the next drop";
    detail.hidden=!hint; detail.title=hint?:@"";
    NSString *mark=releasing?@" …":working?@" ↻":active?@" ●":up?@" ○":@"";
    NSInteger statusCode=releasing?1:working?2:active?3:up?4:5;
    BOOL percent=up && battery>=0 && [Defaults boolForKey:@"o.menuBarBattery"];
    statusCode=statusCode*1000+(percent?battery:999);
    if(previousStatus!=statusCode) {
        previousStatus=statusCode;
        bar.button.title=percent?F(@" %d%%%@",battery,releasing||working?mark:@""):F(@" H9%@",mark);
    }
    bar.button.toolTip=F(@"H9 Control — %@",text);
    BOOL can=target && !denied && !releasing;
    connect.enabled=can && !working && !busy && !up;
    recover.title=working?@"Stop Trying":@"Recover for 30 Seconds";
    recover.enabled=working || (can && !busy && !active);
    releaseItem.enabled=target && !releasing && (up || working || busy || armed);
    audio.enabled=can && ready && !active && !working;
    watch.state=armed; watch.enabled=can;
    route.state=autoRoute; key.state=hotKey!=NULL;
}
-(void)performLink:(BOOL)opening {
    if(busy || !target) return;
    busy=YES; NSUInteger stamp=token;
    IOBluetoothDevice *d=target;
    [self log:opening?F(@"Connection request %u",session.attempts):@"Disconnect requested"];
    dispatch_async(dispatch_get_global_queue(0,0),^{
        @autoreleasepool {
            int result=opening?[d openConnection]:[d closeConnection];
            dispatch_async(dispatch_get_main_queue(),^{
                self->busy=NO;
                if(stamp==self->token && result!=0){
                    [self log:F(@"%@ returned 0x%08X", opening?@"Connect":@"Disconnect",(unsigned)result)];
                    if(opening && self->session.mode==Once && ![d isConnected]){
                        self->session.mode=Idle; [self notify:@"Couldn’t connect · Try Recovery"];
                    }
                }
                if(self->pendingRelease){
                    self->pendingRelease=NO;
                    self->releaseUntil=now()+6;
                    [self performLink:NO];
                }
                [self tick:nil];
            });
        }
    });
}
-(void)tick:(id)sender {
    double t=now();
    if(lastTick && (t-lastTick>12 || t<lastTick)){
        if(session.mode!=Idle || armed) [self log:@"Retries stopped after time gap"];
        session.mode=Idle; armed=NO;
    }
    lastTick=t;
    if(t-lastScan>(target?60:8) || t<lastScan) [self scan:NO];
    if(!target){ [self paint]; return; }
    BOOL before=up, oldReady=ready, oldActive=active;
    up=[target isConnected];
    AudioDeviceID output=up?findOutput(target):0;
    ready=output!=0;
    active=ready && output==number(kAudioObjectSystemObject,kAudioHardwarePropertyDefaultOutputDevice);
    if(!known || before!=up) {
        noticeUntil=0;
        [self log:up?@"Bluetooth connected":@"Bluetooth disconnected"];
        NSDateFormatter *short_=[NSDateFormatter new]; short_.dateFormat=@"HH:mm";
        NSString *stamp=[short_ stringFromDate:[NSDate date]];
        if(up){ since=stamp; if(known) [self showIsland:@"connected"]; }
        else if(known){
            lastSeen=stamp; since=nil; warned=NO;
            if(!releasing){
                offReason=@"timeout";
                if([Defaults boolForKey:@"s.pauseMusic"] && musicOpen()) script(@[@"tell application \"Music\" to pause"],nil);
            }
        }
    }
    // "Reconnect after a drop" keeps the next-drop retry armed while the headphones are up.
    if(up && !releasing && !armed && [Defaults boolForKey:@"s.reconnect"]) armed=YES;
    [self readHeadset];
    if(panelWindow.visible && t-lastMusic>=4) [self askMusic];
    if(ready && !oldReady) [self log:@"Headphone output available"];
    if(!ready && oldReady) [self log:@"Headphone output lost"];
    if(active!=oldActive) {
        noticeUntil=0;
        [self log:active?@"Mac output → headphones":@"Mac output changed away"];
    }
    if(known && shouldRecover(armed,before,up,releasing,session.mode)){
        armed=NO; begin(&session,Recovery,t,autoRoute); [self log:@"Drop detected · recovery started"];
        session.deadline=t+MAX(15,[Defaults integerForKey:@"o.tryFor"]);
        [self showIsland:@"reconnecting"];
    }
    known=YES;
    if(releasing && !busy && (!up || t>=releaseUntil)){
        releasing=NO; [self notify:up?@"Still connected · Check Bluetooth":@"Released · Select H9 on iPhone"];
        if(!up){ offReason=@"iphone"; [self showIsland:@"iphone"]; }
    }
    switch(decide(&session,t,busy,up,ready,active)){
        case Request: [self performLink:YES]; break;
        case Route: {
            OSStatus rc=setOutput(output);
            [self log:rc?F(@"Output error 0x%08X",(unsigned)rc):@"Requested headphone output"]; break;
        }
        case Done: [self notify:active?@"Ready for playback":@"Audio connection ready"]; break;
        case MissingAudio: [self notify:@"Bluetooth only · Check Sound settings"]; break;
        case Expired: [self notify:up?@"Couldn’t select output":@"Timed out · Check power and pairing"];
            if(!up) offReason=@"timeout";
            break;
        case Wait: break;
    }
    if([island isEqualToString:@"reconnecting"] && session.mode==Idle) [self showIsland:up?@"connected":nil];
    [self paint];
    [self push];
}
-(void)connectNow:(id)sender {
    if(busy || releasing || !target || session.mode!=Idle) return;
    begin(&session,Once,now(),autoRoute); [self tick:nil];
}
-(void)shortcut { [self recover:nil]; }
-(void)recover:(id)sender {
    if(session.mode!=Idle){
        session.mode=Idle; token++; armed=NO; offReason=@"stopped"; [self notify:@"Retries stopped"];
    } else if(target && !busy && !releasing && !active){
        begin(&session,Recovery,now(),autoRoute); [self log:@"30-second recovery started"];
    }
    [self tick:nil];
}
-(void)disconnect:(id)sender {
    if(releasing || !target) return;
    session.mode=Idle; token++; armed=NO; releasing=YES; releaseUntil=now()+6;
    if(busy) pendingRelease=YES;
    else if([target isConnected]) [self performLink:NO];
    [self tick:nil];
}
-(void)useOutput:(id)sender {
    if(!target || ![target isConnected]) return;
    AudioDeviceID out=findOutput(target);
    if(!out || setOutput(out)) [self notify:@"Couldn’t change output"];
    else [self log:@"Requested headphone output"];
    [self tick:nil];
}
-(void)toggleRoute:(id)sender {
    autoRoute=!autoRoute; session.autoRoute=autoRoute;
    [Defaults setBool:!autoRoute forKey:@"manualOutput"]; [self paint];
}
-(void)toggleWatch:(id)sender {
    armed=!armed; noticeUntil=0; [self log:armed?@"Next-drop retry armed":@"Next-drop retry off"]; [self paint];
}
-(void)toggleKey:(id)sender {
    if(hotKey){ UnregisterEventHotKey(hotKey); hotKey=NULL; }
    else {
        EventHotKeyID keyID={'H9CT',1};
        if(RegisterEventHotKey(kVK_ANSI_H,cmdKey|controlKey|optionKey,keyID,GetApplicationEventTarget(),0,&hotKey)){
            hotKey=NULL; [self notify:@"Shortcut unavailable"];
        }
    }
    [Defaults setBool:hotKey!=NULL forKey:@"hotKey"]; [self paint];
}
-(void)copyLog:(id)sender {
    NSPasteboard *p=[NSPasteboard generalPasteboard]; [p clearContents];
    BOOL ok=[p setString:[events componentsJoinedByString:@"\n"] forType:NSPasteboardTypeString];
    [self notify:ok?@"Activity copied":@"Clipboard unavailable"]; [self paint];
}
-(void)settings:(id)sender {
    [[NSWorkspace sharedWorkspace] openURL:[NSURL URLWithString:@"x-apple.systempreferences:com.apple.Bluetooth"]];
}
-(void)quit:(id)sender { [[NSApplication sharedApplication] terminate:nil]; }

#pragma mark The panel and the island

-(WKWebView*)webIn:(NSPanel*)window part:(NSString*)part {
    WKWebViewConfiguration *configuration=[WKWebViewConfiguration new];
    [configuration.userContentController addScriptMessageHandler:self name:@"h9"];
    WKWebView *view=[[WKWebView alloc] initWithFrame:window.contentView.bounds configuration:configuration];
    view.autoresizingMask=NSViewWidthSizable|NSViewHeightSizable;
    // The page draws its own rounded panel and shadow on a clear window.
    [view setValue:@NO forKey:@"drawsBackground"];
    window.contentView=view;
    NSURL *file=[[NSBundle mainBundle] URLForResource:@"Panel" withExtension:@"html"];
    if(file){
        NSURLComponents *address=[NSURLComponents componentsWithURL:file resolvingAgainstBaseURL:NO];
        address.fragment=part;
        [view loadFileURL:address.URL allowingReadAccessToURL:file.URLByDeletingLastPathComponent];
    } else [self log:@"Panel.html is missing from the app"];
    return view;
}
-(NSPanel*)clearWindow:(Class)kind size:(NSSize)size {
    NSPanel *window=[[kind alloc] initWithContentRect:NSMakeRect(0,0,size.width,size.height)
        styleMask:NSWindowStyleMaskBorderless|NSWindowStyleMaskNonactivatingPanel backing:NSBackingStoreBuffered defer:NO];
    window.opaque=NO; window.backgroundColor=[NSColor clearColor]; window.hasShadow=NO;
    window.level=NSStatusWindowLevel; window.hidesOnDeactivate=NO; window.releasedWhenClosed=NO;
    window.collectionBehavior=NSWindowCollectionBehaviorCanJoinAllSpaces|NSWindowCollectionBehaviorFullScreenAuxiliary;
    return window;
}
-(void)buildWindows {
    panelWindow=[self clearWindow:[KeyPanel class] size:NSMakeSize(496,848)];
    panelWindow.delegate=self;
    panelView=[self webIn:panelWindow part:nil];
    islandWindow=[self clearWindow:[NSPanel class] size:NSMakeSize(380,150)];
    islandView=[self webIn:islandWindow part:@"island"];
}
-(void)clicked:(id)sender {
    NSEvent *event=[NSApp currentEvent];
    if(event.type==NSEventTypeRightMouseUp || (event.modifierFlags&NSEventModifierFlagControl)){
        bar.menu=mainMenu; [bar.button performClick:nil]; bar.menu=nil; return;
    }
    // Clicking the item while the panel is open has just closed it, by taking the keyboard away.
    if(panelWindow.visible || now()-closedAt<0.3){ [panelWindow orderOut:nil]; return; }
    NSRect item=bar.button.window.frame, screen=(bar.button.window.screen?:[NSScreen mainScreen]).visibleFrame;
    NSSize size=panelWindow.frame.size;
    CGFloat x=MAX(NSMinX(screen),MIN(NSMaxX(screen)-size.width,NSMidX(item)-size.width/2));
    [panelWindow setFrameOrigin:NSMakePoint(x,NSMinY(item)-size.height)];
    [self scan:NO]; [self askMusic]; lastRead=0; [self tick:nil];
    [panelWindow makeKeyAndOrderFront:nil];
    [panelWindow makeFirstResponder:panelView];
}
-(void)windowDidResignKey:(NSNotification*)note {
    if(note.object==panelWindow){ closedAt=now(); [panelWindow orderOut:nil]; }
}
// The island comes down for an event and goes back up by itself, unless the pointer holds it or it is counting down.
-(void)showIsland:(NSString*)event {
    if(event && ![Defaults boolForKey:@"s.notices"]) return;
    if([event isEqualToString:@"low"] && ![Defaults boolForKey:@"s.lowWarning"]) return;
    island=event;
    NSUInteger turn=++islandTurn;
    if(event){
        NSRect screen=[NSScreen mainScreen].visibleFrame;
        NSSize size=islandWindow.frame.size;
        [islandWindow setFrameOrigin:NSMakePoint(NSMidX(screen)-size.width/2,NSMaxY(screen)-size.height)];
        [islandWindow orderFrontRegardless];
        if(![event isEqualToString:@"reconnecting"]) [self leaveIslandAfter:6 turn:turn];
    } else {
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW,(int64_t)(0.7*NSEC_PER_SEC)),dispatch_get_main_queue(),^{
            if(self->islandTurn==turn) [self->islandWindow orderOut:nil];
        });
    }
    [self push];
}
-(void)leaveIslandAfter:(double)seconds turn:(NSUInteger)turn {
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW,(int64_t)(seconds*NSEC_PER_SEC)),dispatch_get_main_queue(),^{
        if(self->islandTurn!=turn) return;
        if(self->islandHeld) [self leaveIslandAfter:1 turn:turn];
        else [self showIsland:nil];
    });
}
-(NSDictionary*)report {
    BOOL working=session.mode!=Idle;
    NSString *phase=up?@"connected":working&&session.mode==Recovery?@"reconnecting":working||busy?@"connecting":@"off";
    NSMutableArray *names=[NSMutableArray new];
    id chosen=[NSNull null];
    for(NSUInteger i=0;i<paired.count;i++){
        [names addObject:@{@"label":paired[i].name?:@"Unnamed device",@"value":F(@"%lu",(unsigned long)i)}];
        if(target && [paired[i].addressString isEqualToString:target.addressString]) chosen=F(@"%lu",(unsigned long)i);
    }
    id playing=[NSNull null];
    if(music){
        double position=[music[@"position"] doubleValue]+([music[@"playing"] boolValue]?now()-musicAt:0);
        NSMutableDictionary *track=[music mutableCopy];
        track[@"position"]=@(MIN(position,[music[@"length"] doubleValue]));
        playing=track;
    }
    BOOL login=NO;
    if(@available(macOS 13.0,*)) login=[SMAppService mainAppService].status==SMAppServiceStatusEnabled;
    int volume=readVolume();
    return @{
        @"name":target.name?:@"Beoplay H9", @"phase":phase, @"offReason":offReason,
        @"secondsLeft":@(working?MAX(0,(int)(session.deadline-now()+0.99)):0),
        @"battery":battery<0?[NSNull null]:@(battery), @"noiseCancelling":noise<0?[NSNull null]:@(noise==1),
        @"since":since?:[NSNull null], @"lastSeen":lastSeen?:[NSNull null],
        @"music":playing, @"volume":@(MAX(0,volume)),
        @"settings":@{@"reconnect":@([Defaults boolForKey:@"s.reconnect"]), @"useForSound":@(autoRoute),
            @"pauseMusic":@([Defaults boolForKey:@"s.pauseMusic"]), @"lowWarning":@([Defaults boolForKey:@"s.lowWarning"]),
            @"notices":@([Defaults boolForKey:@"s.notices"]), @"aurora":@([Defaults boolForKey:@"s.aurora"]), @"recovery":@(hotKey!=NULL)},
        @"options":@{@"openAtLogin":@(login), @"menuBarBattery":@([Defaults boolForKey:@"o.menuBarBattery"]),
            @"appearance":[Defaults stringForKey:@"o.appearance"]?:@"auto",
            @"warnAt":@([Defaults integerForKey:@"o.warnAt"]), @"tryFor":@([Defaults integerForKey:@"o.tryFor"])},
        @"activity":[activity subarrayWithRange:NSMakeRange(0,MIN(activity.count,6))],
        @"devices":names, @"device":chosen, @"island":island?:[NSNull null]};
}
-(void)push {
    BOOL panel=panelReady && panelWindow.visible, notch=islandReady && islandWindow.visible;
    if(!panel && !notch) return;
    NSData *data=[NSJSONSerialization dataWithJSONObject:[self report] options:0 error:nil];
    if(!data) return;
    NSString *call=F(@"window.h9&&window.h9.receive(%@)",[[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding]);
    if(panel) [panelView evaluateJavaScript:call completionHandler:nil];
    if(notch) [islandView evaluateJavaScript:call completionHandler:nil];
}
// What the panel asks for. Nothing here reaches the headphones except connect and disconnect.
-(void)userContentController:(WKUserContentController*)controller didReceiveScriptMessage:(WKScriptMessage*)message {
    NSDictionary *body=message.body;
    if(![body isKindOfClass:[NSDictionary class]]) return;
    NSString *type=body[@"type"], *which=body[@"key"];
    if(![type isKindOfClass:[NSString class]]) return;
    BOOL fromIsland=message.webView==islandView;
    if([type isEqualToString:@"ready"]){
        if(fromIsland) islandReady=YES; else { panelReady=YES; artworkFor=nil; }
    } else if([type isEqualToString:@"hold"]) islandHeld=[body[@"held"] boolValue];
    else if(fromIsland) return;
    else if([type isEqualToString:@"close"]) [panelWindow orderOut:nil];
    else if([type isEqualToString:@"act"]){
        if(session.mode!=Idle) [self recover:nil];
        else if(up) [self disconnect:nil];
        else [self connectNow:nil];
    }
    else if([type isEqualToString:@"playPause"]) [self tellMusic:music?@"playpause":@"play"];
    else if([type isEqualToString:@"next"]) [self tellMusic:@"next track"];
    else if([type isEqualToString:@"previous"]) [self tellMusic:@"back track"];
    else if([type isEqualToString:@"seek"]) [self tellMusic:F(@"set player position to %d",[body[@"value"] intValue])];
    else if([type isEqualToString:@"volume"]) writeVolume([body[@"value"] intValue]);
    else if([type isEqualToString:@"choose"]){
        NSUInteger index=(NSUInteger)[body[@"value"] integerValue];
        if(index<paired.count && !busy && !releasing) [self adopt:paired[index]];
    }
    else if([type isEqualToString:@"setting"] && [which isKindOfClass:[NSString class]]){
        BOOL on=[body[@"on"] boolValue];
        if([which isEqualToString:@"useForSound"]){ if(on!=autoRoute) [self toggleRoute:nil]; }
        else if([which isEqualToString:@"recovery"]){ if(on!=(hotKey!=NULL) && handlerOK) [self toggleKey:nil]; }
        else if([@[@"reconnect",@"pauseMusic",@"lowWarning",@"notices",@"aurora"] containsObject:which]){
            [Defaults setBool:on forKey:F(@"s.%@",which)];
            if([which isEqualToString:@"reconnect"] && !on) armed=NO;
        }
    }
    else if([type isEqualToString:@"option"] && [which isKindOfClass:[NSString class]]){
        id value=body[@"value"];
        if([which isEqualToString:@"openAtLogin"]){
            if(@available(macOS 13.0,*)){
                SMAppService *service=[SMAppService mainAppService];
                if([value boolValue]) [service registerAndReturnError:nil]; else [service unregisterAndReturnError:nil];
            }
        }
        else if([which isEqualToString:@"menuBarBattery"]) [Defaults setBool:[value boolValue] forKey:@"o.menuBarBattery"];
        else if([which isEqualToString:@"appearance"] && [@[@"auto",@"light",@"dark"] containsObject:value]) [Defaults setObject:value forKey:@"o.appearance"];
        else if([which isEqualToString:@"warnAt"] && [@[@10,@15,@20] containsObject:value]) [Defaults setInteger:[value integerValue] forKey:@"o.warnAt"];
        else if([which isEqualToString:@"tryFor"] && [@[@15,@30,@60] containsObject:value]) [Defaults setInteger:[value integerValue] forKey:@"o.tryFor"];
    }
    [self paint]; [self push];
}

#pragma mark Apple Music

-(void)tellMusic:(NSString*)command {
    script(@[F(@"tell application \"Music\" to %@",command)],^(NSString *answer){ [self askMusic]; });
}
-(void)musicChanged:(NSNotification*)note { [self askMusic]; }
-(void)askMusic {
    lastMusic=now();
    if(!musicOpen()){ if(music){ music=nil; [self push]; } return; }
    if(musicBusy) return;
    musicBusy=YES;
    script(@[@"tell application \"Music\"", @"if player state is stopped then return \"\"", @"set s to character id 31",
        @"set t to current track",
        @"return (name of t) & s & (artist of t) & s & (album of t) & s & ((duration of t) as integer) & s & ((player position) as integer) & s & (player state as text)",
        @"end tell"],^(NSString *answer){
        self->musicBusy=NO;
        NSArray<NSString*> *parts=[answer componentsSeparatedByString:@"\x1f"];
        if(parts.count<6){ self->music=nil; [self push]; return; }
        self->music=@{@"title":parts[0],@"artist":parts[1],@"album":parts[2],@"length":@(MAX(1,parts[3].intValue)),
            @"position":@(parts[4].intValue),@"playing":@([parts[5] isEqualToString:@"playing"])};
        self->musicAt=now();
        NSString *name=F(@"%@|%@|%@",parts[0],parts[1],parts[2]);
        if(![name isEqualToString:self->artworkFor]){ self->artworkFor=name; [self fetchArtwork:name]; }
        [self push];
    });
}
// Music hands over the sleeve as a file. Streamed tracks often have none; the panel then draws its own.
-(void)fetchArtwork:(NSString*)name {
    NSString *path=[NSTemporaryDirectory() stringByAppendingPathComponent:@"h9-artwork"];
    script(@[@"tell application \"Music\"", @"if (count of artworks of current track) is 0 then return \"none\"",
        @"set d to raw data of artwork 1 of current track", @"end tell",
        F(@"set f to open for access (POSIX file \"%@\") with write permission",path),
        @"set eof f to 0", @"write d to f", @"close access f", @"return \"ok\""],^(NSString *answer){
        if(![name isEqualToString:self->artworkFor] || !self->panelReady) return;
        NSString *picture=@"null";
        NSImage *image=[answer isEqualToString:@"ok"]?[[NSImage alloc] initWithContentsOfFile:path]:nil;
        if(image && image.size.width>0){
            NSBitmapImageRep *small=[[NSBitmapImageRep alloc] initWithBitmapDataPlanes:NULL pixelsWide:264 pixelsHigh:264
                bitsPerSample:8 samplesPerPixel:4 hasAlpha:YES isPlanar:NO colorSpaceName:NSCalibratedRGBColorSpace bytesPerRow:0 bitsPerPixel:0];
            [NSGraphicsContext saveGraphicsState];
            [NSGraphicsContext setCurrentContext:[NSGraphicsContext graphicsContextWithBitmapImageRep:small]];
            [image drawInRect:NSMakeRect(0,0,264,264) fromRect:NSZeroRect operation:NSCompositingOperationCopy fraction:1];
            [NSGraphicsContext restoreGraphicsState];
            NSData *jpeg=[small representationUsingType:NSBitmapImageFileTypeJPEG properties:@{NSImageCompressionFactor:@0.82}];
            if(jpeg) picture=F(@"\"data:image/jpeg;base64,%@\"",[jpeg base64EncodedStringWithOptions:0]);
        }
        [self->panelView evaluateJavaScript:F(@"window.h9&&window.h9.artwork(%@)",picture) completionHandler:nil];
    });
}

#pragma mark Battery and noise cancelling

// Asks the headphones for two values and waits to be told. Reads only.
-(void)readHeadset {
    double t=now();
    if(!up){
        if(headset){ [central cancelPeripheralConnection:headset]; headset=nil; }
        batteryValue=statusValue=nil; noise=-1;
        return;
    }
    if(t-lastRead<(panelWindow.visible?3:30)) return;
    lastRead=t;
    if(!central){ central=[[CBCentralManager alloc] initWithDelegate:self queue:nil]; return; }
    if(central.state!=CBManagerStatePoweredOn) return;
    if(!headset){
        NSArray *services=@[[CBUUID UUIDWithString:@"180F"],[CBUUID UUIDWithString:@"FE89"]];
        for(CBPeripheral *found in [central retrieveConnectedPeripheralsWithServices:services])
            if([self isHeadset:found.name]){ [self link:found]; return; }
        if(!central.isScanning){ scanUntil=t+15; [central scanForPeripheralsWithServices:nil options:nil]; }
        else if(t>scanUntil) [central stopScan];
        return;
    }
    if(headset.state!=CBPeripheralStateConnected) return;
    if(batteryValue) [headset readValueForCharacteristic:batteryValue];
    if(statusValue) [headset readValueForCharacteristic:statusValue];
}
-(BOOL)isHeadset:(NSString*)name {
    return name.length && target.name.length && [name caseInsensitiveCompare:target.name]==NSOrderedSame;
}
-(void)link:(CBPeripheral*)found {
    if(central.isScanning) [central stopScan];
    headset=found; found.delegate=self;
    [central connectPeripheral:found options:nil];
}
-(void)centralManagerDidUpdateState:(CBCentralManager*)manager { lastRead=0; }
-(void)centralManager:(CBCentralManager*)manager didDiscoverPeripheral:(CBPeripheral*)found
    advertisementData:(NSDictionary<NSString*,id>*)data RSSI:(NSNumber*)signal {
    if(!headset && [self isHeadset:data[CBAdvertisementDataLocalNameKey]?:found.name]) [self link:found];
}
-(void)centralManager:(CBCentralManager*)manager didConnectPeripheral:(CBPeripheral*)found {
    [found discoverServices:@[[CBUUID UUIDWithString:@"180F"],[CBUUID UUIDWithString:@"FE89"]]];
}
-(void)centralManager:(CBCentralManager*)manager didFailToConnectPeripheral:(CBPeripheral*)found error:(NSError*)error {
    if(found==headset) headset=nil;
}
-(void)centralManager:(CBCentralManager*)manager didDisconnectPeripheral:(CBPeripheral*)found error:(NSError*)error {
    if(found==headset){ headset=nil; batteryValue=statusValue=nil; }
}
-(void)peripheral:(CBPeripheral*)found didDiscoverServices:(NSError*)error {
    for(CBService *service in found.services) [found discoverCharacteristics:nil forService:service];
}
-(void)peripheral:(CBPeripheral*)found didDiscoverCharacteristicsForService:(CBService*)service error:(NSError*)error {
    for(CBCharacteristic *one in service.characteristics){
        if(!(one.properties&CBCharacteristicPropertyRead)) continue;
        NSString *name=one.UUID.UUIDString;
        if([name isEqualToString:@"2A19"]) batteryValue=one;
        else if([name hasPrefix:@"4446CF5F"]) statusValue=one;
        else continue;
        [found readValueForCharacteristic:one];
    }
}
-(void)peripheral:(CBPeripheral*)found didUpdateValueForCharacteristic:(CBCharacteristic*)one error:(NSError*)error {
    const unsigned char *bytes=one.value.bytes;
    if(error || !one.value.length) return;
    if(one==batteryValue && bytes[0]<=100){
        // The level wobbles by a few per cent, so show the middle of the last five readings.
        [batteryReadings addObject:@(bytes[0])];
        if(batteryReadings.count>5) [batteryReadings removeObjectAtIndex:0];
        NSArray *sorted=[batteryReadings sortedArrayUsingSelector:@selector(compare:)];
        battery=[sorted[sorted.count/2] intValue];
        NSInteger level=[Defaults integerForKey:@"o.warnAt"];
        if(battery<=level && !warned){ warned=YES; [self showIsland:@"low"]; }
        else if(battery>level+3) warned=NO;
    }
    // Third byte of the status value. 01 is taken to mean on; this is still to be confirmed.
    else if(one==statusValue && one.value.length>=3) noise=bytes[2]==1;
    [self paint]; [self push];
}

@end
int main(void) {
    @autoreleasepool {
        NSApplication *app=[NSApplication sharedApplication];
        H9Controller *controller __attribute__((objc_precise_lifetime))=[H9Controller new];
        [controller start]; [app run];
    }
    return 0;
}
