# Smooth

The chosen direction for the H9 Control panel: SmoothUI components, light Helvetica, and no colour except what the artwork lends. Sample data only. It doesn't talk to the headphones or Apple Music.

## Look at it

Open `preview.html`. It is one file and works offline.

The list at the bottom left switches states and isn't part of the product. "Swipe the ear cup" stands in for the gesture that changes noise cancelling. Hover the black island to open it. Sound, Listening and Settings are along the bottom of the panel. Sound opens on Tone, a pad with two axes; Terrain shows the same sound as five faders. Change the sound and "Save this sound" keeps it under a name, for that pair.

These keys work while the panel is open: Space plays and pauses, the arrows skip and change the volume, H is the main button, S and L open Sound and Listening, and a comma opens Settings. Settings draws the rest, and its General list holds the ordinary options. On the Sound screen, hold C to hear the music as recorded.

You can link to a state: `preview.html#paused`. The states are `playing`, `paused`, `connecting`, `reconnecting`, `off` and `low`. Add `&sound`, `&sound&terrain`, `&listening` or `&settings` for a screen, `&airpods` for the other pair, `&dark` or `&light`, and `&moan` or `&bakerman` for another track.

## Change it

```bash
npm install
npm run dev      # live preview
npm run build    # checks types, then rewrites preview.html
```

| To change | Edit |
| --- | --- |
| Colour, type sizes, shadows, materials | `src/styles.css` |
| Words, tracks, their colours and tempos, sample values | `src/data/sample.ts` |
| What each state does | `src/data/store.tsx` |
| Which key does what | `src/data/keys.ts` |
| The panel | `src/panel/` |
| Album artwork | `src/panel/artwork.tsx` |
| Menu bar and preview controls | `src/preview/` |

The product images come from `../Shared`. Run `npm run build` again when they change.

## Where each component is

| SmoothUI | Used for |
| --- | --- |
| Dynamic island | Connected, reconnecting, low battery, handed over |
| Content skeleton | Connecting |
| Aurora curtain | Behind the panel. Colour from the artwork, at rest when the music is |
| Glow hover card | The four cells of the main plate, and the Settings rows |
| Latch key | The switches on the drawn keyboard |
| Motion switch | Moving between screens, and changing values, status and artwork |
| Pearl press | Hand over to iPhone, Connect, Stop |
| Responsive combobox | Choosing H9 or AirPods Pro. A sheet on a phone |
| Rolling text | Track title |

The combobox needs `@ui-sdk/react`, which is a beta, so its version is pinned.

## Type

Helvetica Neue on a Mac. Elsewhere Inter Tight (SIL Open Font License) is built into the file and sits close to it.
