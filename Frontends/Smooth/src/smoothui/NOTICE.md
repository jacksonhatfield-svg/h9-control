# SmoothUI components

Copied from https://github.com/educlopez/smoothui at commit `dae24ee330d27f40a10ab0be364de278bba5eed1`. MIT licence, in `LICENSE`.

Imports point at this folder. Other changes, most of them marked `H9` in the code:

| File | Change |
| --- | --- |
| `cn.ts` | Knows our shadow names, so they replace the defaults |
| `components/aurora-curtain.tsx` | Ribbons start low so only the beams show; eases between colours and to a stop; `ink` tints pale surfaces; 30 frames a second |
| `components/content-skeleton.tsx` | `shapeClassName` sets the size of the placeholder |
| `components/glow-hover-card.tsx` | One light and one faint edge for the whole plate, none on the lines between cells. No measuring |
| `components/latch-key.tsx` | `capClassName`, `lightClassName` and `lift` |
| `components/pearl-press.tsx` | Neutral pearl instead of the rainbow; the sheen turns by angle, so it fits a wide button |
| `components/responsive-combobox.tsx` | Our surface, radii and one focus ring around the field |
| `components/rolling-text.tsx` | Starts before the first paint |
| `components/motion-switch.tsx` | Main component only, without the scene transitions |
| `components/dynamic-island/` | Surface, status island and glow only. No changes |
