# `ImsCtrlEnterSubmitDirective`

Submits a form on Ctrl+Enter, or Cmd+Enter on a Mac, from any control inside it. Plain Enter
already opens a select, picks an option or adds a line in a textarea, so from those controls the
only other ways to submit are the mouse and tabbing to the button.

```ts
import {ImsCtrlEnterSubmitDirective} from './shared/ims-ctrl-enter-submit.directive';

@Component({
    imports: [ImsCtrlEnterSubmitDirective, ReactiveFormsModule]
})
export class CustomerPage {}
```

```html
<form [formGroup]="form" (ngSubmit)="save()" imsCtrlEnterSubmit>
    <!-- fields -->
    <button ims-button type="submit" imsTooltip="Ctrl+Enter" aria-keyshortcuts="Control+Enter">Save</button>
</form>
```

It is opt-in per form. Nothing on screen announces the shortcut, so name it on the submit button as
above.

## What it does

1. Lets the focused control hand over its value: a native `input`, `select` or `textarea` is
   blurred and focused again, so values written on `change` or with `updateOn: 'blur'` arrive. The
   ims controls commit their own text.
2. Waits for values still on their way, such as a strict async autocomplete looking up typed text.
   Going back to editing that field drops the submit, and pressing the shortcut again replaces it.
3. Waits for the next render, since the new value may be what enables the button.
4. Clicks the first submit button. One outside the form counts when it has `form="formId"`. A
   form with no submit button is submitted directly.

`ngSubmit` and validation therefore run as for a real click, and a disabled or readonly button
blocks the submit. Focus stays in the field.

## When it does nothing

| Focus is on | Why |
| --- | --- |
| A link | Ctrl+Enter opens it in a new tab. |
| An open select, multiple autocomplete or calendar | Its popup renders outside the form. Close it first. |
| A field open in focus mode | The field is moved into a dialog, outside the form. |
| Anything outside the form, such as the page body | The key never reaches the form. |

A held-down key submits once. A key pressed while composing text (IME) is ignored, and so is one
with Alt, since AltGr is reported as Ctrl+Alt on many Windows layouts.

With focus on another button in the form, such as Cancel, the shortcut still submits.

## Writing a control that works with it

- A control that uses Enter checks `isSubmitShortcut(event)` first and skips its own action. It
  commits any pending text, calls `event.preventDefault()`, and lets the event bubble. The
  prevented default tells the directive not to blur the control.
- A control whose value takes time calls `delaySubmit(event, ready)` with a promise that resolves
  to `true` once the form holds the value, or to `false` to drop the submit.
- A control that needs Ctrl+Enter for itself calls `event.stopPropagation()`.

Both functions are in `ims-submit-shortcut.ts`.
