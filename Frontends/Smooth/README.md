# Smooth

The expressive direction for the H9 Control panel: SmoothUI components, light Helvetica, and no colour except what the artwork lends. Sample data only. It doesn't talk to the headphones or Apple Music.

## Look at it

Open `preview.html`. It is one file and works offline.

The list at the bottom left switches states and isn't part of the product. "Swipe the ear cup" stands in for the gesture that changes noise cancelling. Hover the black island to open it. The sliders icon opens Settings.

You can link to a state: `preview.html#paused`. The states are `playing`, `paused`, `connecting`, `reconnecting`, `off` and `low`. Add `&settings`, `&dark` or `&light`, and `&moan` or `&bakerman` for another track.

## Change it

```bash
npm install
npm run dev      # live preview
npm run build    # checks types, then rewrites preview.html
```

| To change | Edit |
| --- | --- |
| Colour, type sizes, shadows, materials | `src/styles.css` |
| Words, tracks, sample values | `src/data/sample.ts` |
| What each state does | `src/data/store.tsx` |
| The panel | `src/panel/` |
| Album artwork | `src/panel/artwork.tsx` |
| Menu bar and preview controls | `src/preview/` |

The product images come from `../Shared`. Run `npm run build` again when they change.

## Where each component is

| SmoothUI | Used for |
| --- | --- |
| Dynamic island | Connected, reconnecting, low battery, handed over |
| Content skeleton | Connecting |
| Glow hover card | The four cells of the main plate, and the Settings rows |
| Latch key | Reconnect after a drop, Use H9 for sound on connect |
| Morph toggle | Low battery warning, Recovery shortcut |
| Motion switch | Panel to Settings, and changing values, status and artwork |
| Pearl press | Hand over to iPhone, Connect, Stop |
| Responsive combobox | Choosing the headphones. A sheet on a phone |
| Rolling text | Track title |

The combobox needs `@ui-sdk/react`, which is a beta, so its version is pinned.

## Type

Helvetica Neue on a Mac. Elsewhere Inter Tight (SIL Open Font License) is built into the file and sits close to it.
