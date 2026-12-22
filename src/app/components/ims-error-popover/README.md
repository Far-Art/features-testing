# IMS Error Popover

`ims-error-popover` displays Angular validation errors in a connected CDK
overlay. A bare directive reads the `NgControl` on the same host:

```html
<input class="ims-input" ims-error-popover [formControl]="name">
```

The directive input can instead receive an explicit control or a signal of
validation errors:

```html
<div [ims-error-popover]="addressControl">...</div>
<div [ims-error-popover]="serverErrors">...</div>
```

`serverErrors` has type `Signal<ValidationErrors | null>`. Changing an error
key or payload opens a hidden popover. When it is already open, its rows update
in place and its timeout restarts without detaching the overlay.

## Configuration

```ts
provideImsErrorPopoverConfig({
    duration: 6000,
    errorMapper: {
        required: 'This value is required.',
        minlength: 'Minimum {requiredLength}; currently {actualLength}.',
        customError: (details, context) => `Invalid ${context.key}`
    }
})
```

Global mappings extend the built-in Angular and datepicker mappings. A local
`[ims-error-popover-mapper]` extends the resolved global mapper again.

String mappings can reference top-level properties from their Angular
validation-error payload. Every matching `{property}` is replaced with the
string form of its value, including repeated placeholders. Missing properties
remain unchanged so configuration mistakes stay visible. Mapper functions are
treated as final text and should be used for nested values or custom formatting.

Additional inputs:

- `[ims-error-popover-disabled]` disables every opening trigger.
- `[ims-error-popover-duration]` overrides the automatic display duration.
- `ims-error-popover-position="top|bottom"` selects the preferred side; the
  opposite side remains available as a viewport fallback.

Focus keeps the popover visible, while hovering the host reopens existing
errors. Entering the popover deliberately dismisses it, even while the host is
focused: focus then stops holding it open until focus leaves the host or the
errors change, and hovering the host shows it only while the pointer stays
there. When the popover first appears beneath a stationary pointer, the initial
entry is ignored until the pointer leaves once. Angular disabled state, native disabled state, and the
nearest `ims-readonly` provider all suppress the popover.

## When the field is hidden

The popover shows only beside a field that can be seen. It closes when a closing
row, panel or tab hides its field, and an error on a field that is already
hidden opens nothing. If the field comes back while its message is still due,
because the time is not up or the field has focus, the message comes back too.

A field that the page has been scrolled past is not hidden: its popover stays, at
the edge of the window. One scrolled out of a container inside the page is.

## Whose error it is

A form that opens with its required fields empty is not telling the user off for
arriving, so an error on a control the user has done nothing to is not shown at
all — not automatically, not on hover, not on focus, and the field is not marked
`aria-invalid` either. The error becomes theirs, and the popover opens on the
spot, as soon as the control is `touched` or `dirty`, or the form around it is
submitted: the same three states Angular itself uses to decide when a field may
look invalid. Tabbing into a required field and leaving it empty is enough.

That also means a value written into a pristine control programmatically says
nothing, which is what keeps a screen quiet while it patches its form from a
server. Errors that are meant to be heard regardless need to say so:

```ts
control.setErrors({policyRejected: true});
control.markAsTouched();
```

Errors supplied as a signal have no control behind them to have been visited and
are shown as they arrive — a developer setting them is the deliberate act that
the interaction state stands in for elsewhere. The same is true of
`announceErrors`, which answers something the user has just done.

## Direction

The panel is positioned and written in the direction of the element the field
*sits in*, not the field's own. A numeric field is often forced `dir="ltr"` so
its digits keep their own order — `imsPattern` does exactly that on a numeric
preset — while the message it shows is a sentence in the page's language. Taking
the direction from the field itself would hang the panel off the wrong edge in
an RTL form, so the parent's computed direction is what decides.

To place a popover in the opposite direction deliberately, put the direction on
the wrapper rather than on the field:

```html
<div dir="ltr">
    <input ims-error-popover [formControl]="serial">
</div>
```

`ims-datepicker` includes the directive internally. An explicitly attached
instance on the datepicker host takes ownership and suppresses the internal
instance so duplicate popovers cannot appear.

## Use inside components

Composite controls can render `ims-error-popover` internally on the real visual
field instead of forcing consumers to attach the directive themselves. This is
the pattern used by `ims-datepicker`: the component owns its component-specific
errors by default, but yields ownership when the developer explicitly places
`ims-error-popover` on the component host.

Import `ImsErrorPopoverDirective` into the component and provide
`IMS_ERROR_POPOVER_COMPONENT_HOST` from the component instance:

```ts
@Component({
    selector: 'my-control',
    imports: [ImsErrorPopoverDirective],
    providers: [{
        provide: IMS_ERROR_POPOVER_COMPONENT_HOST,
        useExisting: forwardRef(() => MyControl)
    }]
})
export class MyControl implements ImsErrorPopoverComponentHost {
    private readonly externalErrorPopoverCount = signal(0);

    readonly componentErrors = computed<ValidationErrors | null>(() =>
        this.resolveValidationErrors()
    );

    readonly internalErrorPopoverDisabled = computed(() =>
        this.disabled() || this.readonly() || this.externalErrorPopoverCount() > 0
    );

    registerExternalErrorPopover(): () => void {
        this.externalErrorPopoverCount.update((count) => count + 1);
        let registered = true;

        return () => {
            if (!registered) return;
            registered = false;
            this.externalErrorPopoverCount.update((count) => Math.max(0, count - 1));
        };
    }
}
```

Attach the internal directive to the element that should anchor the popover:

```html
<div
    class="my-control__field"
    [ims-error-popover]="componentErrors"
    [ims-error-popover-disabled]="internalErrorPopoverDisabled()"
>
    ...
</div>
```

This gives the component a default popover for parse, range, filter, or other
internal validation errors. If a consumer writes this:

```html
<my-control ims-error-popover [formControl]="control" />
```

the external directive calls `registerExternalErrorPopover()`, the component
disables its internal instance, and the external instance reads the full bound
Angular control errors. The external instance owns its own mapper, duration,
position, and disabled inputs.

## Other surfaces on the field

Every CDK overlay here sits in the browser's top layer, where the one shown last
covers the rest whatever its `z-index`. A surface that opens beside the same
field therefore has to keep clear of the panel itself, and
`IMS_ERROR_POPOVER_TARGET`, which the directive provides on its element, tells
it when: `visible` is a signal of whether the panel is on screen.

`imsTextTruncate` reads it. Its full-value tooltip opens beneath a field too,
so it stays closed while the panel is up and closes if the panel opens over it.
It resolves the token without `self`, which also finds a popover placed on a
component whose template holds the tooltip's host, such as
`<ims-select ims-error-popover>`.
