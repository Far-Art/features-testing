# imsGlow

Lights the bottom right corner of any element with a soft glow and a fan of
overlapping rays. `ims-panel` has the same glow built in, as its `glow` input.

```html
<section class="offer" imsGlow>…</section>
<div class="card" imsGlow imsGlowSeverity="success">…</div>
<div class="card" [imsGlow]="suggested()">…</div>
```

Live examples: `src/app/pages/glow-demo/`, routed at `/glow`.

## Files

| File | Purpose |
| --- | --- |
| `src/app/shared/ims-glow.directive.ts` | The directive and `ImsGlowSeverity`. It binds the classes and appends the glow's elements. |
| `src/styles/ims-glow.scss` | All presentation. Global, loaded from `src/styles.scss`. |
| `src/styles/tokens/semantic-color-tokens.scss` | The `--ims-color-glow-*` colours. |

## Inputs

| Input | Type | Purpose |
| --- | --- | --- |
| `imsGlow` | `boolean` | Whether the glow is on. The bare attribute turns it on. |
| `imsGlowSeverity` | `'neutral' \| 'info' \| 'success' \| 'warning' \| 'danger'` | The glow's colours. It never colours the host. Defaults to `'neutral'`. |

The colours are a neighbouring hue at the source fading into the status hue. The wash runs
between them outward from the corner, and each ray from its tip to the corner:

| Severity | Start | End |
| --- | --- | --- |
| `neutral`, `info` | `--ims-color-glow-start` (purple) | `--ims-color-glow-end` (house blue) |
| `success` | `--ims-color-glow-success-start` (teal) | `--ims-color-glow-success-end` (green) |
| `warning` | `--ims-color-glow-warning-start` (orange) | `--ims-color-glow-warning-end` (amber) |
| `danger` | `--ims-color-glow-danger-start` (rose) | `--ims-color-glow-danger-end` (red) |

## What the host needs

- **Room for a child.** The glow is an `aria-hidden` element appended to the host while
  it is on. `input`, `textarea`, `select` and `img` cannot have one: put the glow on a
  wrapper. A host whose content is set with `[innerHTML]` or `[textContent]` wipes it.
- **No styling by position.** The glow is the host's last child, so a `:last-child` rule
  for the host's own content stops matching while the glow is on.
- **A box of its own**, block or inline-block. Not a table row, a `tbody`, or an
  element with `display: contents`.
- **No scrolling of its own.** On a scroll container the glow scrolls away with the
  content. Put it on the wrapper.

The glow sets `position: relative`, `isolation: isolate` and `overflow: clip` on the
host, all in `:where()`, so any rule of the host's own wins. The clip is what keeps the
glow inside the host's edges and rounded corners; a child that hangs outside the host
is cut by it as well.

## Variables

Set them on the host itself. The glow declares its defaults there, so a value on an
ancestor does not reach it, and a glow inside another one does not inherit its settings.

| Variable | Default | Purpose |
| --- | --- | --- |
| `--ims-glow-size` | `35rem` | How far the wash reaches from the corner. The rays scale with it. |
| `--ims-glow-rays-size` | `50%` | How far the rays reach, as a share of the size. |
| `--ims-glow-opacity` | `0.5` | Strength of the wash. |
| `--ims-glow-rays-opacity` | `0.38` | Strength of the rays. |
| `--ims-glow-start`, `--ims-glow-end` | from the severity | The two ends of the colour. |

The two strengths add up in the corner. At the very corner of a neutral glow on a
panel's fill, the defaults leave body text at 6.3:1 but muted text at 3.9:1, under WCAG
AA's 4.5:1. Where muted text can reach the corner, set the rays to `0.28` or less, and
check the text again after raising either strength or on a darker background.

The glow is at most one and a half times the host's height, so a short host gets a
smaller one.

## How it is drawn

The directive appends one element, `.ims-glow__layer`, a square on the corner. Its
`::before` is the wash, and `.ims-glow__rays` inside it holds seven `.ims-glow__ray`
elements.

Each ray is an oval that stands on the corner, turned 22.5° from the last, so the rays
overlap on both sides and all seven meet in the corner. The first and last point past the
host's edges, so the fan has no visible end. They blend with each other in
`hard-light`, which keeps the overlaps saturated; plain transparency only stacks the
colours, and `multiply` greys them. The rays blend at full strength inside their own
group, and the finished fan is then faded by `--ims-glow-rays-opacity`, so the mixing
looks the same at any strength.

The number of rays is in two places: `RAY_COUNT` in the directive makes them, and the
loop in the stylesheet turns them. Change both.

The corner is physical, so it is the same one in RTL and LTR.

## Accessibility

Decoration only. It is not announced and takes no pointer events. Whatever it should
tell the user has to be in the content too.
