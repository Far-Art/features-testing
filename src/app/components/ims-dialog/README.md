# IMS Dialog Implementation Guide

## Overview

`ims-dialog` is a standalone Angular CDK dialog facade with a fluent builder API,
severity styling, typed close results, body-constrained dragging, and composable
dialog sections.

It uses:

- `@angular/cdk/dialog` for overlays, focus management, backdrop interaction, and
  lifecycle.
- `@angular/cdk/drag-drop` for dragging the dialog overlay.
- Standalone Angular components and signals for content composition.
- Global SCSS because dialogs render inside the CDK overlay container.

## Basic usage

```ts
import { Component, inject } from '@angular/core';
import { ImsDialogService } from './components/ims-dialog';

@Component({
  selector: 'app-example',
  template: `<button type="button" (click)="remove()">Delete</button>`,
})
export class Example {
  private readonly dialog = inject(ImsDialogService);

  remove(): void {
    this.dialog
      .danger()
      .title('Delete item?')
      .withIcon('delete_forever')
      .asConfirmation('yes_no')
      .open()
      .closed.subscribe((confirmed) => {
        if (confirmed) {
          // Delete the item.
        }
      });
  }
}
```

## Service and builder API

The service exposes one entrypoint per severity:

```ts
dialog.info(content?);
dialog.success(content?);
dialog.warning(content?);
dialog.danger(content?);
```

A fifth entrypoint, `dialog.error(value)`, opens a danger dialog for a value of
unknown shape.

Each method accepts `ImsDialogContentType<C>` and returns an
`ImsDialogBuilder`. Content can be a component type, `IBaseOutput`, an
`IMessage[]`, a string, or an array of strings:

```ts
dialog.info(DetailsComponent);
dialog.info('The operation completed.');
dialog.warning(['The current draft has unsaved changes.', 'Continue anyway?']);
```

### Structured output and messages

`IBaseOutput` renders its result code and description followed by any messages:

```ts
const output: IBaseOutput = {
  resultCode: -12,
  resultDesc: 'The request could not be completed.',
  messages: [
    { level: 1, message: 'The submitted values were preserved.' },
    { level: 3, message: 'The policy is no longer active.' },
    { level: 2, message: 'Review the effective date.' },
  ],
};

dialog.danger(output).title('Request result').open();
```

Result styling is derived from `resultCode`: `0` is informational and values
below `0` are dangerous. That styling stays inside the result section. The
dialog chrome, title, and icon always follow the severity method that opened
it, so a negative result opened through `warning()` keeps the warning theme;
call `danger()` when the result should read as an error.
The code itself is always laid out left to right, so a negative code reads
`-12` inside an RTL dialog as well.
Message rows are copied and sorted by `level` in descending order before
rendering; the caller's array is not mutated.

| Message level | Style |
| --- | --- |
| `3` or above | Danger |
| `2` | Warning |
| `1` or below | Info |

Messages can also be supplied without an `IBaseOutput`:

```ts
const messages: IMessage[] = [
  { level: 2, message: 'One field needs review.' },
  { level: 1, message: 'No data was changed.' },
];

dialog.warning(messages).title('Validation messages').open();
```

### `error(value)`

Opens a danger dialog for a caught value. The parameter is `unknown`, so a
`catch` binding or any `any`-typed error can be passed without a cast and
without an explicit `any` in the signature.

```ts
try {
  await save();
} catch (failure) {
  dialog.error(failure).open(); // Titled "תקלה", with the release_alert icon.
}
```

The value is reduced to content before the dialog opens:

| Value | Rendered content |
| --- | --- |
| A non-empty `string`, `string[]`, `IMessage[]`, or `IBaseOutput` | Used unchanged |
| An object with a numeric `status` and an `error` payload, such as `HttpErrorResponse` | The `error` payload, when it is itself renderable content |
| An `Error` | `message`, falling back to `name` |
| Any other object with a string `message` | That message |
| A `number` or `boolean` | Its text form |
| Anything else, including `null`, `undefined`, and empty content | `אירעה שגיאה בלתי צפויה.` |

Because an `IBaseOutput` payload keeps its own styling rules, a negative
`resultCode` unwrapped from an HTTP failure renders as a danger result with its
sorted message rows.

Unlike `danger()`, which starts with `שגיאה` and the `error` icon, `error()`
starts with the title `תקלה` and the `release_alert` icon. A later `title()`
call replaces the title, and `title('')` opens the dialog without a title row.

An error dialog renders text rather than a component and always closes without
a result, so `error()` returns the reduced `ImsDialogErrorBuilder` surface:

```ts
dialog
  .error(value)
  .title(text)
  .titleAlign(align)
  .withIcon(name?)
  .withDetails(...lines)
  .inside(className)
  .config(config)
  .open();
```

`data()`, `asConfirmation()`, and `asReadonly()` are not offered, and `open()`
takes no result type; it returns `ImsDialogRef<undefined>`.

### `data(value)`

Supplies data to the opened component through both `IMS_DIALOG_DATA` and CDK
`DIALOG_DATA`.

```ts
dialog.info(DetailsComponent).data({ policyId: 42 }).open();
```

### `config(config)`

Accepts an `ImsDialogConfig`: an Angular CDK `DialogConfig` extended with IMS
options. Caller configuration is preserved, including sizing, direction, close
behavior, focus settings, panel classes, providers, and data.

IMS classes are appended to `panelClass`; they do not replace caller classes.

`height`, `minHeight`, and `maxHeight` size the complete dialog surface, not
only the overlay pane around it, in any unit, percentages included. The content
row absorbs the difference: it
stretches when the content is shorter, keeping the actions at the bottom, and
scrolls when the content is taller.

`closeButtonLabel` replaces the text of the generated Close action, which
defaults to `סגור`. An empty or whitespace-only label keeps the default. The
label also applies while readonly replaces the confirmation buttons, but not to
the header X control or to component-provided `ims-dialog-actions`.

```ts
dialog
  .info(DetailsComponent)
  .config({
    width: '36rem',
    disableClose: true,
    ariaLabel: 'Policy details',
    closeButtonLabel: 'Done',
  })
  .open();
```

### `title(text)`

Replaces the default text of the generated `ims-dialog-title`, which renders
when the supplied component does not provide its own title section.

Every entrypoint opens with a default title, so a dialog opened without this
call still has a title row:

| Entrypoint  | Default title |
| ----------- | ------------- |
| `info()`    | `מידע`        |
| `success()` | `הצלחה`       |
| `warning()` | `אזהרה`       |
| `danger()`  | `שגיאה`       |
| `error()`   | `תקלה`        |

`title('')` removes the default. Without a title, and without `withIcon()`, the
shell renders only its small drag strip above the content.

### `titleAlign(align)`

Aligns the generated title. `'start'` is the default; `'center'` centers the
title text on the full dialog width. The icon stays at the inline start in both
cases.

```ts
dialog.danger().title('Delete item?').titleAlign('center').asConfirmation('yes_no').open();
```

The X close control overlays the inline end of the title row rather than taking
a column of its own, and the title keeps the X's width clear at its end. A
centered title is centered on the dialog, not on the space left beside the X
or after the icon. When it is too long to center without reaching the icon or
the X, it moves off center as far as it needs to, then truncates before
either.

The value only applies to the generated title. A component-provided
`ims-dialog-title` takes its own `align` input:

```html
<ims-dialog-title align="center" icon="manage_accounts">Edit profile</ims-dialog-title>
```

### `withIcon(materialSymbolName?)`

Adds an icon to the generated title. Without a name, the icon is derived from
the entrypoint:

| Entrypoint  | Icon            | Applied without `withIcon()` |
| ----------- | --------------- | ---------------------------- |
| `info()`    | `info`          | No                           |
| `success()` | `check_circle`  | Yes                          |
| `warning()` | `warning`       | Yes                          |
| `danger()`  | `error`         | Yes                          |
| `error()`   | `release_alert` | Yes                          |

Success, warning, danger, and error dialogs therefore show their icon
automatically. Informational dialogs stay unadorned unless `withIcon()` asks
for an icon.

The automatic icon only joins an existing generated title; it never creates a
title row on its own. A dialog opened with `title('')` keeps the plain drag
strip, and a component-provided `ims-dialog-title` supplies its own icon.
Calling `withIcon()` explicitly still renders the title row even when the title
is empty.

The dialog and its demo use the Material Symbols Sharp ligature font.

### `withDetails(...lines)`

Adds supporting text beneath the structured content, such as the URL a failed
request was sent to, without writing a component for it. Each line renders as
its own muted paragraph after the result, messages, or text, separated from
them by a divider.

```ts
this.http.get<Policy>(url).subscribe({
  error: (failure: HttpErrorResponse) => {
    dialog
      .error(failure)
      .withDetails(...(failure.url ? [`Request URL: ${failure.url}`] : []))
      .open();
  },
});
```

`error()` still unwraps the `IBaseOutput` payload, so the result code and
messages render as usual with the URL beneath them.

Each call appends to the lines of earlier calls. Lines are trimmed and empty
lines are dropped; spread a conditional array, as above, to add a line only
when its value exists.

Details accompany `IBaseOutput`, `IMessage[]`, and text content, and a severity
method called without content renders them alone. A component renders its own
body, so details are ignored for component content.

Each line takes its reading direction from its own text, so a path such as
`/api/policies/42` keeps its order inside an RTL dialog while the lines stay
aligned with the dialog.

### `inside(className)`

Opens the dialog relative to the first element inside `body` with the supplied
class name. Pass a single class name without the leading period.

```ts
dialog.info(EditorComponent).title('Workspace editor').inside('policy-workspace').open();
```

An inside-boundary dialog:

- Opens at the center of the matching element instead of the viewport.
- Uses that element as its drag boundary.
- Is capped to the boundary dimensions with a 1rem inset. A `maxWidth` or
  `maxHeight` from `config()` is capped by the boundary rather than replaced by
  it, so a smaller caller maximum still holds.
- Opens without a backdrop.
- Repositions with the boundary when the page scrolls.
- Re-centers on the boundary when its own size changes, such as when content
  loads after it opens, until it has been dragged.

The inside placement and no-backdrop behavior take precedence over
`config.positionStrategy` and `config.hasBackdrop`. If the class name is
invalid, no matching HTML element exists, or the boundary has no visible area,
an error is logged to the console and the dialog falls back to the normal
viewport-centered `.cdk-overlay-container` boundary.

### `asConfirmation(labels)`

Changes the dialog to confirmation mode and returns a boolean result.

```ts
asConfirmation('yes_no');
asConfirmation('approve_cancel');
asConfirmation({ yes: 'Deploy now', no: 'Review first' });
```

If the supplied component has no `ims-dialog-actions`, the shell generates the
two confirmation buttons: the negative action uses the `secondary` button
variation and the affirmative action uses `primary`. Both use the dialog
severity.

Confirmation can be combined with `asReadonly()`. It remains a boolean result
contract even while readonly temporarily replaces its generated actions.

The `closed` observable always emits a boolean:

- Affirmative action: `true`
- Negative action: `false`
- Escape, backdrop click, or `close()` without a value: `false`, or the
  content component's [`onDismiss()`](#dismiss-result) result converted to a
  boolean
- A custom confirmation action is converted with normal boolean coercion.

### `asReadonly()`

Generates a Close action when the supplied component has no
`ims-dialog-actions`.

Read-only mode is provided only to `ims-dialog-content`; the title, toolbar,
close control, and action controls remain interactive. Content controls that
consume `ReadonlyDirective` respond to the state.

`ImsDialogContent` exposes the generic readonly-state provider from its own
host. Projected custom controls can therefore inject the content state without
the dialog installing a second `ReadonlyDirective`. Native controls do not
consume an ancestor provider automatically, so apply an inheriting directive
to them explicitly:

```html
<ims-dialog-title>Customer review</ims-dialog-title>

<ims-dialog-toolbar>
  <button type="button">Refresh</button>
</ims-dialog-toolbar>

<ims-dialog-content>
  <input [ims-readonly]="null" value="Awaiting approval" />
  <ims-select><!-- Consumes ReadonlyDirective itself. --></ims-select>
</ims-dialog-content>

<ims-dialog-actions>
  <button type="button">Close</button>
</ims-dialog-actions>
```

In this example, the input and select follow `asReadonly`; the toolbar and
action buttons do not.

`ims-dialog-content` also accepts the readonly inputs directly. A local `true`
can make content readonly in any dialog. A local `false` cannot unlock a
readonly dialog unless the parent override is enabled:

```html
<ims-dialog-content [ims-readonly]="contentReadonly()">
  <!-- Content follows both the dialog state and this local state. -->
</ims-dialog-content>

<ims-dialog-content
  [ims-readonly]="false"
  [ims-readonly-override-parent]="true"
>
  <!-- This content may remain editable inside a readonly dialog. -->
</ims-dialog-content>
```

`asReadonly({ locked: true })` locks the content instead. Nothing in it can
become editable: `ims-readonly-override-parent` has no effect, and
`ImsDialogRef.setReadonly(false)` leaves it readonly until
`ImsDialogRef.setLocked(false)` lifts the lock. While locked,
`ims-dialog-content` carries the `ims-readonly-locked` class and the
`ims-readonly-lock-provider` attribute. A dialog doesn't inherit the page's
readonly state, so a dialog opened from a locked page is locked only when the
caller asks for it:

```ts
dialog.info(ReviewComponent).asReadonly({ locked: processCanceled() }).open();
```

The rendered dialog component can inject the live dialog state. It reflects
changes made through `ImsDialogRef.setReadonly()`:

```ts
import { IMS_DIALOG_READONLY } from './components/ims-dialog';

readonly dialogReadonly = inject(IMS_DIALOG_READONLY);
```

While the signal is `true`, the read-only host class and generated Close action
are active and the dialog content receives the readonly provider. While it is
`false`, both are removed. Component-provided actions continue to take
precedence.

When combined with confirmation, readonly has presentation priority. A `true`
readonly signal hides the generated confirmation buttons and shows Close. A
`false` signal restores the confirmation buttons without reopening the dialog:

```ts
const ref = dialog
  .warning('Review the operation before continuing.')
  .asConfirmation({ yes: 'Approve', no: 'Reject' })
  .open();

ref.setReadonly();
ref.setReadonly(false);
```

### `open<Result>()`

Opens the dialog and returns an `ImsDialogRef`.

```ts
const ref = dialog.success(EditorComponent).open<SaveResult>();

ref.closed.subscribe((result) => {
  // SaveResult | undefined
});
```

Confirmation builders infer `ImsDialogRef<boolean>` automatically.

## Supporting components

The package exports four standalone projection components:

```html
<ims-dialog-title>Title</ims-dialog-title>
<ims-dialog-toolbar>Toolbar controls</ims-dialog-toolbar>
<ims-dialog-content>Main content</ims-dialog-content>
<ims-dialog-actions>Footer actions</ims-dialog-actions>
```

`ims-dialog-title` takes an optional `icon` and an `align` of `'start'` (the
default) or `'center'`; see [`titleAlign(align)`](#titlealignalign).

Import the components used by the supplied standalone component.

```ts
@Component({
  standalone: true,
  imports: [ImsDialogTitle, ImsDialogToolbar, ImsDialogContent, ImsDialogActions],
  template: `
    <ims-dialog-title icon="manage_accounts">Edit profile</ims-dialog-title>

    <ims-dialog-toolbar>
      <button type="button">Help</button>
    </ims-dialog-toolbar>

    <ims-dialog-content>
      <!-- Dialog body -->
    </ims-dialog-content>

    <ims-dialog-actions>
      <button type="button" (click)="cancel()">Cancel</button>
      <button type="button" (click)="save()">Save</button>
    </ims-dialog-actions>
  `,
})
export class ProfileDialog {
  private readonly dialogRef = inject(ImsDialogRef);

  save(): void {
    this.dialogRef.close({ status: 'saved' });
  }

  cancel(): void {
    this.dialogRef.close();
  }
}
```

## Composition rules

The shell registers supporting components rendered by the supplied component
and composes the final layout without recreating that component.

1. If no `ims-dialog-content` is supplied, a neutral shell container receives
   the content styling and wraps the entire supplied component.
2. If `ims-dialog-content` is supplied, the neutral shell wrapper is flattened
   with `display: contents`; the caller's content component is the only
   `ims-dialog-content` in the rendered structure.
3. A custom title suppresses the builder-generated title, icon, and title
   alignment.
4. A custom actions section suppresses the generated actions section. Without
   one, the shell always generates `ims-dialog-actions`; confirmation and
   read-only modes populate it with their default controls.
5. Toolbars are caller-projected only and occupy a full-width row beneath the
   title. The shell keeps its X close control at the inline end of the title
   row, overlaying the title area; the title reserves the X's width with
   padding.
6. Multiple custom sections of the same type are allowed, although normal
   usage should provide at most one title, content section, and action section.

`ims-dialog-content` owns `overflow-y: auto` directly, so its projected content
scrolls without an additional wrapper element. Its top gutter is a scrolling
spacer rather than container padding, allowing sticky descendants to reach the
content viewport's top edge after the gutter scrolls away. Override
`--ims-dialog-content-padding` to adjust the shared gutter size.

The readonly provider is attached directly to the `ims-dialog-content` host,
not to an internal `ng-container` or wrapper. This keeps projected descendants
in the correct Angular injection hierarchy and avoids duplicate content
components.

For hybrid dialogs, a component can provide only the sections it owns:

```html
<ims-dialog-content> Custom body with builder-generated title and actions. </ims-dialog-content>
```

## Data merging and injection

Data can be supplied through CDK configuration and the builder:

```ts
dialog
  .info(ContentComponent)
  .config({
    data: {
      source: 'config',
      shared: 'config value',
    },
  })
  .data({
    entityId: 42,
    shared: 'builder wins',
  })
  .open();
```

The result is a shallow merge:

```ts
{
  source: 'config',
  entityId: 42,
  shared: 'builder wins'
}
```

When both paths contain data, both values must be non-array objects. A
`TypeError` is thrown for non-mergeable values. When only one path supplies
data, that value is used unchanged.

The merged object is available through:

```ts
const imsData = inject(IMS_DIALOG_DATA);
const cdkData = inject(DIALOG_DATA);
```

Both tokens resolve to the same value.

## `ImsDialogRef`

Caller components should inject the IMS reference rather than the underlying
CDK reference:

```ts
private readonly dialogRef =
  inject(ImsDialogRef) as ImsDialogRef<MyResult | undefined>;
```

The reference exposes:

```ts
dialogRef.close(result?);
dialogRef.setReadonly(state?);
dialogRef.setLocked(state?);
dialogRef.closed;
dialogRef.panelElement;
```

`setReadonly()` enables readonly mode immediately; pass `false` to restore the
editable state. It can be used on any open dialog, including one that was not
configured with `asReadonly()`. The content and generated actions update in
place, while the title, toolbar, and close control remain interactive.

`setLocked()` locks the content the way `asReadonly({ locked: true })` does;
pass `false` to unlock it. A locked dialog is readonly whatever `setReadonly()`
last set, and unlocking returns it to that state.

`panelElement` is the `.cdk-overlay-pane` HTML element containing the dialog
shell. It can be used for scoped measurements, observation, or imperative
access when configuration and component bindings are insufficient.

For normal dialogs, the builder returns `ImsDialogRef<Result | undefined>`.
For confirmation dialogs, it returns `ImsDialogRef<boolean>`.

## `ImsAbstractDialog`

Dialog content components can extend `ImsAbstractDialog<Data, Result>` to gain
typed access to `dialogData`, `dialogRef`, a forwarding
`closeDialog(result?)`
method, and an [`onDismiss()`](#dismiss-result) hook that returns `undefined`
until it is overridden:

```ts
@Component({
  standalone: true,
  template: `
    <p>{{ dialogData.name }}</p>
    <button type="button" (click)="closeDialog({ saved: true })">Save</button>
  `,
})
export class EditorDialog extends ImsAbstractDialog<
  { name: string },
  { saved: boolean } | undefined
> {}
```

The abstract directive is intended only for inheritance and has no selector or
rendered host element. Components can still inject `IMS_DIALOG_DATA` and
`ImsDialogRef` directly when inheritance is not appropriate.

## Dismiss result

A dialog is dismissed when it closes without a value: through the X control in
the title row, the generated Close action, Escape, a backdrop click,
`ImsDialogRef.close()` or `closeDialog()` without a result, and the closes CDK
makes itself, such as on navigation. A dismissal emits `undefined` unless the
content component declares an `onDismiss()` method, in which case the dialog
calls it and closes with what it returns:

```ts
export class NoteDialog extends ImsAbstractDialog<NoteData, NoteResult> {
  readonly note = signal('');

  override onDismiss(): NoteResult {
    return { status: 'draft', note: this.note() };
  }
}
```

The dialog looks the method up on whatever component it renders, so extending
`ImsAbstractDialog` is optional. A component that does not can implement
`ImsDialogOnDismiss<Result>` to have the method checked:

```ts
export class NoteDialog implements ImsDialogOnDismiss<NoteResult> {
  onDismiss(): NoteResult {
    return { status: 'draft', note: this.note() };
  }
}
```

- `onDismiss()` runs before the dialog closes, while the content is still
  rendered, so it can read form state.
- A close with any value other than `undefined`, including `null` and `false`,
  skips the hook. Pass one from an action that should not count as a dismissal.
- Returning `undefined` closes the dialog without a result, as before.
- In confirmation mode the returned value is converted to a boolean, like any
  other close result.
- A close the hook makes itself without a value closes with `undefined` rather
  than calling the hook again.
- Dialogs without a content component, such as text, message, and error
  dialogs, have no hook and dismiss with `undefined`.

## Dragging and boundaries

Viewport dialogs use the fixed CDK overlay container as their drag boundary:

```html
cdkDragRootElement=".cdk-overlay-pane" cdkDragBoundary=".cdk-overlay-container"
```

This moves the complete overlay pane and prevents document scrolling from
shrinking the available viewport boundary. Inside-boundary dialogs instead
pass their resolved HTML element directly to `cdkDragBoundary`.

- `ims-dialog-title` is the primary drag handle.
- When no title exists, the shell renders a small fallback grab region.
- Toolbar and content controls remain independently interactive.

Projected sections register in a microtask after the shell's first render, so
the shell renders its generated chrome first and drops it on the next check.
Both checks complete within the same task, before the browser paints, which is
what keeps generated sections from ever being visible.

## Styling

Global styles live in:

```text
src/styles/ims-dialog.scss
```

They are registered from `src/styles.scss`.

The stylesheet provides:

- Info, success, warning, and danger accent tokens.
- Responsive width and viewport-height constraints.
- Logical properties for LTR and RTL layouts.
- Title, toolbar, content, and action grid areas. The X close control shares
  the title area; `--ims-dialog-close-reserve` on `.ims-dialog__surface` is the
  space the title keeps clear for it.
- Focus-visible states and reduced-motion behavior.
- Overlay elevation and entry animation.

Caller components can style their projected content normally through their own
component stylesheet.

## Default CDK configuration

Unless overridden through `config()`:

```ts
{
  width: 'fit-content',
  minWidth: 'min(30rem, <maxWidth>)',
  maxWidth: 'calc(100vw - 2rem)', // min(42rem, calc(100vw - 2rem)) for text content
  maxHeight: 'calc(100vh - 2rem)',
  scrollStrategy: overlay.scrollStrategies.noop(),
  hasBackdrop: true,
  direction: directionality.value,
  role: confirmation ? 'alertdialog' : 'dialog'
}
```

A dialog opened without a `width` takes the width of its content. It opens no
narrower than 30rem, and content that needs more room, such as a grid, widens
it up to the viewport less a 1rem gutter on each side. Wide content therefore
widens the dialog instead of scrolling sideways inside it.

Text measures as a single line, so a dialog whose content is text — a string, a
string array, `IMessage[]`, `IBaseOutput`, or no content at all — stops at 42rem
and wraps there. Long unbroken tokens, such as URLs, wrap as well.

Running text inside a component measures the same way: a long paragraph widens
its dialog toward the viewport. Limit the paragraph in the component, for
example with `max-inline-size`, or pass `maxWidth` through `config()`.

A `width` from `config()` fixes the width and drops the 30rem minimum. A
`maxWidth` replaces the maximum, including the 42rem text limit, and a
`minWidth` replaces the minimum. The default minimum never exceeds the maximum,
so a smaller `maxWidth` or `inside()` boundary still holds.

An `inside()` boundary replaces the viewport maximums with the boundary's
dimensions. A `maxWidth` or `maxHeight` from `config()` is combined with them
through `min()` rather than discarded, so `width: '100%'` with
`maxWidth: '20rem'` opens 20rem wide inside a wider boundary and no wider than
the boundary inside a narrower one.

The no-op scroll strategy is intentional: CDK's default blocking strategy
fixes the document root and can visibly shift page geometry, particularly in
RTL layouts. IMS dialogs therefore leave the body unchanged by default.
Callers that require background scroll locking can explicitly provide a CDK
scroll strategy through `config()`.

The builder title, including a default title, is used as `ariaLabel` when the
caller provides neither `ariaLabel` nor `ariaLabelledBy`. A supplied
`ariaLabelledBy` suppresses the title-derived label, because CDK ignores
`ariaLabelledBy` whenever `ariaLabel` is set.

A component-provided `ims-dialog-title` does not change the label, so a
custom-title-only dialog is named by its default title. Such callers should
provide the appropriate `ariaLabel` or `ariaLabelledBy` through `config()`.

## File map

- `ims-dialog.service.ts`: CDK integration, data merging, providers, severity
  entrypoints, and error-value normalization.
- `ims-dialog-builder.ts`: fluent builder, the reduced error builder surface,
  and result typing.
- `ims-abstract-dialog.ts`: injectable base directive for dialog components,
  with the default `onDismiss()`.
- `ims-dialog-ref.ts`: dedicated close reference and confirmation mapping.
  Dismissals are routed to `onDismiss()` in `ims-dialog.service.ts`.
- `ims-dialog-shell.ts` / `ims-dialog-shell.html`: private internal shell.
- `ims-dialog-section.ts`: the four supporting components.
- `ims-dialog-section-registry.ts`: custom-section registration.
- `ims-dialog.types.ts`: public types, tokens, and label resolution.
- `index.ts`: public exports.
- `src/styles/ims-dialog.scss`: global dialog styles.
- `src/app/pages/dialog-demo`: interactive demo available at `/dialog`.

## Validation

The implementation is validated with:

```bash
npm run build:no-source
```

No dialog test files are currently included. Add them only when explicitly
requested, in accordance with the repository testing rules.
