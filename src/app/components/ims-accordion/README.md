# IMS Accordion Implementation Guide

`ims-accordion` groups elements that open and close, so that opening one closes
the others. It extends `CdkAccordion` and works with anything built on
`CdkAccordionItem`. Today that is `ims-expansion-panel`; the accordion does not
import it or know it by name.

## File Map

| File | Purpose |
| --- | --- |
| `ims-accordion.directive.ts` | `ImsAccordionDirective`, on `ims-accordion` and `[imsAccordion]`. |
| `index.ts` | Public API barrel. |
| `src/styles/ims-accordion.scss` | The accordion's own box. Global, loaded from `src/styles.scss`. |
| `src/app/pages/expansion-panel-demo/` | Live examples, routed at `/expansion-panel`. |

## Usage

```html
<ims-accordion #accordion="imsAccordion" [multi]="multi()">
    <ims-expansion-panel>…</ims-expansion-panel>
    <ims-expansion-panel>…</ims-expansion-panel>
</ims-accordion>

<button type="button" ims-button (click)="accordion.closeAll()">סגור הכל</button>
```

The attribute form adds the behavior and nothing else, for a host that has its
own layout, such as an `ims-grid` or a `table` whose rows are panels:

```html
<ims-grid ims-table imsAccordion>…</ims-grid>
```

## API

Selectors `ims-accordion`, `[imsAccordion]`; exported as `imsAccordion`. Both
forms carry the class `.ims-accordion`. All members come from `CdkAccordion`:

| Member | Kind | Purpose |
| --- | --- | --- |
| `multi` | input | Lets several items stay open. Off by default. |
| `openAll()` | method | Opens every item that is not disabled. Does nothing unless `multi`. |
| `closeAll()` | method | Closes every item that is not disabled. |

## Grouping Another Element

- The element joins by extending `CdkAccordionItem` or using it as a host
  directive. Anything else inside the accordion is left alone.
- An item finds its accordion by injecting `CDK_ACCORDION`, so elements between
  the two do not break the grouping. They can break the item's stacking styles,
  if those select direct children, as the panel's do.
- An item that can hold other items should provide `CDK_ACCORDION` as
  `undefined`, as `ims-expansion-panel` does, or items nested in it join the
  outer accordion.
- How the element looks when stacked goes in its own stylesheet, under
  `ims-accordion > your-element`. Do not select `.ims-accordion` for that: the
  class is on the attribute form too, whose children are rows.

## Safe Change Guide

- Keep the accordion free of imports from the components it groups.
- Keep `CDK_ACCORDION` provided with `useExisting`. Providers are not inherited
  from `CdkAccordion`, and without it items never find the accordion.
- Keep `ims-accordion` after `ims-grid` in `src/styles.scss`, the order its
  grid rule was written against.
