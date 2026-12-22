// Read-only survey of what the paired H9s expose over Bluetooth.
// Reads service records and readable values. Never writes a value or subscribes.
#import <Foundation/Foundation.h>
#import <IOBluetooth/IOBluetooth.h>
#import <CoreBluetooth/CoreBluetooth.h>
#include <string.h>

static NSString *address, *headsetName;
static BOOL watching;

static NSString *hex(NSData *data, BOOL reversed) {
    NSMutableString *s=[NSMutableString new];
    const unsigned char *b=data.bytes;
    for(NSUInteger i=0;i<data.length;i++)
        [s appendFormat:@"%02x",b[reversed?data.length-1-i:i]];
    return s;
}
static NSString *plain(NSString *s) {
    return [[s.lowercaseString stringByReplacingOccurrencesOfString:@"-" withString:@""]
            stringByReplacingOccurrencesOfString:@":" withString:@""];
}
static NSString *show(NSData *data) {
    if(!data.length) return @"(empty)";
    if(address.length==12 && ([hex(data,NO) containsString:address] || [hex(data,YES) containsString:address]))
        return @"(hidden: contains the Bluetooth address)";
    NSMutableString *text=[NSMutableString new];
    const unsigned char *b=data.bytes;
    for(NSUInteger i=0;i<data.length;i++) [text appendFormat:@"%c",b[i]>=32 && b[i]<127?b[i]:'.'];
    return [NSString stringWithFormat:@"%@  \"%@\"",hex(data,NO),text];
}
static void out(NSString *format, ...) {
    va_list args; va_start(args,format);
    NSString *s=[[NSString alloc] initWithFormat:format arguments:args];
    va_end(args);
    printf("%s\n",s.UTF8String); fflush(stdout);
}
static void spin(double seconds) {
    NSDate *end=[NSDate dateWithTimeIntervalSinceNow:seconds];
    while(end.timeIntervalSinceNow>0)
        [[NSRunLoop currentRunLoop] runMode:NSDefaultRunLoopMode beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.1]];
}

@interface Probe:NSObject <CBCentralManagerDelegate,CBPeripheralDelegate>
@property CBCentralManager *central;
@property CBPeripheral *best;
@property NSInteger bestSignal;
@property BOOL connected;
@property NSMutableDictionary<NSString*,NSString*> *seen;
@end
@implementation Probe
-(void)centralManagerDidUpdateState:(CBCentralManager*)c {}
-(BOOL)matches:(NSString*)name {
    NSString *n=name.lowercaseString;
    return n.length && ([n containsString:@"h9"] || (headsetName.length && [n containsString:headsetName.lowercaseString]));
}
-(void)centralManager:(CBCentralManager*)c didDiscoverPeripheral:(CBPeripheral*)p
    advertisementData:(NSDictionary<NSString*,id>*)ad RSSI:(NSNumber*)rssi {
    NSString *name=ad[CBAdvertisementDataLocalNameKey]?:p.name;
    NSInteger signal=rssi.integerValue;
    if(signal>=0 || ![self matches:name]) return;
    if(self.best && signal<=self.bestSignal) return;
    self.best=p; self.bestSignal=signal;
    out(@"  Found by name, signal %ld dBm",(long)signal);
    out(@"    advertised services: %@",[[ad[CBAdvertisementDataServiceUUIDsKey] valueForKey:@"UUIDString"] componentsJoinedByString:@", "]?:@"none");
    out(@"    manufacturer data: %@",show(ad[CBAdvertisementDataManufacturerDataKey]));
}
-(void)centralManager:(CBCentralManager*)c didConnectPeripheral:(CBPeripheral*)p {
    self.connected=YES; p.delegate=self; [p discoverServices:nil];
}
-(void)centralManager:(CBCentralManager*)c didFailToConnectPeripheral:(CBPeripheral*)p error:(NSError*)e {
    out(@"  Low Energy connection failed: %@",e.localizedDescription);
}
-(void)peripheral:(CBPeripheral*)p didDiscoverServices:(NSError*)e {
    if(e) out(@"  Service discovery failed: %@",e.localizedDescription);
    for(CBService *s in p.services){
        if(!watching) out(@"  service %@",s.UUID.UUIDString);
        [p discoverCharacteristics:nil forService:s];
    }
}
-(void)peripheral:(CBPeripheral*)p didDiscoverCharacteristicsForService:(CBService*)s error:(NSError*)e {
    for(CBCharacteristic *c in s.characteristics){
        NSMutableArray *can=[NSMutableArray new];
        if(watching){ if(c.properties&CBCharacteristicPropertyRead) [p readValueForCharacteristic:c]; continue; }
        if(c.properties&CBCharacteristicPropertyRead) [can addObject:@"read"];
        if(c.properties&(CBCharacteristicPropertyWrite|CBCharacteristicPropertyWriteWithoutResponse)) [can addObject:@"write"];
        if(c.properties&(CBCharacteristicPropertyNotify|CBCharacteristicPropertyIndicate)) [can addObject:@"notify"];
        out(@"  %@ / %@  [%@]",s.UUID.UUIDString,c.UUID.UUIDString,[can componentsJoinedByString:@", "]);
        if(c.properties&CBCharacteristicPropertyRead) [p readValueForCharacteristic:c];
    }
}
-(void)peripheral:(CBPeripheral*)p didUpdateValueForCharacteristic:(CBCharacteristic*)c error:(NSError*)e {
    NSString *uuid=c.UUID.UUIDString;
    // System ID, serial number and device name identify the owner or the unit.
    BOOL personal=[@[@"2A23",@"2A25",@"2A00"] containsObject:uuid];
    NSString *value=e?e.localizedDescription:personal?@"(hidden: identifying)":show(c.value);
    if(!watching){ out(@"  value %@ = %@",uuid,value); return; }
    NSString *old=self.seen[uuid];
    if([old isEqualToString:value]) return;
    self.seen[uuid]=value;
    NSDateFormatter *clock=[NSDateFormatter new]; clock.dateFormat=@"HH:mm:ss";
    out(@"  %@  %@ %@ = %@",[clock stringFromDate:[NSDate date]],old?@"CHANGED":@"start  ",uuid,value);
}
-(void)centralManager:(CBCentralManager*)c didDisconnectPeripheral:(CBPeripheral*)p error:(NSError*)e {
    if(e) out(@"  Low Energy link dropped: %@",e.localizedDescription);
    self.connected=NO;
}
-(void)readAll {
    for(CBService *s in self.best.services)
        for(CBCharacteristic *c in s.characteristics)
            if(c.properties&CBCharacteristicPropertyRead) [self.best readValueForCharacteristic:c];
}
@end

static void classic(IOBluetoothDevice *d) {
    out(@"\n[Battery values macOS already holds]");
    for(NSString *key in @[@"batteryPercentSingle",@"batteryPercentCombined",@"batteryPercentLeft",@"batteryPercentRight",@"headsetBattery"]){
        id value=nil;
        if([d respondsToSelector:NSSelectorFromString(key)]){
            @try { value=[d valueForKey:key]; } @catch(NSException *e) { value=@"unreadable"; }
        }
        out(@"  %@: %@",key,value?:@"not available");
    }
    out(@"\n[Classic Bluetooth services]");
    IOReturn rc=[d performSDPQuery:nil];
    if(rc) out(@"  Refresh returned 0x%08X, showing cached records",(unsigned)rc);
    else spin(8);
    if(!d.services.count) out(@"  none reported");
    for(IOBluetoothSDPServiceRecord *r in d.services){
        BluetoothRFCOMMChannelID channel=0; BluetoothL2CAPPSM psm=0;
        NSMutableArray *ids=[NSMutableArray new];
        IOBluetoothSDPDataElement *classes=[r getAttributeDataElement:0x0001];
        for(IOBluetoothSDPDataElement *e in [classes getArrayValue]){
            IOBluetoothSDPUUID *u=[e getUUIDValue];
            if(u) [ids addObject:hex((NSData*)u,NO)];
        }
        NSString *link=[r getRFCOMMChannelID:&channel]==kIOReturnSuccess?[NSString stringWithFormat:@"RFCOMM %u",channel]:
            [r getL2CAPPSM:&psm]==kIOReturnSuccess?[NSString stringWithFormat:@"L2CAP %u",psm]:@"no channel";
        out(@"  %@  [%@]  %@",[r getServiceName]?:@"(unnamed)",[ids componentsJoinedByString:@", "],link);
    }
}
static void lowEnergy(void) {
    out(@"\n[Bluetooth Low Energy]");
    Probe *probe=[Probe new]; probe.seen=[NSMutableDictionary new];
    probe.central=[[CBCentralManager alloc] initWithDelegate:probe queue:nil];
    for(int i=0;i<60 && probe.central.state!=CBManagerStatePoweredOn;i++) spin(0.5);
    if(probe.central.state!=CBManagerStatePoweredOn){
        out(@"  Unavailable, state %ld. Allow Terminal in Privacy & Security > Bluetooth.",(long)probe.central.state);
        return;
    }
    NSArray *common=@[[CBUUID UUIDWithString:@"180F"],[CBUUID UUIDWithString:@"180A"],[CBUUID UUIDWithString:@"1800"]];
    for(CBPeripheral *p in [probe.central retrieveConnectedPeripheralsWithServices:common])
        if([probe matches:p.name]){ probe.best=p; out(@"  Already linked over Low Energy"); break; }
    if(!probe.best){
        out(@"  Scanning for 15 seconds");
        [probe.central scanForPeripheralsWithServices:nil options:nil];
        spin(15); [probe.central stopScan];
    }
    if(!probe.best){ out(@"  No Low Energy device named like the H9s"); return; }
    [probe.central connectPeripheral:probe.best options:nil];
    spin(20);
    if(!probe.connected) out(@"  Couldn't connect within 20 seconds");
    else if(watching){
        out(@"  Watching for 3 minutes. Change one setting at a time, about 10 seconds apart.");
        for(int i=0;i<90 && probe.connected;i++){ [probe readAll]; spin(2); }
    }
    [probe.central cancelPeripheralConnection:probe.best]; spin(1);
}
int main(int argc, const char *argv[]) {
    @autoreleasepool {
        watching=argc>1 && !strcmp(argv[1],"watch");
        out(@"H9 probe 1 on macOS %@",NSProcessInfo.processInfo.operatingSystemVersionString);
        NSString *saved=plain([[[NSUserDefaults alloc] initWithSuiteName:@"local.h9control.macos"] stringForKey:@"deviceAddress"]);
        IOBluetoothDevice *device=nil;
        for(IOBluetoothDevice *d in [IOBluetoothDevice pairedDevices]){
            if(saved.length && [plain(d.addressString) isEqualToString:saved]){ device=d; break; }
            if(!device && [d.name.lowercaseString containsString:@"h9"]) device=d;
        }
        if(!device){ out(@"No paired H9s found. Select them once in H9 Control, then run this again."); return 1; }
        if(!watching && ![device isConnected]){ out(@"The H9s are paired but not connected. Connect them, then run this again."); return 1; }
        address=plain(device.addressString); headsetName=device.name;
        if(!watching) classic(device);
        lowEnergy();
        out(@"\nDone.");
    }
    return 0;
}
