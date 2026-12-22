import SwiftUI

struct SettingsScreen: View {
    @EnvironmentObject private var model: PanelModel

    var body: some View {
        VStack(spacing: 8) {
            ScreenTitle(title: "Settings")
                .padding(.bottom, 4)
            Card {
                ControlRow("Device") {
                    Picker("Device", selection: $model.device) {
                        ForEach(model.devices, id: \.self) { Text($0) }
                    }
                    .pickerStyle(.menu)
                    .fixedSize()
                }
            }
            Card {
                VStack(spacing: 8) {
                    setting("Reconnect after a drop", "Tries for 30 seconds", $model.reconnectAfterDrop)
                    Divider()
                    setting("Use H9 for sound on connect", nil, $model.useForSound)
                    Divider()
                    setting("Low battery warning", "At 15%", $model.lowBatteryWarning)
                    Divider()
                    setting("Recovery shortcut", "⌃⌥⌘H", $model.recoveryShortcut)
                }
            }
        }
        .padding(16)
    }

    private func setting(_ title: String, _ detail: String?, _ value: Binding<Bool>) -> some View {
        ControlRow(title, detail: detail) {
            Toggle(title, isOn: value)
                .toggleStyle(.switch)
                .controlSize(.mini)
        }
    }
}

/// A label on the left and a control on the right, sharing one accessible name.
private struct ControlRow<Control: View>: View {
    let title: String
    let detail: String?
    let control: Control

    init(_ title: String, detail: String? = nil, @ViewBuilder control: () -> Control) {
        self.title = title
        self.detail = detail
        self.control = control()
    }

    var body: some View {
        HStack(spacing: 8) {
            VStack(alignment: .leading, spacing: 1) {
                Text(title)
                if let detail {
                    Text(detail)
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }
            }
            .fixedSize()
            .accessibilityHidden(true)
            Spacer(minLength: 0)
            control
                .labelsHidden()
                .accessibilityHint(detail ?? "")
        }
        .frame(minHeight: 24)
    }
}

struct ActivityScreen: View {
    @EnvironmentObject private var model: PanelModel

    var body: some View {
        VStack(spacing: 8) {
            ScreenTitle(title: "Activity")
                .padding(.bottom, 4)
            Card {
                VStack(spacing: 8) {
                    ForEach(model.activity) { event in
                        if event.id != model.activity.first?.id { Divider() }
                        InfoRow(event.text) {
                            Text(event.time, format: .dateTime.hour().minute())
                                .monospacedDigit()
                        }
                    }
                }
            }
        }
        .padding(16)
    }
}
