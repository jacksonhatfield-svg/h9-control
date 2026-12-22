import SwiftUI

/// Original abstract artwork, drawn rather than shipped, one per sample track.
struct Artwork: View {
    let track: Track

    var body: some View {
        Canvas { context, size in
            let side = min(size.width, size.height)
            context.scaleBy(x: side / 100, y: side / 100)
            switch track.id {
            case 0: Self.river(context)
            case 1: Self.eclipse(context)
            default: Self.falling(context)
            }
        }
        .aspectRatio(1, contentMode: .fit)
        .accessibilityHidden(true)
    }

    private static let square = Path(CGRect(x: 0, y: 0, width: 100, height: 100))

    private static func circle(_ x: CGFloat, _ y: CGFloat, _ radius: CGFloat) -> Path {
        Path(ellipseIn: CGRect(x: x - radius, y: y - radius, width: radius * 2, height: radius * 2))
    }

    /// Parallel currents bending round one bank.
    private static func river(_ context: GraphicsContext) {
        context.fill(square, with: .color(Color(red: 0.07, green: 0.23, blue: 0.18)))
        for index in 0..<7 {
            let offset = CGFloat(index) * 13
            var line = Path()
            line.move(to: CGPoint(x: -10, y: 14 + offset))
            line.addCurve(to: CGPoint(x: 110, y: -4 + offset),
                          control1: CGPoint(x: 38, y: -22 + offset),
                          control2: CGPoint(x: 56, y: 44 + offset))
            context.stroke(line, with: .color(Color(red: 0.90, green: 0.92, blue: 0.84)),
                           lineWidth: 1.5 + CGFloat(index) * 1.1)
        }
    }

    /// One disc sliding out from behind another.
    private static func eclipse(_ context: GraphicsContext) {
        context.fill(square, with: .color(Color(red: 0.08, green: 0.075, blue: 0.075)))
        context.fill(circle(60, 42, 30), with: .color(Color(red: 0.88, green: 0.24, blue: 0.13)))
        context.fill(circle(43, 57, 30), with: .color(Color(red: 0.08, green: 0.075, blue: 0.075)))
        for index in 0..<4 {
            context.stroke(circle(43, 57, 30 - CGFloat(index) * 7),
                           with: .color(.white.opacity(0.75)), lineWidth: 1.2)
        }
    }

    /// A sun and three stepped quarter rounds.
    private static func falling(_ context: GraphicsContext) {
        context.fill(square, with: .color(Color(red: 0.95, green: 0.70, blue: 0.16)))
        context.fill(circle(70, 30, 15), with: .color(Color(red: 0.99, green: 0.96, blue: 0.89)))
        for index in 0..<3 {
            let radius = CGFloat(84 - index * 26)
            context.fill(circle(0, 100, radius),
                         with: .color(index % 2 == 0
                                      ? Color(red: 0.72, green: 0.19, blue: 0.10)
                                      : Color(red: 0.95, green: 0.70, blue: 0.16)))
        }
    }
}
