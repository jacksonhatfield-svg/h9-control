# Frontend brief, round 2

Two frontends for the H9 Control menu bar panel, with the same content and states, so the owner can compare them.

- **Smooth** (`Frontends/Smooth`): a web prototype built on SmoothUI components, set in light Helvetica. It shows the more expressive direction.
- **Apple** (`Frontends/Apple`): a simpler native SwiftUI version that keeps to Apple's conventions, with a few light-touch variations.

Both use sample data. Neither talks to the headphones yet.

## What the owner said about round A1

"Incredibly cheap" and "not impressive at all". Specifically:

- The grey-blue background is awful.
- The copy "Battery, per cent" is silly.
- The font is unexciting.
- The black buttons are spaced with little care or thought.
- The ruled radio dial at the top looks very, very cheap.
- The information panel is sparse and empty. It doesn't feel intentional.

Earlier: no character or mascot, no vibe-coding cliché. The aim is Swiss functionality with bold Danish design and engineering.

## What the owner asked for

Content skeleton, dynamic island, glow hover cards, latch key, motion toggle and other toggles, the pearl press effect, responsive combobox, and rolling text for now playing (they use Apple Music). A light-weight Helvetica or similar. The ripple mesh is parked as a possible visualiser: don't use it yet.

## Content, the same in both

| Item | Sample value | Truth it must respect |
| --- | --- | --- |
| Name | Beoplay H9 | |
| Connection | Connected | Also: Not connected, Reconnecting with seconds left |
| Battery | 74% | Low at 15% or less |
| Time left | About 10 hours | An estimate from the published 14 hours with noise cancelling |
| Noise cancelling | On or Off | **Read-only.** The Mac can show it but not change it; it changes with a swipe on the ear cup. Never draw it as a working control |
| Now playing | See below | From Apple Music. Previous, play or pause, next |
| Volume | 46% | The Mac's output volume |
| Main action | Hand over to iPhone | Becomes Connect when not connected and Stop while reconnecting |
| Setting | Reconnect after a drop | On or off |
| Setting | Use H9 for sound on connect | On or off |
| Setting | Low battery warning | On or off |
| Setting | Recovery shortcut, ⌃⌥⌘H | On or off |
| Headphones | Beoplay H9; Beoplay H9, studio pair; AirPods Pro | Choice of paired device |
| Activity | A few recent timestamped events | |

Sample tracks, by Danish artists: "Riverside" by Agnes Obel (Philharmonics), "Moan" by Trentemøller (The Last Resort) and "Bakerman" by Laid Back (Hole in the Sky). No real album covers: make original abstract artwork.

## States

1. Connected and playing
2. Connected, paused, noise cancelling off
3. Connecting (waiting for data)
4. Reconnecting after a drop, counting down from 30 seconds
5. Not connected
6. Low battery, 12%

## Quality bar

- It must look expensive: considered spacing on one consistent grid, exact alignment, controlled hierarchy, no dead space and no crammed space.
- The product image does the emotional work. `Frontends/Shared/` holds rendered images of the headphones.
- Neutrals are truly neutral or very slightly warm. No blue-grey, no beige, no purple, no gradient wash.
- Copy is short, plain British English in sentence case. No label that explains a unit ("Battery" and "74%", never "Battery, per cent").
- Everything works by keyboard, meets WCAG AA contrast and respects Reduce Motion.
- Light and dark both look deliberate.
