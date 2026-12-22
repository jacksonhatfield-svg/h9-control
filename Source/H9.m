// H9 Control • macOS 12+
#ifdef CROSS_BUILD
#import "Mac.h"
#else
#import <Cocoa/Cocoa.h>
#import <IOBluetooth/IOBluetooth.h>
#import <CoreBluetooth/CoreBluetooth.h>
#import <CoreAudio/CoreAudio.h>
#import <Carbon/Carbon.h>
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
static NSString *normal(NSString *s) {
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
    NSString *address=normal(target.addressString), *name=target.name.lowercaseString;
    AudioDeviceID match=0, fallback=0;
    unsigned matches=0;
    if(!AudioObjectGetPropertyData(kAudioObjectSystemObject,&list,0,NULL,&size,ids)){
        for(UInt32 i=0;i<size/sizeof(*ids);i++){
            UInt32 kind=number(ids[i],kAudioDevicePropertyTransportType);
            if(kind!=kAudioDeviceTransportTypeBluetooth && kind!=kAudioDeviceTransportTypeBluetoothLE) continue;
            UInt32 bytes=0;
            if(AudioObjectGetPropertyDataSize(ids[i],&streams,0,NULL,&bytes)||!bytes) continue;
            NSString *uid=normal(audioString(ids[i],kAudioDevicePropertyDeviceUID));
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

@interface H9Controller:NSObject
#ifndef CROSS_BUILD
<NSMenuDelegate>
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
}
-(void)start;
-(void)tick:(id)sender;
-(void)shortcut;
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
    bar.menu=mainMenu;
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
    IOBluetoothDevice *choice=nil;
    unsigned hits=0;
    if(rebuild) [devices removeAllItems];
    for(NSUInteger i=0;i<list.count;i++){
        IOBluetoothDevice *d=list[i];
        NSString *addr=d.addressString;
        if(!addr.length) continue;
        NSString *n=d.name?:@"Unnamed device";
        if(saved.length?[normal(addr) isEqualToString:normal(saved)]:
            ([n.lowercaseString isEqualToString:@"beoplay h9"] || [n.lowercaseString isEqualToString:@"h9"])){
            choice=d; hits++;
        }
        if(rebuild){
            NSString *tail=addr.length>=5?[addr substringFromIndex:addr.length-5]:addr;
            NSMenuItem *item=[self item:devices title:F(@"%@   ·   %@",n,tail) icon:nil action:@selector(choose:)];
            item.representedObject=d; item.enabled=!busy && !releasing;
            item.state=[normal(addr) isEqualToString:normal(saved)];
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
    if(previousStatus!=statusCode) {
        previousStatus=statusCode;
        bar.button.title=F(@" H9%@",mark);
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
    }
    if(ready && !oldReady) [self log:@"Headphone output available"];
    if(!ready && oldReady) [self log:@"Headphone output lost"];
    if(active!=oldActive) {
        noticeUntil=0;
        [self log:active?@"Mac output → headphones":@"Mac output changed away"];
    }
    if(known && shouldRecover(armed,before,up,releasing,session.mode)){
        armed=NO; begin(&session,Recovery,t,autoRoute); [self log:@"Drop detected · recovery started"];
    }
    known=YES;
    if(releasing && !busy && (!up || t>=releaseUntil)){
        releasing=NO; [self notify:up?@"Still connected · Check Bluetooth":@"Released · Select H9 on iPhone"];
    }
    switch(decide(&session,t,busy,up,ready,active)){
        case Request: [self performLink:YES]; break;
        case Route: {
            OSStatus rc=setOutput(output);
            [self log:rc?F(@"Output error 0x%08X",(unsigned)rc):@"Requested headphone output"]; break;
        }
        case Done: [self notify:active?@"Ready for playback":@"Audio connection ready"]; break;
        case MissingAudio: [self notify:@"Bluetooth only · Check Sound settings"]; break;
        case Expired: [self notify:up?@"Couldn’t select output":@"Timed out · Check power and pairing"]; break;
        case Wait: break;
    }
    [self paint];
}
-(void)connectNow:(id)sender {
    if(busy || releasing || !target || session.mode!=Idle) return;
    begin(&session,Once,now(),autoRoute); [self tick:nil];
}
-(void)shortcut { [self recover:nil]; }
-(void)recover:(id)sender {
    if(session.mode!=Idle){
        session.mode=Idle; token++; armed=NO; [self notify:@"Retries stopped"];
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
@end
int main(void) {
    @autoreleasepool {
        NSApplication *app=[NSApplication sharedApplication];
        H9Controller *controller __attribute__((objc_precise_lifetime))=[H9Controller new];
        [controller start]; [app run];
    }
    return 0;
}
