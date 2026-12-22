import SwiftUI

/// The six states in the brief.
enum Scenario: String, CaseIterable, Identifiable {
    case playing = "Connected and playing"
    case paused = "Paused, noise cancelling off"
    case connecting = "Connecting"
    case reconnecting = "Reconnecting after a drop"
    case disconnected = "Not connected"
    case low = "Low battery"

    var id: String { rawValue }
}

/// Stands in for the headphones, the Mac's audio and Apple Music.
@MainActor
final class SampleBackend: ObservableObject, PanelBackend {
    static let tracks = [
        Track(id: 0, title: "Riverside", artist: "Agnes Obel", album: "Philharmonics"),
        Track(id: 1, title: "Moan", artist: "Trentemøller", album: "The Last Resort"),
        Track(id: 2, title: "Bakerman", artist: "Laid Back", album: "Hole in the Sky")
    ]

    @Published private(set) var scenario: Scenario = .playing
    private let model: PanelModel
    private var countdown: Task<Void, Never>?

    init(model: PanelModel) {
        self.model = model
        let now = Date()
        model.lastSeen = now.addingTimeInterval(-26 * 60)
        model.activity = [
            (-4, "Playing from Apple Music"),
            (-5, "Reconnected in 4 seconds"),
            (-5, "Connection dropped"),
            (-52, "Connected to this Mac"),
            (-190, "Handed over to iPhone")
        ].map { Event(time: now.addingTimeInterval(Double($0.0) * 60), text: $0.1) }
    }

    /// `ticking` is off for screenshots, so the countdown holds still.
    func show(_ scenario: Scenario, ticking: Bool = true) {
        countdown?.cancel()
        self.scenario = scenario
        model.screen = .main
        model.handedOver = false
        model.battery = scenario == .low ? 12 : 74
        model.noiseCancelling = scenario != .paused
        model.isPlaying = scenario == .playing || scenario == .low
        switch scenario {
        case .playing, .paused, .low:
            model.connection = .connected
        case .connecting:
            model.connection = .connecting
        case .disconnected:
            model.connection = .disconnected
        case .reconnecting:
            model.connection = .reconnecting
            model.secondsLeft = PanelModel.reconnectWindow
            if ticking { startCountdown() }
        }
    }

    /// What a swipe on the ear cup would report.
    func swipeEarCup() {
        model.noiseCancelling.toggle()
        model.log("Noise cancelling turned \(model.noiseCancelling ? "on" : "off")")
    }

    func connect() {
        show(.connecting)
        countdown = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 2_000_000_000)
            guard let self, !Task.isCancelled else { return }
            self.show(.playing)
            self.model.log("Connected to this Mac")
        }
    }

    func stop() {
        show(.disconnected)
        model.log("Stopped trying to connect")
    }

    func handOver() {
        show(.disconnected)
        model.handedOver = true
        model.lastSeen = Date()
        model.log("Handed over to iPhone")
    }

    func previousTrack() { move(by: -1) }
    func nextTrack() { move(by: 1) }
    func togglePlayback() { model.isPlaying.toggle() }

    private func move(by step: Int) {
        let count = Self.tracks.count
        model.track = Self.tracks[(model.track.id + step + count) % count]
    }

    private func startCountdown() {
        countdown = Task { [weak self] in
            while true {
                try? await Task.sleep(nanoseconds: 1_000_000_000)
                guard let self, !Task.isCancelled else { return }
                if self.model.secondsLeft > 1 {
                    self.model.secondsLeft -= 1
                } else {
                    self.show(.disconnected)
                    self.model.log("Couldn’t reconnect")
                    return
                }
            }
        }
    }
}
