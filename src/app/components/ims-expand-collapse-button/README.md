# IMS Expand/Collapse Button

`imsExpandCollapseButton` is a square button that shows and hides something:
a plus that folds into a minus as it opens. It stands alone: it is not an
`ims-button`, and takes neither `ImsButtonBase` nor `ims-buttons.scss`.

It has the same selector, class and file names as the application's older
`imsExpandCollapseButton`, so it replaces that one; the two cannot be used side
by side.

## File Map

| File | Purpose |
| --- | --- |
| `ims-expand-collapse-button.directive.ts` | `ImsExpandCollapseButtonDirective` on `button[imsExpandCollapseButton]`, `ImsExpandCollapseButtonVariation` and `ImsExpandCollapseButtonSeverity`. |
| `index.ts` | Public API barrel. |
| `src/styles/ims-expand-collapse-button.scss` | All presentation. Global, loaded from `src/styles.scss`. |
| `src/app/pages/buttons-demo/` | Live examples, routed at `/buttons`. |

## Usage

```html
<button imsExpandCollapseButton [(expanded)]="open" aria-controls="policy-details"></button>
<section id="policy-details" [hidden]="!open()">…</section>
```

```html
<button imsExpandCollapseButton variation="dark" ims-button-severity="danger" [(expanded)]="open"></button>
```

The button names itself and reports `aria-expanded`. It does not know what it
controls; add `aria-controls` at the call site.

## Variations

| `variation` | Colours |
| --- | --- |
| `light` (default) | White plate, dark blue glyph |
| `dark` | The inverse: solid dark blue, white glyph |

`ims-button-severity` recolours both: the glyph of a light button, the fill of a
dark one, and the focus halo.

## Public API

| Member | Kind | Purpose |
| --- | --- | --- |
| `expanded` | `model<boolean>` | Whether the controlled content is showing. Two-way bindable. Defaults to `false`. |
| `variation` | `input<'light' \| 'dark'>` | Defaults to `'light'`. |
| `expandAriaLabel` | `input<string>` | Accessible name while collapsed. Defaults to `'הרחב'`. |
| `collapseAriaLabel` | `input<string>` | Accessible name while expanded. Defaults to `'כווץ'`. |
| `disabled` | `input<boolean>` | The native disabled state. `booleanAttribute`. |
| `ims-button-severity` | `input` | `info` (default), `success`, `warning`, `danger`. A tooltip on the button takes it too. |
| `toggle()` | method | Flips `expanded`, unless disabled. |

## Behavior

- **Name.** Written as `aria-label` from `expandAriaLabel` /
  `collapseAriaLabel`, and never over an `aria-label` the call site wrote,
  static or bound.
- **Type.** Always `type="button"`, so it never submits a form.
- **Hiding.** The standard `hidden` attribute hides it:
  `[hidden]="!hasDetails"`. The button declares a `display` of its own, which
  outranks the user agent's `[hidden]` rule, so its stylesheet restates
  `display: none`. `disabled` greys it out instead.
- **Readonly.** It ignores an `ims-readonly` scope. Readonly protects data, and
  showing or hiding a section changes none; it is how a readonly view gets read.
  `disabled` still disables it.
- **No hover or press look.** The glyph turning is the only response to the
  pointer. Keyboard focus keeps its halo.
- **Glyph.** Drawn on `::after` as two bars in the button's text colour. Opening
  shrinks the upright bar into the crossbar while the glyph makes a half turn.
  No motion under `prefers-reduced-motion`.
- **Device pixels.** Under display scaling or browser zoom a CSS pixel is not a
  device pixel, and the browser rounds each background layer to device pixels
  separately. So both bars are colour stops around the 50% of two layers that
  fill the same box, so they round together. With CSS `round()` available, the
  glyph's inset and the bars' thickness are also whole device pixels, so the
  plus is centred, sharp and the same on every row of a list. CSS has no unit
  for a device pixel, so this holds at the scales the stylesheet lists: 100,
  125, 150, 175, 200, 225, 250 and 300%, the browser's 90, 110 and 120% steps,
  and 90, 110 and 125% zoom on a 150% display. The exceptions are 90 and 110%,
  where some rows can still come out a device pixel off, as they can at a scale
  not listed. The bars are 2px at 100, 150 and 200%, and the nearest thickness
  that centres sharply elsewhere. At 150%, 2px is 3 device pixels, which centres
  only in a button an odd number of them across, so there the size steps down to
  one: 20px becomes 19.33px, 29 device pixels.

## Styling

| Variable | Default | Purpose |
| --- | --- | --- |
| `--ims-expand-collapse-button-size` | `20px` | Width and height, rounded to whole device pixels, an odd number of them at 150%; set it to `var(--field-height)` (26px) for a button as tall as a field. The glyph is about 52% of it. Read with a fallback, so it can be set on the button or any ancestor. |
| `--ims-expand-collapse-button-radius` | `4px` | Corner radius. |
| `--ims-expand-collapse-button-shadow` | `0 1px 2px`, `primary-950` at 20% | The slight shadow under the button. `none` removes it, on the button or any ancestor. |

The button carries `.ims-expand-collapse-button`, plus `--dark`, `--success`,
`--warning`, `--danger` and `--expanded` for its states. The colours come from the
application's `--ims-color-*` tokens.

## Linting

`eslint.config.js` lists `imsExpandCollapseButton` in the `elements-content`
rule's `allowList`. The rule only sees an `aria-label` written in the template,
and this button writes its own, so without the entry every bare
`<button imsExpandCollapseButton>` would be reported as empty.

## Angular 18.2

Uses nothing newer than Angular 17.2 (`input()`, `model()`, `effect()`), and its
effect writes no signals. To port it, take this folder, its stylesheet and
`ims-tooltip/ims-tooltip.types.ts`, which is only a token and its types.

## Safe Change Guide

- Keep the `[hidden]` rule, or a hidden button still shows.
- Keep both bars as layers of the full glyph box. A layer the size of its bar
  rounds on its own again, and the plus turns lopsided on some rows.
- Check changes at 125% and 150% real scaling (Chrome's
  `--force-device-scale-factor`). DevTools device emulation rounds differently
  and does not show the problem as users see it.
- Do not make it follow `ims-readonly`, or every expandable section in a readonly
  view stops opening.
