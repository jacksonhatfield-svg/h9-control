import SwiftUI

/// `--snapshots <folder>` writes a picture of every state, then quits.
/// It photographs the real screen when macOS allows it, so glass, materials and
/// controls are what a person would see, and falls back to drawing the view.
@MainActor
struct Snapshots {
    let model: PanelModel
    let sample: SampleBackend
    let folder: URL

    private final class KeyWindow: NSWindow {
        override var canBecomeKey: Bool { true }
        override var canBecomeMain: Bool { true }
    }

    func run() async {
        setvbuf(stdout, nil, _IOLBF, 0)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        checkSymbols()
        for screen in NSScreen.screens { print("SNAPSHOT display \(screen.frame) at \(screen.backingScaleFactor)x") }
        NSApp.activate(ignoringOtherApps: true)
        await pause(1.5)
        let desktop = makeDesktop()
        defer { desktop.close() }

        let preview = NSApp.windows.first { $0.title == "H9 Control Preview" }
        for appearance in [Appearance.light, .dark] {
            appearance.apply()
            sample.show(.playing, ticking: false)
            if let preview {
                place(preview)
                preview.makeKeyAndOrderFront(nil)
                await pause(1)
                capture(preview, name: "window-\(appearance.rawValue.lowercased())", margin: 24)
            }
        }
        preview?.orderOut(nil)

        for appearance in [Appearance.light, .dark] {
            appearance.apply()
            await panels(suffix: appearance.rawValue.lowercased())
        }
        await menuBar()
        NSApp.terminate(nil)
    }

    private func panels(suffix: String) async {
        let names: [(Scenario, String)] = [
            (.playing, "1-playing"), (.paused, "2-paused"), (.connecting, "3-connecting"),
            (.reconnecting, "4-reconnecting"), (.disconnected, "5-not-connected"), (.low, "6-low-battery")
        ]
        for (scenario, name) in names {
            sample.show(scenario, ticking: false)
            if scenario == .reconnecting { model.secondsLeft = 24 }
            await panel("\(name)-\(suffix)")
        }
        sample.show(.playing, ticking: false)
        model.screen = .settings
        await panel("7-settings-\(suffix)")
        model.screen = .activity
        await panel("8-activity-\(suffix)")
        model.screen = .main
        for track in SampleBackend.tracks.dropFirst() where suffix == "light" {
            model.track = track
            await panel("9-track-\(track.id + 1)-\(suffix)")
        }
        model.track = SampleBackend.tracks[0]
    }

    private func panel(_ name: String) async {
        let view = NSHostingView(rootView: Panel()
            .modifier(PanelChrome())
            .padding(32)
            .background(Color(nsColor: .windowBackgroundColor))
            .environmentObject(model))
        let window = KeyWindow(contentRect: NSRect(origin: .zero, size: view.fittingSize),
                               styleMask: .borderless, backing: .buffered, defer: false)
        window.isReleasedWhenClosed = false
        window.contentView = view
        place(window)
        window.makeKeyAndOrderFront(nil)
        await pause(0.8)
        capture(window, name: name, margin: 0)
        window.close()
    }

    /// A plain grey desktop, so nothing on the machine ends up in the pictures.
    private func makeDesktop() -> NSWindow {
        let sharpest = NSScreen.screens.max { $0.backingScaleFactor < $1.backingScaleFactor }
        let window = NSWindow(contentRect: sharpest?.frame ?? .zero, styleMask: .borderless, backing: .buffered, defer: false)
        window.isReleasedWhenClosed = false
        window.backgroundColor = NSColor(name: nil) { appearance in
            NSColor(white: appearance.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua ? 0.22 : 0.84, alpha: 1)
        }
        window.orderFront(nil)
        return window
    }

    /// The middle of the sharpest screen.
    private func place(_ window: NSWindow) {
        guard let screen = NSScreen.screens.max(by: { $0.backingScaleFactor < $1.backingScaleFactor }) else { return }
        let area = screen.visibleFrame
        window.setFrameOrigin(NSPoint(x: (area.midX - window.frame.width / 2).rounded(),
                                      y: (area.midY - window.frame.height / 2).rounded()))
    }

    /// Opens the actual menu bar item, the way a click would.
    private func menuBar() async {
        for appearance in [Appearance.light, .dark] {
            appearance.apply()
            sample.show(.playing, ticking: false)
            guard let button = statusButton() else { print("SNAPSHOT menu bar item not found"); return }
            let before = Set(NSApp.windows.filter(\.isVisible).map(\.windowNumber))
            button.performClick(nil)
            await pause(1.2)
            let opened = NSApp.windows.first { $0.isVisible && !before.contains($0.windowNumber) }
            if let opened {
                print("SNAPSHOT menu bar panel \(opened.frame)")
                capture(opened, name: "menubar-\(appearance.rawValue.lowercased())", margin: 32)
                button.performClick(nil)
                await pause(0.6)
            } else {
                print("SNAPSHOT menu bar panel did not open")
            }
        }
    }

    private func statusButton() -> NSStatusBarButton? {
        func find(_ view: NSView) -> NSStatusBarButton? {
            (view as? NSStatusBarButton) ?? view.subviews.lazy.compactMap(find).first
        }
        return NSApp.windows.lazy.compactMap { $0.contentView.flatMap(find) }.first
    }

    private func capture(_ window: NSWindow, name: String, margin: CGFloat) {
        let file = folder.appendingPathComponent("\(name).png")
        guard let screen = window.screen ?? NSScreen.main else { return }
        let area = window.frame.insetBy(dx: -margin, dy: -margin).intersection(screen.frame)
        let top = (NSScreen.screens.first?.frame.maxY ?? screen.frame.maxY) - area.maxY
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/usr/sbin/screencapture")
        process.arguments = ["-x", "-R", "\(Int(area.minX)),\(Int(top)),\(Int(area.width)),\(Int(area.height))", file.path]
        try? process.run()
        process.waitUntilExit()
        if process.terminationStatus == 0, FileManager.default.fileExists(atPath: file.path) {
            print("SNAPSHOT \(name): screen, \(screen.backingScaleFactor)x, \(area)")
            return
        }
        guard let view = window.contentView,
              let bitmap = view.bitmapImageRepForCachingDisplay(in: view.bounds) else { return }
        view.cacheDisplay(in: view.bounds, to: bitmap)
        try? bitmap.representation(using: .png, properties: [:])?.write(to: file)
        print("SNAPSHOT \(name): drawn view, not the screen")
    }

    private func checkSymbols() {
        for symbol in ["headphones", "airpodspro", "ear", "battery.100percent", "battery.75percent",
                       "battery.50percent", "battery.25percent", "backward.fill", "play.fill", "pause.fill",
                       "forward.fill", "speaker.fill", "speaker.wave.3.fill", "chevron.left"]
        where NSImage(systemSymbolName: symbol, accessibilityDescription: nil) == nil {
            print("SNAPSHOT missing symbol \(symbol)")
        }
    }

    private func pause(_ seconds: Double) async {
        try? await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
    }
}
