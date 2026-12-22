// Gives a headless build machine a Retina screen to photograph. Never part of the app.
// It uses a private CoreGraphics class, looked up at run time, and lasts until killed.
#import <AppKit/AppKit.h>

@interface NSObject (VirtualDisplay)
- (instancetype)initWithDescriptor:(id)descriptor;
- (instancetype)initWithWidth:(unsigned int)width height:(unsigned int)height refreshRate:(double)rate;
- (BOOL)applySettings:(id)settings;
@end

int main(void) {
    @autoreleasepool {
        id descriptor = [NSClassFromString(@"CGVirtualDisplayDescriptor") new];
        id settings = [NSClassFromString(@"CGVirtualDisplaySettings") new];
        if (!descriptor || !settings) { puts("No virtual display support"); return 1; }
        [descriptor setValue:@"Snapshots" forKey:@"name"];
        [descriptor setValue:@2880 forKey:@"maxPixelsWide"];
        [descriptor setValue:@1800 forKey:@"maxPixelsHigh"];
        [descriptor setValue:[NSValue valueWithSize:NSMakeSize(332, 208)] forKey:@"sizeInMillimeters"];
        [descriptor setValue:@1 forKey:@"productID"];
        [descriptor setValue:@1 forKey:@"vendorID"];
        [descriptor setValue:@1 forKey:@"serialNum"];
        [descriptor setValue:dispatch_get_main_queue() forKey:@"queue"];
        id display = [[NSClassFromString(@"CGVirtualDisplay") alloc] initWithDescriptor:descriptor];
        id mode = [[NSClassFromString(@"CGVirtualDisplayMode") alloc] initWithWidth:1440 height:900 refreshRate:60];
        [settings setValue:@1 forKey:@"hiDPI"];
        [settings setValue:@[mode] forKey:@"modes"];
        BOOL applied = [display applySettings:settings];
        printf("Virtual display %s\n", applied ? "ready" : "refused");
        fflush(stdout);
        if (!applied) return 1;
        CFRunLoopRun();
    }
    return 0;
}
