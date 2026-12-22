import SwiftUI

@main
struct PreviewApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) private var delegate

    var body: some Scene {
        Window("H9 Control Preview", id: "preview") {
            PreviewWindow()
                .environmentObject(delegate.model)
                .environmentObject(delegate.sample)
        }
        .windowResizability(.contentSize)

        // This is the real thing. The window above only exists for comparing.
        MenuBarExtra("H9 Control Preview", systemImage: "headphones") {
            Panel()
                .environmentObject(delegate.model)
        }
        .menuBarExtraStyle(.window)
    }
}

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate {
    let model: PanelModel
    let sample: SampleBackend

    override init() {
        model = PanelModel()
        sample = SampleBackend(model: model)
        super.init()
        model.backend = sample
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        let arguments = CommandLine.arguments
        if let flag = arguments.firstIndex(of: "--snapshots"), flag + 1 < arguments.count {
            let folder = URL(fileURLWithPath: arguments[flag + 1], isDirectory: true)
            Task { await Snapshots(model: model, sample: sample, folder: folder).run() }
        } else {
            NSApp.activate(ignoringOtherApps: true)
        }
    }
}
