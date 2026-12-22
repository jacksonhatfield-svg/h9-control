# Apple

The simpler direction for the H9 Control panel: native SwiftUI, Apple's standard controls, and a few light touches. Sample data only. It doesn't talk to the headphones or Apple Music.

## Look at it

`Screenshots/` holds every state, photographed on a Mac runner. To run it, double-click `Run.command`, or from the repository root:

```sh
bash Frontends/Apple/Run.command
```

It needs macOS 14 or later and Apple's Command Line Tools. A window opens with the panel and a list of states beside it. The same panel is also in the menu bar.

## Change it

The panel is in `Sources/Panel.swift`, its other screens in `Sources/Screens.swift` and the sample content in `Sources/Sample.swift`. The product image comes from `../Shared`.
