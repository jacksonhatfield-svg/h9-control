import SwiftUI

/// The menu bar panel. Everything sits on an 8 point rhythm inside 16 point margins.
struct Panel: View {
    static let width: CGFloat = 320
    @EnvironmentObject private var model: PanelModel

    var body: some View {
        Group {
            switch model.screen {
            case .main: MainScreen()
            case .settings: SettingsScreen()
            case .activity: ActivityScreen()
            }
        }
        .frame(width: Self.width)
    }
}

// MARK: - Main screen

private struct MainScreen: View {
    @EnvironmentObject private var model: PanelModel
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        VStack(spacing: 8) {
            Header()
                .padding(.bottom, 8)
            switch model.connection {
            case .connected, .connecting:
                Readouts()
                NowPlaying()
            case .reconnecting:
                Reconnecting()
                NowPlaying()
            case .disconnected:
                LastSeen()
            }
            MainAction()
                .padding(.top, 8)
            Footer()
        }
        .padding(.horizontal, 16)
        .padding(.top, 16)
        .padding(.bottom, 8)
        .animation(reduceMotion ? nil : .smooth(duration: 0.3), value: model.battery)
        .animation(reduceMotion ? nil : .smooth(duration: 0.3), value: model.noiseCancelling)
        .animation(reduceMotion ? nil : .smooth(duration: 0.3), value: model.secondsLeft)
    }
}

private struct Header: View {
    @EnvironmentObject private var model: PanelModel

    private var isPresent: Bool { model.connection == .connected }

    var body: some View {
        VStack(spacing: 0) {
            HeadphonesImage(device: model.device)
                .frame(height: 144)
                .opacity(isPresent ? 1 : 0.5)
                .padding(.bottom, 12)
            Text(model.device)
                .font(.title.weight(.light))
                .lineLimit(1)
                .accessibilityAddTraits(.isHeader)
            HStack(spacing: 6) {
                if model.connection == .connecting {
                    ProgressView()
                        .controlSize(.mini)
                }
                Text(model.status)
            }
            .font(.subheadline)
            .foregroundStyle(.secondary)
            .padding(.top, 2)
        }
        .frame(maxWidth: .infinity)
    }
}

struct HeadphonesImage: View {
    let device: String
    @Environment(\.colorScheme) private var colorScheme

    private static let hero: NSImage? = Bundle.main.url(forResource: "h9-hero", withExtension: "png")
        .flatMap(NSImage.init(contentsOf:))

    var body: some View {
        if device.hasPrefix("Beoplay"), let hero = Self.hero {
            Image(nsImage: hero)
                .resizable()
                .interpolation(.high)
                .scaledToFit()
                // Black leather needs a little more light on a dark panel.
                .brightness(colorScheme == .dark ? 0.08 : 0)
                .accessibilityHidden(true)
        } else {
            Image(systemName: device.hasPrefix("AirPods") ? "airpodspro" : "headphones")
                .font(.system(size: 72, weight: .ultraLight))
                .foregroundStyle(.primary)
                .accessibilityHidden(true)
        }
    }
}

/// Battery and noise cancelling, side by side. Both are readouts, so neither looks pressable.
private struct Readouts: View {
    @EnvironmentObject private var model: PanelModel

    var body: some View {
        Card {
            HStack(spacing: 0) {
                Readout(label: "Battery",
                        symbol: model.batterySymbol,
                        tint: model.isLow ? .red : nil,
                        value: "\(model.battery)%",
                        detail: model.timeLeft)
                    .contentTransition(.numericText(value: Double(model.battery)))
                Divider()
                Readout(label: "Noise cancelling",
                        symbol: "ear",
                        tint: nil,
                        value: model.noiseCancelling ? "On" : "Off",
                        detail: "Swipe ear cup to change")
                    .contentTransition(.opacity)
            }
            .fixedSize(horizontal: false, vertical: true)
        }
        .redacted(reason: model.connection == .connecting ? .placeholder : [])
        .accessibilityHidden(model.connection == .connecting)
    }
}

private struct Readout: View {
    let label: String
    let symbol: String
    let tint: Color?
    let value: String
    let detail: String

    var body: some View {
        VStack(spacing: 2) {
            HStack(spacing: 4) {
                Image(systemName: symbol)
                    .foregroundStyle(tint.map(AnyShapeStyle.init) ?? AnyShapeStyle(.secondary))
                Text(label)
                    .foregroundStyle(.secondary)
            }
            .font(.subheadline)
            Text(value)
                .font(.largeTitle.weight(.light))
                .monospacedDigit()
            Text(detail)
                .font(.subheadline)
                .foregroundStyle(.secondary)
        }
        .lineLimit(1)
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(label)
        .accessibilityValue("\(value). \(detail)")
    }
}

private struct Reconnecting: View {
    @EnvironmentObject private var model: PanelModel

    var body: some View {
        Card {
            VStack(spacing: 8) {
                InfoRow("Trying again") {
                    Text("\(model.secondsLeft) seconds left")
                        .monospacedDigit()
                        .contentTransition(.numericText(value: Double(model.secondsLeft)))
                }
                ProgressView(value: Double(PanelModel.reconnectWindow - model.secondsLeft),
                             total: Double(PanelModel.reconnectWindow))
                    .progressViewStyle(.linear)
                    .labelsHidden()
            }
        }
    }
}

private struct LastSeen: View {
    @EnvironmentObject private var model: PanelModel

    var body: some View {
        Card {
            VStack(spacing: 8) {
                InfoRow("Last connected") {
                    Text(model.lastSeen, format: .relative(presentation: .named))
                }
                Divider()
                InfoRow("Last battery level") {
                    Text("\(model.battery)%")
                }
            }
        }
    }
}

// MARK: - Now playing

private struct NowPlaying: View {
    @EnvironmentObject private var model: PanelModel
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var isWaiting: Bool { model.connection == .connecting }

    var body: some View {
        Card {
            VStack(spacing: 12) {
                HStack(spacing: 12) {
                    artwork
                    title
                }
                controls
                volume
            }
        }
        .disabled(isWaiting)
    }

    private var artwork: some View {
        ZStack {
            if isWaiting {
                Rectangle().fill(.quaternary)
            } else {
                Artwork(track: model.track)
                    .id(model.track.id)
                    .transition(.opacity)
            }
        }
        .frame(width: 56, height: 56)
        .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
        .animation(reduceMotion ? nil : .smooth(duration: 0.35), value: model.track)
    }

    private var title: some View {
        ZStack(alignment: .leading) {
            VStack(alignment: .leading, spacing: 2) {
                Text(model.track.title)
                    .font(.headline)
                Text(model.track.artist)
                    .foregroundStyle(.secondary)
                Text(model.track.album)
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            }
            .lineLimit(1)
            .id(model.track.id)
            .transition(reduceMotion ? .identity : AnyTransition(.blurReplace))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .animation(reduceMotion ? nil : .smooth(duration: 0.35), value: model.track)
        .redacted(reason: isWaiting ? .placeholder : [])
        .accessibilityElement(children: .combine)
        .accessibilityHidden(isWaiting)
    }

    private var controls: some View {
        HStack(spacing: 24) {
            transport("Previous track", "backward.fill") { model.backend?.previousTrack() }
                .font(.title3)
            transport(model.isPlaying ? "Pause" : "Play",
                      model.isPlaying ? "pause.fill" : "play.fill") { model.backend?.togglePlayback() }
                .font(.title)
            transport("Next track", "forward.fill") { model.backend?.nextTrack() }
                .font(.title3)
        }
    }

    private func transport(_ label: String, _ symbol: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol)
                .contentTransition(reduceMotion ? .identity : .symbolEffect(.replace))
                .frame(width: 32, height: 28)
                .contentShape(Rectangle())
        }
        .buttonStyle(.borderless)
        .foregroundStyle(isWaiting ? .tertiary : .primary)
        .help(label)
        .accessibilityLabel(label)
    }

    private var volume: some View {
        Slider(value: $model.volume, in: 0...1) {
            Text("Volume")
        } minimumValueLabel: {
            Image(systemName: "speaker.fill")
        } maximumValueLabel: {
            Image(systemName: "speaker.wave.3.fill")
        }
        .labelsHidden()
        .controlSize(.small)
        .font(.subheadline)
        .foregroundStyle(.secondary)
        .help("Volume \(Int((model.volume * 100).rounded()))%")
        .accessibilityValue("\(Int((model.volume * 100).rounded()))%")
    }
}

// MARK: - Actions

private struct MainAction: View {
    @EnvironmentObject private var model: PanelModel

    var body: some View {
        switch model.connection {
        case .connected:
            button("Hand over to iPhone", prominent: false) { model.backend?.handOver() }
        case .connecting, .reconnecting:
            button("Stop", prominent: false) { model.backend?.stop() }
        case .disconnected:
            button("Connect", prominent: true) { model.backend?.connect() }
        }
    }

    private func button(_ title: String, prominent: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title).frame(maxWidth: .infinity)
        }
        .controlSize(.large)
        .modifier(ActionStyle(prominent: prominent))
    }
}

/// Liquid Glass where it exists, the standard bordered buttons where it doesn't.
private struct ActionStyle: ViewModifier {
    let prominent: Bool

    func body(content: Content) -> some View {
        if #available(macOS 26.0, *) {
            if prominent {
                content.buttonStyle(.glassProminent)
            } else {
                content.buttonStyle(.glass)
            }
        } else if prominent {
            content.buttonStyle(.borderedProminent)
        } else {
            content.buttonStyle(.bordered)
        }
    }
}

private struct Footer: View {
    @EnvironmentObject private var model: PanelModel

    var body: some View {
        HStack(spacing: 0) {
            Button("Settings") { model.screen = .settings }
                .keyboardShortcut(",")
            Button("Activity") { model.screen = .activity }
            Spacer()
            Button("Quit") { NSApp.terminate(nil) }
                .keyboardShortcut("q")
        }
        .buttonStyle(.accessoryBar)
        // The bar buttons carry their own inset, so pull the words back to the margin.
        .padding(.horizontal, -8)
    }
}

// MARK: - Shared pieces

/// A quiet group, like a section in System Settings.
struct Card<Content: View>: View {
    @ViewBuilder let content: Content

    var body: some View {
        content
            .frame(maxWidth: .infinity)
            .padding(12)
            .background(.quinary, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
    }
}

/// A label on the left and its value on the right.
struct InfoRow<Value: View>: View {
    let title: String
    let value: Value

    init(_ title: String, @ViewBuilder value: () -> Value) {
        self.title = title
        self.value = value()
    }

    var body: some View {
        HStack(spacing: 8) {
            Text(title)
            Spacer(minLength: 0)
            value.foregroundStyle(.secondary)
        }
        .lineLimit(1)
        .accessibilityElement(children: .combine)
    }
}

/// The title bar of a second screen, with the way back.
struct ScreenTitle: View {
    @EnvironmentObject private var model: PanelModel
    let title: String

    var body: some View {
        Text(title)
            .font(.headline)
            .accessibilityAddTraits(.isHeader)
            .frame(maxWidth: .infinity)
            .overlay(alignment: .leading) {
                Button { model.screen = .main } label: {
                    Image(systemName: "chevron.left")
                }
                .buttonStyle(.accessoryBar)
                .keyboardShortcut(.cancelAction)
                .help("Back")
                .accessibilityLabel("Back")
                .padding(.leading, -8)
            }
            .frame(height: 24)
    }
}
