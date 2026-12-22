import SwiftUI

/// The panel on the left; on the right, controls that aren't part of the app.
struct PreviewWindow: View {
    var body: some View {
        HStack(spacing: 0) {
            Panel()
                .modifier(PanelChrome())
                .padding(40)
                .frame(minHeight: 640, alignment: .top)
            Divider()
            PreviewControls()
                .frame(width: 288)
        }
        .fixedSize(horizontal: true, vertical: false)
    }
}

/// The menu bar gives the real panel its background. This stands in for it elsewhere.
struct PanelChrome: ViewModifier {
    func body(content: Content) -> some View {
        let shape = RoundedRectangle(cornerRadius: 20, style: .continuous)
        // Glass needs the macOS 26 SDK to compile, so older Command Line Tools use a material.
        #if compiler(>=6.2)
        if #available(macOS 26.0, *) {
            content.glassEffect(.regular, in: shape)
        } else {
            material(content, in: shape)
        }
        #else
        material(content, in: shape)
        #endif
    }

    private func material(_ content: Content, in shape: RoundedRectangle) -> some View {
        content
            .background(.regularMaterial, in: shape)
            .overlay(shape.strokeBorder(.separator))
    }
}

enum Appearance: String, CaseIterable, Identifiable {
    case automatic = "Auto", light = "Light", dark = "Dark"
    var id: String { rawValue }

    @MainActor static var current: Appearance {
        switch NSApp.appearance?.name {
        case .some(.aqua): return .light
        case .some(.darkAqua): return .dark
        default: return .automatic
        }
    }

    /// Set on the whole app, so the menu bar panel follows too.
    @MainActor func apply() {
        switch self {
        case .automatic: NSApp.appearance = nil
        case .light: NSApp.appearance = NSAppearance(named: .aqua)
        case .dark: NSApp.appearance = NSAppearance(named: .darkAqua)
        }
    }
}

private struct PreviewControls: View {
    @EnvironmentObject private var model: PanelModel
    @EnvironmentObject private var sample: SampleBackend

    var body: some View {
        Form {
            Section {
                Picker("State", selection: Binding(get: { sample.scenario }, set: { sample.show($0) })) {
                    ForEach(Scenario.allCases) { Text($0.rawValue).tag($0) }
                }
                .pickerStyle(.inline)
                .labelsHidden()
            } header: {
                Text("Preview")
                Text("Sample data. These controls aren’t part of the app.")
            }
            Section {
                LabeledContent("Ear cup") {
                    Button("Swipe") { sample.swipeEarCup() }
                        .disabled(model.connection != .connected)
                }
                Picker("Appearance", selection: Binding(get: { Appearance.current },
                                                        set: { $0.apply(); sample.objectWillChange.send() })) {
                    ForEach(Appearance.allCases) { Text($0.rawValue).tag($0) }
                }
            }
        }
        .formStyle(.grouped)
    }
}
