# H9 Control

A macOS menu bar app for first-generation Beoplay H9 headphones. The aim is the most useful and enjoyable companion these headphones can have on a Mac. Reliable reconnection is the foundation. This file records what we know, what we've agreed and which features could come next.

## Working here

- `Source/H9.m`: the app, in one Objective-C file (AppKit, IOBluetooth, CoreBluetooth, CoreAudio, WebKit, Carbon hotkey). It shows the Smooth panel in a web view and feeds it real values. A secondary click on the menu bar item opens the old plain menu.
- The panel is `Frontends/Smooth/preview.html`, copied into the app as `Panel.html`. The same file is the preview in a browser. `Frontends/Smooth/src/data/live.ts` is the line between the two: the app calls `window.h9.receive(state)`, the panel posts messages back. Run `npm run build` in `Frontends/Smooth` before `Build.command` when the frontend changes.
- `Source/Recovery.h`: the connection state machine, in portable C with no Bluetooth calls. Tests are in `Source/Test.c`.
- `Source/Probe.m`: a read-only survey of the headphones. Run it with `bash Probe.command`, or add `watch` to log changes.
- `Frontends/`: the chosen Smooth prototype and the Apple alternative, with a shared brief. Both use sample data. Open `Frontends/Smooth/preview.html`, or run `bash Frontends/Apple/Run.command` on a Mac.
- `.github/workflows/mac.yml` compiles the Mac code on GitHub's runners.
- `Design/`: interactive panel prototypes, one file per round. Keep earlier rounds for comparison.
- `bash Build.command` tests, compiles, signs and reveals the app.
- Test the portable code anywhere: `mkdir -p build && cc -std=c11 -Wall -Wextra Source/Test.c -o build/test && ./build/test`
- The app, probe and SwiftUI frontend only build on a Mac. Bluetooth and audio changes are unverified until tried with the headphones. Say so when handing over.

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
- The Smooth design becomes the Mac app through a web view, not a SwiftUI rebuild. The owner chose this in round 4. The first build is the main panel, island and Settings on real data; Sound and Listening are shown but say they are not live.
- The app reads battery (`2A19`) and the status value by asking every few seconds. It never subscribes and never writes to the headphones.
- The Smooth frontend is the chosen direction, with changes to come. `Frontends/Apple` stays for reference; don't develop it further.
- EQ runs on the Mac, never on the headphones. It has five named parts, not frequencies, and each pair keeps its own sound.
- Supported pairs: Beoplay H9 and first-generation AirPods Pro.
- The Sound screen opens on Tone: a pad with two axes, warm to bright and relaxed to energetic, like B&O's matrix. It replaced Stage in round 4. Terrain shows the same sound as five faders. A sound can be saved under a name, for each pair.
- An iPhone app is a later possibility, not current scope.

## Taste log

Show first drafts as soon as they exist. The owner wants to look first, then critique and refine together.

Round A1 (`Design/panel-a1.html`) was rejected as cheap. The owner disliked:

- the grey-blue background
- copy that explains a unit, such as "Battery, per cent"
- the ruled radio dial, and by extension literal retro hi-fi pastiche
- buttons spaced without care
- sparse information areas that don't look intentional
- heavy Helvetica. Try a light weight

SmoothUI components the owner picked: content skeleton, dynamic island, glow hover cards, latch key, motion toggle and other toggles, pearl press, responsive combobox, and rolling text for now playing from Apple Music. Ripple mesh is parked as a possible visualiser.

Round 2 of Smooth. The owner asked for, and got as a first draft:

- glow under the pointer: far dimmer, and none on the lines between tiles
- Settings switches as keys: a drawn keyboard that follows the real one, with the list below it. No toggles
- a shorter Activity list, so more settings fit
- an EQ screen: Stage (parts of the music around you, closer is louder), with Terrain as a second look at the same sound. The owner leans towards Stage
- a Listening screen with usage stats
- AirPods Pro, first generation, as the only other pair
- SmoothUI's Aurora Curtain behind frost, beams only, on a slightly darker panel

Secondary text sits straight on the aurora, so check contrast against the moving light, not a flat colour.

Round 3 of Smooth. The owner said, and this round changed:

- the aurora's colours were muted, and the yellow one sickly. Each track now has a saturated palette of neighbouring hues. On a dark panel yellow turns olive, so that track uses oranges there. Dark light is dimmer than pale light, to keep secondary text at 4.5:1
- Settings gains a third list of ordinary options beside Switches and Shortcuts. It is labelled General, because "Settings" inside Settings reads oddly. The owner asked for "Settings", so confirm the name
- Terrain is liked, but must be a normal EQ fader chart and move more slowly, in time with the song if the tempo can be read. It is now five faders on a ±6 dB scale with the curve through them, and one ridge rolls back every quarter beat
- the starting points on the Sound screen (As recorded, Warm, Speech, Late night) must change before the build. Not yet decided what to
- the edge of the Hand over to iPhone button was fussy. It now has one edge, with the sheen on the face
- a small glowing green lamp beside Connected. Amber and quicker while connecting or reconnecting, absent when not connected
- the island's open state used a blown-up crop of a render for its disc. It is now drawn

Also fixed in the audit: the Listening chart and facts now sit on plates, so nothing small rests on the aurora; the drawn keyboard lines up with the cards; the three places at the foot of the panel are centred on thirds.

Round 4 of Smooth. The owner approved round 3 and asked for two changes before the build:

- Stage becomes a normal two-axis, four-quarter EQ pad where presets can be saved. Done as Tone. Each place on the pad is one sound; a sound made on the faders shows at its nearest place
- the Music bars on Listening must not be black, and should be more colourful. The chart now has three fixed colours (red, blue, yellow) that don't change with the track

- the black disc on the Tone pad was hated: it is now a dot of the artwork's colour with a pale rim. No dark tokens on the pad
- the white "Hold to compare" pill was hated: it is now plain words beside a drawn C key

The owner may scan the headphones with Polycam later; it is not part of this round.

First live build, untried on a Mac when written. To check with the headphones: the panel opens under the menu bar item and closes on a click outside; battery and noise cancelling fill in within a few seconds; Music's track, position and sleeve appear after allowing automation; the island drops for connect, low battery, reconnecting and hand over; volume follows the Mac. Ask for a GLB with textures in `Frontends/Shared/`. Use it to re-render the hero, side and top images with `render.py`, and to correct the model's shape and colour.

## Possible features

| Feature | Status |
| --- | --- |
| Exact battery level, with a low-battery warning | Ready to build |
| Menu bar panel | Built as a web view on real data. Untried on a Mac |
| Noise cancelling state | Found. Confirm which value means on, then build |
| Noise cancelling switch | Blocked until we observe the B&O app writing it. Check whether the app has this switch |
| B&O listening modes as simple menu choices | Needs decoding. Low priority |
| Battery history and time remaining | Follows battery level |
| Now playing from Apple Music, with rolling text | Built with AppleScript. Needs the automation prompt allowed. Untried |
| Ripple mesh music visualiser | Parked |
| Mac EQ, as Tone and Terrain, with saved sounds | Prototyped. Needs Apple's audio taps (macOS 14.2 or later) |
| Sound pictures in time with the song | Prototyped with sample tempos. Apple Music only gives a tempo when the track's own data has one, so count beats from the audio tap instead |
| Ordinary settings: open at login, menu bar battery, appearance, warning level, retry time | Prototyped. The warning level and retry time are not wired to the sample states |
| Listening stats | Prototyped. Counts this Mac only |
| Time in Apple Podcasts | Should follow from which app is playing. Episode names have no official route |
| Single-key switches while the panel is open | Prototyped |
| AirPods Pro: left, right and case battery | Prototyped. macOS already has private left and right values, untested |
| Connect sounds or animation | Possible on the Mac alone. Not yet agreed |
| iPhone companion with the tone matrix | Later |

## Open questions

- What should the Sound starting points be?
- "General" or "Settings" for the third list in Settings?
- Does the rendered headphone match the owner's pair, and what colour is it? It was modelled in black without reference photos.
- Does the B&O app have a noise cancelling switch, and does `01` mean on?
- Which minimum macOS version? The custom look no longer depends on macOS 26.
- What does "fun" mean here?
- Is this for one pair of headphones or for other H9 owners too?
