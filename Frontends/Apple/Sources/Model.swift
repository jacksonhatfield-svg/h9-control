import SwiftUI

enum Connection {
    case connected, connecting, reconnecting, disconnected
}

struct Track: Equatable, Identifiable {
    let id: Int
    let title: String
    let artist: String
    let album: String
}

struct Event: Identifiable {
    let id = UUID()
    let time: Date
    let text: String
}

enum Screen {
    case main, settings, activity
}

/// Everything the panel can ask for. The preview answers with `SampleBackend`.
/// The real app would add one backed by IOBluetooth, CoreAudio and Apple Music.
/// There is no way to set noise cancelling: the headphones only report it.
@MainActor
protocol PanelBackend: AnyObject {
    func connect()
    func stop()
    func handOver()
    func previousTrack()
    func togglePlayback()
    func nextTrack()
}

/// What the panel shows. A backend writes the published values; views read them.
@MainActor
final class PanelModel: ObservableObject {
    static let reconnectWindow = 30

    // Reported by the headphones
    @Published var connection: Connection = .connected
    @Published var battery = 74
    @Published var noiseCancelling = true

    // Reported by the Mac
    @Published var track = SampleBackend.tracks[0]
    @Published var isPlaying = true
    @Published var volume = 0.46
    @Published var secondsLeft = PanelModel.reconnectWindow
    @Published var lastSeen = Date()
    @Published var handedOver = false
    @Published var activity: [Event] = []

    // Choices
    @Published var device = "Beoplay H9"
    @Published var reconnectAfterDrop = true
    @Published var useForSound = true
    @Published var lowBatteryWarning = true
    @Published var recoveryShortcut = true

    // Navigation
    @Published var screen: Screen = .main

    let devices = ["Beoplay H9", "Beoplay H9, studio pair", "AirPods Pro"]
    var backend: PanelBackend?

    var isLow: Bool { battery <= 15 }

    var status: String {
        switch connection {
        case .connected: return isLow ? "Connected, battery low" : "Connected"
        case .connecting: return "Connecting…"
        case .reconnecting: return "Connection dropped"
        case .disconnected: return handedOver ? "Handed over to iPhone" : "Not connected"
        }
    }

    /// An estimate from the published 14 hours with noise cancelling.
    var timeLeft: String {
        let hours = Double(battery) / 100 * 14
        if hours < 0.75 { return "Under an hour" }
        if hours >= 3 { return "About \(Int(hours.rounded())) hours" }
        let halves = Int((hours * 2).rounded())
        if halves == 2 { return "About 1 hour" }
        return "About \(halves / 2)\(halves % 2 == 1 ? "½" : "") hours"
    }

    var batterySymbol: String {
        switch battery {
        case 88...: return "battery.100percent"
        case 63..<88: return "battery.75percent"
        case 38..<63: return "battery.50percent"
        default: return "battery.25percent"
        }
    }

    func log(_ text: String) {
        activity.insert(Event(time: Date(), text: text), at: 0)
        activity = Array(activity.prefix(6))
    }
}
