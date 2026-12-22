# H9 Control

A macOS menu bar app for first-generation Beoplay H9 headphones. The aim is the most useful and enjoyable companion these headphones can have on a Mac. Reliable reconnection is the foundation. This file records what we know, what we've agreed and which features could come next.

## Working here

- `Source/H9.m`: the app, in one Objective-C file (AppKit, IOBluetooth, CoreAudio, Carbon hotkey).
- `Source/Recovery.h`: the connection state machine, in portable C with no Bluetooth calls. Tests are in `Source/Test.c`.
- `Source/Probe.m`: a read-only survey of the headphones. Run it with `bash Probe.command`, or add `watch` to log changes.
- `Design/`: interactive panel prototypes, one file per round. Keep earlier rounds for comparison.
- `bash Build.command` tests, compiles, signs and reveals the app.
- Test the portable code anywhere: `mkdir -p build && cc -std=c11 -Wall -Wextra Source/Test.c -o build/test && ./build/test`
- The app and probe only build on a Mac. Bluetooth and audio changes are unverified until tried with the headphones. Say so when handing over.

## Hard rules

1. **Copy only.** Send the headphones only the kinds of command we have observed the B&O app sending, within the values we have observed. Never guess at a write.
2. Never write to firmware, pairing or an unidentified characteristic.
3. Keep Bluetooth addresses and serial numbers out of the repository, logs and reports.
4. The probe stays read-only: no writes and no subscriptions.

## What the headphones expose

Read from one pair on macOS 27.0.1. Model `Beoplay H9`, hardware `HP15-MP-001`, firmware `5.0.1`. The Low Energy link opened and these values were readable while the Mac was connected for audio.

| Service / characteristic | Access | Value seen | Meaning |
| --- | --- | --- | --- |
| `180F` / `2A19` | read, notify | `4d` | Battery, 77%. Standard characteristic |
| `180A` / `2A24`, `2A26`, `2A27` | read | see above | Model, firmware, hardware |
| `180A` / `2A25` | read | hidden | Serial number |
| `FE89` / `773E4203-…` | read, write | 31 zero bytes | Unknown |
| `FE89` / `7DD2F744-…` | read, write, notify | `01` | Unknown |
| `FE89` / `44FA50B2-…` | read, write, notify | `4f` | Unknown |
| `FE89` / `4446CF5F-…` | read, write, notify | `030001` | Status. Third byte is very likely noise cancelling, second is probably playback. See below |
| `FE89` / `95C09F26-…` | read, write | `1501` or `0001`, then zeros | Unknown. Changed once, as playback tests began |
| `FE89` / `D5B5E4C2-…` | read, write, notify | `0000` | Unknown |
| `FE89` / `FA302D24-…` | read, write, notify | `01` then zeros | Unknown |
| `FE89` / `3BA91C2E-…` | read, write | hidden | Contains the Bluetooth address. Never write |

`FE89` is the vendor service advertised by the headphones. Its reads needed no authentication; whether writes do is untested. macOS also reports battery through the private `batteryPercentSingle`, which read 70 when `2A19` read 77, so prefer `2A19`.

### Status characteristic `4446CF5F-…`

From one three-minute watch: the owner swiped the ear cup to switch noise cancelling several times, then played, paused and skipped music.

- **Third byte:** flipped between `00` and `01` seven times during the swipes, then stayed put during playback. Which value means on is unconfirmed; `01` is the working guess.
- **Second byte:** stayed at `02` during the swipes, then moved mostly between `00` and `01` during playback. The meaning of each value is unconfirmed.
- **First byte:** always `03`. Unknown.

No write to this characteristic has been observed, so the app may read it but must not write it.

Battery wobbled between 72% and 74% within minutes. Smooth it before showing it or warning on it.

The B&O iPhone app still controls this pair. It offers listening modes and a bright/warm, energetic/relaxed matrix.

## Decisions

- Main direction: the companion app B&O never made for the Mac.
- The Mac centrepiece is a small, well-made panel opened from the menu bar. Use Apple's macOS 27 design kit for structure, menus and accessibility, with our own look on top. It must not look like generic AI-generated UI.
- Design language: Swiss functionality meets bold Danish design and engineering, with callbacks to 1970s B&O such as the Beogram 3000. No character or mascot.
- The owner likes the SmoothUI components (smoothui.dev). They are React, so recreate the motion natively instead of importing them. Keep interface motion under 0.3 seconds and respect Reduce Motion.
- EQ is not a priority. Don't build an elaborate one.
- The B&O tone matrix is not the centrepiece on a laptop. It may suit an iPhone app.
- An iPhone app is a later possibility, not current scope.

## Possible features

| Feature | Status |
| --- | --- |
| Exact battery level, with a low-battery warning | Ready to build |
| Menu bar panel | Agreed. Needs design |
| Noise cancelling state | Found. Confirm which value means on, then build |
| Noise cancelling switch | Blocked until we observe the B&O app writing it. Check whether the app has this switch |
| B&O listening modes as simple menu choices | Needs decoding. Low priority |
| Battery history and time remaining | Follows battery level |
| Listening stats | Possible on the Mac alone. Not yet agreed |
| Connect sounds or animation | Possible on the Mac alone. Not yet agreed |
| iPhone companion with the tone matrix | Later |

## Open questions

- Is `Design/panel-a1.html` the right direction? It proposes Helvetica Neue, which ships with macOS. Beoworld identifies the lettering on the Beomaster 1200 as Helvetica.
- Which minimum macOS version? The custom look no longer depends on macOS 26.
- What does "fun" mean here?
- Is this for one pair of headphones or for other H9 owners too?
