# H9 Control

A small macOS menu bar app for reconnecting first-generation Beoplay H9 headphones. It shows when the Bluetooth link comes up, when the Mac detects an audio output and when that output becomes the default.

## Build on your Mac

Use macOS 12 or later with Apple’s Command Line Tools or Xcode. If needed, run `xcode-select --install` once. From the repository root, run the following command or double-click **Build.command** in Finder.

```sh
bash Build.command
```

The script runs the recovery tests, compiles for your Mac, signs the app locally and reveals it in Finder. Each build goes into a new directory under `build/`. Drag **H9 Control.app** into Applications and open it. The locally signed app has no Apple notarisation.

## First connection

1. Pair the H9s in macOS Bluetooth settings if needed. Keep any existing pairing.
2. Allow Bluetooth access when prompted. Click **H9** in the menu bar and check the selected headphones. Use **Choose Headphones** if you renamed them.
3. Disconnect the H9s from any other device. Choose **Recover for 30 Seconds**, then switch on the headphones. Open **Activity** to follow the connection.

| Control | What it does |
| --- | --- |
| Connect | Makes one request to connect. |
| Recover for 30 Seconds | Retries while disconnected, then checks that audio is available. Stop Trying prevents further attempts. A pending request can still finish. |
| Retry on Next Drop | Arms one recovery window for the next observed disconnect. This is off by default. |
| Select Output on Connect | Selects the H9s as the default Mac output after the app connects. Microphone settings stay unchanged. |
| Disconnect for iPhone | Cancels app retries and disconnects the Mac. Select the H9s on the iPhone if needed. |
| Recovery Shortcut | Enables Control + Option + Command + H to start or stop recovery. |

Pause playback before disconnecting, as sound may switch to the Mac speakers. The app cannot power on the headphones, fix a damaged switch, initiate pairing on the headphones or control an iPhone.

## Diagnostics and privacy

Activity samples state about once a second, so brief drops may go unnoticed. It displays ten recent entries. **Copy Session Log** copies up to 120 events in chronological order. The log stays in memory until you quit. The app saves the selected Bluetooth address and shortcut and output preferences locally.

## Headphone probe

With the H9s connected, run `bash Probe.command`. It takes up to 90 seconds and lists the Bluetooth services, battery values and readable settings the headphones expose. It never writes to them. The report is saved to `build/h9-probe.txt`. Run `bash Probe.command watch` to see which values change for three minutes while you use the headphones; that report is saved to `build/h9-watch.txt`. Watching doesn't need the Mac to be the headphones' audio connection. The headphones' name, serial number and Bluetooth address are hidden where recognised, but check the report before sharing it.

## Tests

The recovery state machine is portable C. Run its tests independently from the repository root with a C11 compiler.

```sh
mkdir -p build
cc -std=c11 -Wall -Wextra Source/Test.c -o build/test && ./build/test
```

These tests exercise retry timing, timeouts, output selection and intentional disconnection. Live Bluetooth, audio routing and the menu bar still need verification on a Mac with headphones.
