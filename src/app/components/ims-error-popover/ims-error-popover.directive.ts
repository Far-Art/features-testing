import {ConnectedPosition} from '@angular/cdk/overlay';
import {
    Directive,
    DestroyRef,
    ElementRef,
    Signal,
    afterNextRender,
    booleanAttribute,
    computed,
    effect,
    forwardRef,
    inject,
    input,
    isSignal,
    numberAttribute,
    signal,
    untracked
} from '@angular/core';
import {
    AbstractControl,
    ControlEvent,
    FormResetEvent,
    FormSubmittedEvent,
    NgControl,
    ValidationErrors
} from '@angular/forms';
import {Subscription} from 'rxjs';
import {findFocusable} from '../../shared/ims-focus-target';
import {ReadonlyDirective} from '../../shared/readonly.directive';
import {ImsConnectedPopoverBase} from './ims-connected-popover-base';
import {ImsErrorPopoverPanel} from './ims-error-popover-panel';
import {
    IMS_ERROR_POPOVER_COMPONENT_HOST,
    IMS_ERROR_POPOVER_CONFIG,
    IMS_ERROR_POPOVER_TARGET,
    ImsErrorMapper,
    ImsErrorPopoverPosition,
    ImsErrorPopoverSource,
    ImsErrorPopoverTarget
} from './ims-error-popover.types';

let nextErrorPopoverId = 0;

/**
 * Displays mapped Angular validation errors in a connected popover.
 *
 * A bare directive resolves `NgControl` from its host. Binding the directive
 * value supplies either an explicit `AbstractControl` or an error signal.
 *
 * A directive on the same element may announce errors of its own through
 * `IMS_ERROR_POPOVER_TARGET`, which are shown once and then forgotten.
 */
@Directive({
    selector: '[ims-error-popover]',
    standalone: true,
    providers: [
        {
            provide: IMS_ERROR_POPOVER_TARGET,
            useExisting: forwardRef(() => ImsErrorPopoverDirective)
        }
    ],
    host: {
        '(pointerenter)': 'onHostPointerEnter($event)',
        '(pointermove)': 'onHostPointerMove($event)',
        '(pointerleave)': 'onHostPointerLeave()',
        '(focusin)': 'onHostFocusIn()',
        '(focusout)': 'onHostFocusOut($event)',
        '(keydown.escape)': 'hideFromUser()'
    }
})
export class ImsErrorPopoverDirective
    extends ImsConnectedPopoverBase<ImsErrorPopoverPanel>
    implements ImsErrorPopoverTarget {
    /** Explicit control or error signal; an empty value uses the host `NgControl`. */
    readonly source = input<ImsErrorPopoverSource | ''>(undefined, {
        alias: 'ims-error-popover'
    });
    /** Disables every automatic, pointer, and focus opening trigger. */
    readonly disabled = input<boolean, boolean | string | null | undefined>(false, {
        alias: 'ims-error-popover-disabled',
        transform: booleanAttribute
    });
    /** Per-instance mappings merged over the resolved global mapper. */
    readonly errorMapper = input<ImsErrorMapper | null>(null, {
        alias: 'ims-error-popover-mapper'
    });
    /** Per-instance automatic visibility duration in milliseconds. */
    readonly duration = input<number | null, number | string | null>(null, {
        alias: 'ims-error-popover-duration',
        transform: (value) => value === null ? null : numberAttribute(value)
    });
    /** Preferred side of the host, with the opposite side used as fallback. */
    readonly position = input<ImsErrorPopoverPosition | null>(null, {
        alias: 'ims-error-popover-position'
    });

    /** Written only where the panel is attached and detached. */
    private readonly panelVisible = signal(false);
    /** Whether the panel is on screen, for surfaces that open beside the same field. */
    readonly visible = this.panelVisible.asReadonly();

    private readonly config = inject(IMS_ERROR_POPOVER_CONFIG);
    private readonly ngControl = inject(NgControl, {self: true, optional: true});
    private readonly inheritedReadonly: Signal<boolean> = ReadonlyDirective.injectSignal();
    private readonly componentHost = inject(IMS_ERROR_POPOVER_COMPONENT_HOST, {
        self: true,
        optional: true
    });
    private readonly hostElementRef = inject<ElementRef<HTMLElement>>(ElementRef);
    private readonly popoverId = `ims-error-popover-${nextErrorPopoverId++}`;
    private readonly rawErrors = signal<ValidationErrors | null>(null);
    private readonly resolvedControl = signal<AbstractControl | null>(null);
    private readonly resolvedControlDisabled = signal(false);
    /** Whether the user has been at the resolved control: `touched`, `dirty`, or both. */
    private readonly resolvedControlInteracted = signal(false);
    /** Whether the form the resolved control belongs to has been submitted. */
    private readonly formSubmitted = signal(false);
    private readonly nativeDisabled = signal(false);
    private readonly sourceRevision = signal(0);
    /** Combines built-in, global, and instance message mappings. */
    private readonly effectiveMapper = computed<ImsErrorMapper>(() => ({
        ...this.config.errorMapper,
        ...(this.errorMapper() ?? {})
    }));
    /** Combines explicit, inherited, native, and Angular-control disabled states. */
    private readonly effectiveDisabled = computed(() =>
        this.disabled()
        || this.inheritedReadonly()
        || this.resolvedControlDisabled()
        || this.nativeDisabled()
    );
    /**
     * Whether the current errors are the user's own, and so theirs to be told about.
     *
     * A form that opens with its required fields empty is not telling the user off for
     * arriving: an error the user has done nothing to cause stays silent until they visit
     * the field, change it, or submit the form it sits in — the same three states Angular
     * itself uses to decide when a field may look invalid. A programmatic value written
     * into a pristine control is the form's doing rather than the user's and says nothing
     * either, which is what keeps a screen that patches its form after loading quiet.
     *
     * Errors pushed through a signal have no control behind them to have been visited, and
     * are shown as they arrive: a developer setting them is the deliberate act that the
     * interaction state stands in for elsewhere.
     */
    private readonly errorsOwned = computed(() =>
        this.resolvedControl() === null
        || this.resolvedControlInteracted()
        || this.formSubmitted()
    );
    /** Converts the current raw errors into ordered display rows. */
    private readonly mappedErrors = computed(() =>
        mapErrors(this.rawErrors(), this.effectiveMapper(), this.resolvedControl())
    );

    private controlSubscription: Subscription | null = null;
    private timeoutHandle: ReturnType<typeof setTimeout> | null = null;
    private announcementHandle: ReturnType<typeof setTimeout> | null = null;
    /** Rows of an open announcement; empty once its window closes. */
    private announcedRows: readonly string[] = [];
    private positionFrame: number | null = null;
    private hostHovered = false;
    private hostFocused = false;
    /**
     * Set when the user dismisses the panel while the host is focused. Focus then stops
     * holding the panel open until it leaves the host or the errors change.
     */
    private focusDismissed = false;
    private autoVisible = false;
    /** Watches whether the host can be seen, for as long as there is something to show. */
    private hostObserver: IntersectionObserver | null = null;
    /** Whether an ancestor clips the host away, as a collapsed panel does. */
    private hostClipped = false;
    private lastPointer: {readonly x: number; readonly y: number} | null = null;
    private panelEntryArmed = false;
    private panelListenersElement: HTMLElement | null = null;
    private lastErrorSnapshot: ReadonlyMap<string, string> = new Map();
    private lastMappedErrors: readonly string[] = [];
    private ariaTarget: HTMLElement | null = null;
    private ariaInvalidBefore: string | null = null;
    private ownsAriaInvalid = false;
    private activeSourceIdentity: unknown = INITIAL_SOURCE;
    private lastSourceRevision = -1;
    private wasDisabled = false;
    private wasOwned = false;

    /** Sets up source tracking, disabled-state observation, and lifecycle cleanup. */
    constructor() {
        super();

        const unregisterExternal = this.componentHost?.registerExternalErrorPopover();
        const mutationObserver = new MutationObserver(() => this.syncNativeDisabled());
        mutationObserver.observe(this.popoverHost, {
            attributes: true,
            attributeFilter: ['disabled', 'aria-disabled']
        });
        this.syncNativeDisabled();

        effect((onCleanup) => {
            const source = this.source();
            // Read here, inside the effect, so a signal source keeps the binding live. Everything
            // below is a side effect of that read rather than a dependency of it, and is written
            // outside the reactive context: an effect refuses signal writes by default before
            // Angular 19, and nothing here should ever become a dependency of this effect.
            const signalErrors = isSignal(source) ? cloneErrors(source()) : null;

            untracked(() => {
                this.unbindControl();

                if (isSignal(source)) {
                    this.markSource(source);
                    this.resolvedControl.set(null);
                    this.resolvedControlDisabled.set(false);
                    this.resolvedControlInteracted.set(false);
                    this.formSubmitted.set(false);
                    this.rawErrors.set(signalErrors);
                } else {
                    const control = source instanceof AbstractControl
                        ? source
                        : this.ngControl?.control ?? null;
                    this.bindControl(control);
                }
            });

            onCleanup(() => this.unbindControl());
        });

        afterNextRender(() => {
            const source = this.source();
            if (source !== '' && source !== null && source !== undefined) return;
            const control = this.ngControl?.control ?? null;
            if (control === this.resolvedControl()) return;

            this.unbindControl();
            this.bindControl(control);
        });

        effect(() => {
            const errors = this.rawErrors();
            const mappedErrors = this.mappedErrors();
            const disabled = this.effectiveDisabled();
            const owned = this.errorsOwned();
            const sourceRevision = this.sourceRevision();
            // Applying the state opens the panel, which writes the panel's own inputs. Those are
            // this effect's output, not its input, so they are made outside the context.
            untracked(
                () => this.applyErrorState(errors, mappedErrors, disabled, owned, sourceRevision)
            );
        });

        inject(ElementRef).nativeElement.ownerDocument.defaultView?.addEventListener(
            'pageshow',
            this.syncNativeDisabledBound
        );

        const destroyRef = inject(DestroyRef);
        destroyRef.onDestroy(() => {
            unregisterExternal?.();
            mutationObserver.disconnect();
            this.unbindControl();
            this.clearTimeoutWindow();
            this.clearAnnouncement();
            this.cancelPositionFrame();
            this.removePanelListeners();
            this.unobserveHost();
            this.restoreAriaState();
            this.hostElementRef.nativeElement.ownerDocument.defaultView?.removeEventListener(
                'pageshow',
                this.syncNativeDisabledBound
            );
        });
    }

    /** Shows existing errors when the pointer enters the directive host. */
    onHostPointerEnter(event: PointerEvent): void {
        this.rememberPointer(event);
        this.hostHovered = true;
        this.reconcileVisibility();
    }

    /** Remembers pointer coordinates for the initial-under-cursor guard. */
    onHostPointerMove(event: PointerEvent): void {
        this.rememberPointer(event);
    }

    /** Releases pointer-forced visibility when the pointer leaves the host. */
    onHostPointerLeave(): void {
        this.hostHovered = false;
        this.reconcileVisibility();
    }

    /** Keeps the popover visible while focus is within the directive host. */
    onHostFocusIn(): void {
        this.hostFocused = true;
        this.reconcileVisibility();
    }

    /** Releases focus-forced visibility after focus leaves the complete host. */
    onHostFocusOut(event: FocusEvent): void {
        const nextTarget = event.relatedTarget;
        if (nextTarget instanceof Node && this.popoverHost.contains(nextTarget)) return;
        this.hostFocused = false;
        this.focusDismissed = false;
        this.reconcileVisibility();
    }

    /**
     * Shows rows for a directive sharing this element, such as a keystroke the host refused.
     *
     * An announcement describes something that just happened rather than the state of the
     * value, so it is shown once, for one automatic window, and then forgotten: hover and
     * focus never bring it back, and it never marks the control `aria-invalid`. Moving the
     * pointer onto the panel dismisses it as it does any other, focused host included. A
     * further announcement replaces it and reopens the window; `null` withdraws it early.
     *
     * A duration of `0` disables automatic display altogether, and with it announcements —
     * there is no window left to show one in.
     */
    announceErrors(errors: ValidationErrors | null): void {
        this.clearAnnouncement();
        const duration = this.resolveDuration();
        const rows = duration > 0 && !this.effectiveDisabled()
            ? mapErrors(errors, this.effectiveMapper(), this.resolvedControl())
            : [];

        if (rows.length > 0) {
            this.announcedRows = rows;
            this.announcementHandle = setTimeout(() => {
                this.announcementHandle = null;
                this.announcedRows = [];
                this.reconcileVisibility();
            }, duration);
        }

        this.reconcileVisibility();
    }

    /** Dismisses timed visibility without overriding the focused-state guarantee. */
    hideFromUser(): void {
        // An announcement is dismissible even while focused: nothing else keeps it on screen.
        this.clearAnnouncement();

        if (this.hostFocused) {
            this.reconcileVisibility();
            return;
        }

        this.autoVisible = false;
        this.clearTimeoutWindow();
        this.reconcileVisibility();
    }

    /** Closes an open announcement window without reconciling visibility. */
    private clearAnnouncement(): void {
        if (this.announcementHandle !== null) {
            clearTimeout(this.announcementHandle);
            this.announcementHandle = null;
        }

        this.announcedRows = [];
    }

    /** Stable listener reference used to refresh native disabled state after page restore. */
    private readonly syncNativeDisabledBound = () => this.syncNativeDisabled();

    /** Stops observing the previously resolved Angular control. */
    private unbindControl(): void {
        this.controlSubscription?.unsubscribe();
        this.controlSubscription = null;
    }

    /**
     * Adopts an Angular control as the error source and follows it until it is replaced.
     *
     * The control's own events carry its errors, its disabled state, and the interaction state
     * that says whether those errors are the user's yet. Submission is announced on the form
     * itself rather than on the field within it, so the root is followed as well; a control
     * standing on its own is its own root and simply never submits.
     */
    private bindControl(control: AbstractControl | null): void {
        this.markSource(control);
        untracked(() => {
            this.resolvedControl.set(control);
            this.formSubmitted.set(false);
        });
        this.syncControl(control);
        if (!control) return;

        const subscription = new Subscription();
        subscription.add(control.events.subscribe(() => this.syncControl(control)));
        subscription.add(control.root.events.subscribe((event) => this.syncFormSubmitted(event)));
        this.controlSubscription = subscription;
    }

    /** Records submission of the surrounding form, which a reset takes back. */
    private syncFormSubmitted(event: ControlEvent): void {
        if (event instanceof FormSubmittedEvent) {
            untracked(() => this.formSubmitted.set(true));
        } else if (event instanceof FormResetEvent) {
            untracked(() => this.formSubmitted.set(false));
        }
    }

    /**
     * Copies the current control errors and disabled state into reactive state.
     *
     * A control event can arrive while some other reactive context is mid-flight — an effect or
     * a computed elsewhere that touched the form — and a signal written from inside one is
     * refused outright (NG0600). These writes are a side effect of the control, never a
     * dependency of whatever happens to be running, so the context is left before writing. That
     * also keeps a foreign computed from silently taking a dependency on this popover's state.
     */
    private syncControl(control: AbstractControl | null): void {
        untracked(() => {
            this.resolvedControlDisabled.set(control?.disabled ?? false);
            // `touched` alone would keep a message waiting for a blur the user has not reached
            // yet, while they are still typing the value that earned it.
            this.resolvedControlInteracted.set(
                control !== null && (control.touched || control.dirty)
            );
            this.rawErrors.set(cloneErrors(control?.errors ?? null));
        });
    }

    /** Records source identity changes even when two sources expose equal errors. */
    private markSource(source: unknown): void {
        if (this.activeSourceIdentity === source) return;
        this.activeSourceIdentity = source;
        untracked(() => this.sourceRevision.update((revision) => revision + 1));
    }

    /** Mirrors native disabled attributes that are outside Angular form state. */
    private syncNativeDisabled(): void {
        const host = this.popoverHost;
        const disabled = (host as HTMLInputElement).disabled || host.hasAttribute('disabled')
            || host.getAttribute('aria-disabled') === 'true';
        // A mutation record or a `pageshow` can land in any context the page happens to be in.
        untracked(() => this.nativeDisabled.set(disabled));
    }

    /**
     * Applies meaningful source, error, mapper, and enabled-state transitions.
     * Equivalent recreated Angular error objects do not restart the timeout.
     */
    private applyErrorState(
        errors: ValidationErrors | null,
        mappedErrors: readonly string[],
        disabled: boolean,
        owned: boolean,
        sourceRevision: number
    ): void {
        const snapshot = snapshotErrors(errors);
        const errorsChanged = !errorSnapshotsEqual(snapshot, this.lastErrorSnapshot);
        const mappedErrorsChanged = !stringArraysEqual(mappedErrors, this.lastMappedErrors);
        const sourceChanged = sourceRevision !== this.lastSourceRevision;
        const becameEnabled = this.wasDisabled && !disabled;
        // Errors that were already standing when the user first arrived are new to them, and
        // are shown then as any other change would be.
        const becameOwned = owned && !this.wasOwned;
        this.lastErrorSnapshot = snapshot;
        this.lastMappedErrors = mappedErrors;
        this.lastSourceRevision = sourceRevision;
        this.wasDisabled = disabled;
        this.wasOwned = owned;
        // A field the user has never been at is not announced as invalid either: a screen reader
        // reaching an untouched empty field should hear what it wants, not that it is wrong.
        this.syncAriaInvalid(owned && snapshot.size > 0);

        if (disabled || !owned || mappedErrors.length === 0) {
            this.autoVisible = false;
            this.clearTimeoutWindow();
            // A disabled host says nothing at all; an announcement of its own may still stand.
            if (disabled) this.clearAnnouncement();
            this.reconcileVisibility();
            return;
        }

        if (errorsChanged || mappedErrorsChanged || sourceChanged || becameEnabled || becameOwned) {
            // Changed errors are news again, even to a user who dismissed the old ones.
            this.focusDismissed = false;
            this.restartTimeoutWindow();
            this.reconcileVisibility();
            return;
        }

        this.reconcileVisibility();
    }

    /** Restarts automatic visibility from the current configured duration. */
    private restartTimeoutWindow(): void {
        this.clearTimeoutWindow();
        const duration = this.resolveDuration();
        this.autoVisible = duration > 0;

        if (duration <= 0) return;
        this.timeoutHandle = setTimeout(() => {
            this.timeoutHandle = null;
            this.autoVisible = false;
            this.reconcileVisibility();
        }, duration);
    }

    /** Cancels the active automatic-visibility timer, if present. */
    private clearTimeoutWindow(): void {
        if (this.timeoutHandle === null) return;
        clearTimeout(this.timeoutHandle);
        this.timeoutHandle = null;
    }

    /** Resolves a valid instance duration or falls back to global configuration. */
    private resolveDuration(): number {
        const duration = this.duration();
        return duration !== null && Number.isFinite(duration) && duration >= 0
            ? duration
            : this.config.duration;
    }

    /** Reconciles error, ownership, disabled, timer, hover, and focus state into visibility. */
    private reconcileVisibility(): void {
        // Errors that are not the user's own are not theirs to go looking for either: pointing
        // at an untouched field, or tabbing into one to start filling it in, says nothing.
        const errors = this.errorsOwned() ? this.mappedErrors() : [];
        const sourceVisible = errors.length > 0
            && (this.autoVisible || this.hostHovered || (this.hostFocused && !this.focusDismissed));
        // An open announcement is shown on its own terms, under the rows of the source.
        const rows = sourceVisible ? [...errors, ...this.announcedRows] : this.announcedRows;

        if (this.effectiveDisabled() || rows.length === 0) {
            this.unobserveHost();
            this.hidePopover();
            return;
        }

        this.observeHost();
        if (this.hostClipped || !isRendered(this.popoverHost)) {
            this.hidePopover();
        } else {
            this.showOrUpdatePopover(rows);
        }
    }

    /**
     * Starts watching whether the host can be seen. A panel beside a field that a closing row,
     * panel or tab has hidden would float over the page with nothing to point at.
     *
     * Watched for as long as the rows are due rather than only while they show, so they come
     * back when the field does, if their time is not up.
     */
    private observeHost(): void {
        const view = this.popoverHost.ownerDocument.defaultView;
        if (this.hostObserver || typeof view?.IntersectionObserver !== 'function') return;

        this.hostObserver = new view.IntersectionObserver((entries) => {
            const entry = entries[entries.length - 1];
            this.hostClipped = !entry.isIntersecting && isInsideRoot(entry);
            this.reconcileVisibility();
        });
        this.hostObserver.observe(this.popoverHost);
    }

    private unobserveHost(): void {
        this.hostObserver?.disconnect();
        this.hostObserver = null;
        this.hostClipped = false;
    }

    /** Attaches or updates the panel in place and synchronizes ARIA references. */
    private showOrUpdatePopover(errors: readonly string[]): void {
        const alreadyAttached = this.connectedPopoverAttached();
        // A field is often forced `ltr` so that digits keep their own order — `imsPattern` does
        // exactly that on a numeric preset — while the panel holds a sentence in the page's
        // language. So the direction is read from where the field sits, not from the field itself.
        const context = this.popoverHost.parentElement ?? this.popoverHost;
        const direction = getComputedStyle(context).direction === 'rtl'
            ? 'rtl'
            : 'ltr';
        const panelRef = this.attachConnectedPopover(ImsErrorPopoverPanel, {
            positions: getPositions(this.position() ?? this.config.position),
            direction
        });

        panelRef.instance.id.set(this.popoverId);
        panelRef.instance.direction.set(direction);
        panelRef.instance.errors.set(errors);
        panelRef.changeDetectorRef.detectChanges();
        this.panelVisible.set(true);
        this.connectAriaDescription();

        if (!alreadyAttached) {
            this.addPanelListeners();
            this.prepareInitialPointerGuard();
        }
    }

    /** Detaches the panel and removes only ARIA references owned by this directive. */
    private hidePopover(): void {
        if (!this.connectedPopoverAttached()) return;
        this.cancelPositionFrame();
        this.removePanelListeners();
        this.disconnectAriaDescription();
        this.detachConnectedPopover();
        this.panelVisible.set(false);
    }

    /** Subscribes to pointer transitions on the detached overlay pane. */
    private addPanelListeners(): void {
        const element = this.connectedPopoverElement();
        if (!element || this.panelListenersElement === element) return;
        this.removePanelListeners();
        element.addEventListener('pointerenter', this.onPanelPointerEnter);
        element.addEventListener('pointerleave', this.onPanelPointerLeave);
        this.panelListenersElement = element;
    }

    /** Removes pointer listeners from the previously attached overlay pane. */
    private removePanelListeners(): void {
        this.panelListenersElement?.removeEventListener(
            'pointerenter',
            this.onPanelPointerEnter
        );
        this.panelListenersElement?.removeEventListener(
            'pointerleave',
            this.onPanelPointerLeave
        );
        this.panelListenersElement = null;
    }

    /**
     * Dismisses on deliberate panel entry after the initial pointer guard is armed.
     *
     * A focused host is dismissed too: a panel the pointer has to move around is in the way
     * whether or not the field has focus. Focus then stops holding it open until it leaves
     * the host or the errors change, while hovering the host still brings it back for as
     * long as the pointer stays there.
     */
    private readonly onPanelPointerEnter = (): void => {
        if (!this.panelEntryArmed) return;

        this.clearAnnouncement();
        if (this.hostFocused) this.focusDismissed = true;
        this.hostHovered = false;
        this.autoVisible = false;
        this.clearTimeoutWindow();
        this.reconcileVisibility();
    };

    /** Arms dismissal after the pointer has left a panel that appeared beneath it. */
    private readonly onPanelPointerLeave = (): void => {
        this.panelEntryArmed = true;
    };

    /** Arms dismissal unless the newly positioned panel appeared under the pointer. */
    private prepareInitialPointerGuard(): void {
        this.cancelPositionFrame();
        this.panelEntryArmed = false;
        const view = this.popoverHost.ownerDocument.defaultView;
        if (!view) {
            this.panelEntryArmed = true;
            return;
        }

        this.positionFrame = view.requestAnimationFrame(() => {
            this.positionFrame = null;
            const rect = this.connectedPopoverElement()?.getBoundingClientRect();
            this.panelEntryArmed = !this.lastPointer || !rect
                || !pointInsideRect(this.lastPointer, rect);
        });
    }

    /** Cancels a pending panel-position measurement. */
    private cancelPositionFrame(): void {
        if (this.positionFrame === null) return;
        this.popoverHost.ownerDocument.defaultView?.cancelAnimationFrame(this.positionFrame);
        this.positionFrame = null;
    }

    /** Stores the latest host-relative pointer event in viewport coordinates. */
    private rememberPointer(event: PointerEvent): void {
        this.lastPointer = {x: event.clientX, y: event.clientY};
    }

    /** Finds the focusable element that should own validation ARIA attributes. */
    private resolveAriaTarget(): HTMLElement {
        const primaryControl = this.popoverHost.matches('[data-ims-main-control]')
            ? this.popoverHost
            : this.popoverHost.querySelector<HTMLElement>('[data-ims-main-control]');
        // A group control such as ims-radio-group is what assistive technology
        // announces the field by; its first focusable option is only one choice.
        if (primaryControl?.matches('[role="radiogroup"], [role="group"]')) {
            return primaryControl;
        }
        const targetRoot = primaryControl ?? this.popoverHost;
        return findFocusable(targetRoot) ?? targetRoot;
    }

    /** Applies or restores `aria-invalid` without losing a consumer value. */
    private syncAriaInvalid(invalid: boolean): void {
        const target = this.resolveAriaTarget();
        if (this.ariaTarget !== target) {
            this.restoreAriaState();
            this.ariaTarget = target;
            this.ariaInvalidBefore = target.getAttribute('aria-invalid');
        }

        if (invalid) {
            if (target.getAttribute('aria-invalid') !== 'true') {
                target.setAttribute('aria-invalid', 'true');
                this.ownsAriaInvalid = true;
            }
        } else if (this.ownsAriaInvalid) {
            restoreAttribute(target, 'aria-invalid', this.ariaInvalidBefore);
            this.ownsAriaInvalid = false;
        }
    }

    /** Adds this visible panel to the control's ARIA description references. */
    private connectAriaDescription(): void {
        const target = this.ariaTarget ?? this.resolveAriaTarget();
        addIdReference(target, 'aria-describedby', this.popoverId);
        addIdReference(target, 'aria-errormessage', this.popoverId);
    }

    /** Removes only this panel ID from the control's ARIA references. */
    private disconnectAriaDescription(): void {
        if (!this.ariaTarget) return;
        removeIdReference(this.ariaTarget, 'aria-describedby', this.popoverId);
        removeIdReference(this.ariaTarget, 'aria-errormessage', this.popoverId);
    }

    /** Restores every ARIA attribute value temporarily owned by the directive. */
    private restoreAriaState(): void {
        if (!this.ariaTarget) return;
        this.disconnectAriaDescription();
        if (this.ownsAriaInvalid) {
            restoreAttribute(this.ariaTarget, 'aria-invalid', this.ariaInvalidBefore);
        }
        this.ariaTarget = null;
        this.ariaInvalidBefore = null;
        this.ownsAriaInvalid = false;
    }
}

const INITIAL_SOURCE = Symbol('INITIAL_SOURCE');

/** Whether an element takes part in rendering: not under `display: none` or `visibility: hidden`. */
function isRendered(element: HTMLElement): boolean {
    return typeof element.checkVisibility === 'function'
        ? element.checkVisibility({visibilityProperty: true})
        : true;
}

/**
 * Whether an observed element's own box lies in the viewport. When it does and still cannot be
 * seen, an ancestor is clipping it; when it does not, the page has merely been scrolled past it.
 */
function isInsideRoot({boundingClientRect: box, rootBounds: root}: IntersectionObserverEntry): boolean {
    return root !== null
        && box.bottom > root.top
        && box.top < root.bottom
        && box.right > root.left
        && box.left < root.right;
}

/** Clones the top-level error map so control events always reach signal consumers. */
function cloneErrors(errors: ValidationErrors | null): ValidationErrors | null {
    return errors ? {...errors} : null;
}

/** Converts an error map into stable, value-based fingerprints. */
function snapshotErrors(errors: ValidationErrors | null): ReadonlyMap<string, string> {
    return new Map(
        Object.entries(errors ?? {}).map(([key, value]) => [
            key,
            fingerprintErrorValue(value, new WeakSet())
        ])
    );
}

/** Compares error snapshots without relying on recreated object identities. */
function errorSnapshotsEqual(
    first: ReadonlyMap<string, string>,
    second: ReadonlyMap<string, string>
): boolean {
    if (first.size !== second.size) return false;
    for (const [key, value] of first) {
        if (!second.has(key) || !Object.is(value, second.get(key))) return false;
    }
    return true;
}

/** Produces a deterministic representation of typical validation payload values. */
function fingerprintErrorValue(value: unknown, ancestors: WeakSet<object>): string {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';

    const valueType = typeof value;
    if (valueType === 'string') return `string:${value}`;
    if (valueType === 'number') return `number:${String(value)}`;
    if (valueType === 'boolean') return `boolean:${String(value)}`;
    if (valueType === 'bigint') return `bigint:${String(value)}`;
    if (valueType === 'symbol') return `symbol:${String(value)}`;
    if (valueType === 'function') return `function:${String(value)}`;

    const object = value as object;
    if (object instanceof Date) return `date:${object.toISOString()}`;
    if (ancestors.has(object)) return '[circular]';

    const jsonValue = readCustomJsonValue(object);
    if (jsonValue !== object) {
        return `json:${fingerprintErrorValue(jsonValue, ancestors)}`;
    }

    ancestors.add(object);
    const fingerprint = Array.isArray(object)
        ? `array:[${object.map((item) => fingerprintErrorValue(item, ancestors)).join(',')}]`
        : `object:{${Object.entries(object)
            .sort(([firstKey], [secondKey]) => firstKey.localeCompare(secondKey))
            .map(([key, item]) => `${key}:${fingerprintErrorValue(item, ancestors)}`)
            .join(',')}}`;
    ancestors.delete(object);
    return fingerprint;
}

/** Uses custom `toJSON` output when it provides a stable semantic value. */
function readCustomJsonValue(value: object): unknown {
    const toJson = (value as {toJSON?: unknown}).toJSON;
    if (typeof toJson !== 'function') return value;

    try {
        return toJson.call(value);
    } catch {
        return value;
    }
}

/** Performs an ordered shallow comparison of already-mapped error rows. */
function stringArraysEqual(first: readonly string[], second: readonly string[]): boolean {
    return first.length === second.length
        && first.every((value, index) => value === second[index]);
}

/** Maps errors in Angular's insertion order, with readable unknown-error fallbacks. */
function mapErrors(
    errors: ValidationErrors | null,
    mapper: ImsErrorMapper,
    control: AbstractControl | null
): readonly string[] {
    return Object.entries(errors ?? {}).map(([key, error]) => {
        const mapping = mapper[key];
        if (typeof mapping === 'function') {
            return mapping(error, {key, control});
        }
        if (typeof mapping === 'string') return interpolateErrorMessage(mapping, error);
        if (typeof error === 'string') return error;
        return humanizeErrorKey(key);
    }).filter((message) => message.trim().length > 0);
}

/** Replaces top-level error-payload placeholders and preserves unresolved names. */
function interpolateErrorMessage(template: string, error: unknown): string {
    if (typeof error !== 'object' || error === null) return template;

    return Object.entries(error).reduce(
        (message, [key, value]) => message.replaceAll(`{${key}}`, String(value)),
        template
    );
}

/** Converts an unknown camel, snake, or kebab error key into readable text. */
function humanizeErrorKey(key: string): string {
    const value = key
        .replace(/([a-z\d])([A-Z])/g, '$1 $2')
        .replace(/[_-]+/g, ' ')
        .trim();
    return value.length === 0
        ? 'Invalid value.'
        : `${value.charAt(0).toUpperCase()}${value.slice(1)}.`;
}

/** Builds preferred and fallback CDK positions for the requested side. */
function getPositions(preferred: ImsErrorPopoverPosition): ConnectedPosition[] {
    const bottom: ConnectedPosition = {
        originX: 'start',
        originY: 'bottom',
        overlayX: 'start',
        overlayY: 'top',
        offsetY: 6
    };
    const top: ConnectedPosition = {
        originX: 'start',
        originY: 'top',
        overlayX: 'start',
        overlayY: 'bottom',
        offsetY: -6
    };
    return preferred === 'top' ? [top, bottom] : [bottom, top];
}

/** Returns whether a viewport point lies inside a measured panel rectangle. */
function pointInsideRect(
    point: {readonly x: number; readonly y: number},
    rect: DOMRect
): boolean {
    return point.x >= rect.left
        && point.x <= rect.right
        && point.y >= rect.top
        && point.y <= rect.bottom;
}

/** Adds an ID to a space-delimited ARIA reference attribute without duplicates. */
function addIdReference(element: HTMLElement, attribute: string, id: string): void {
    const ids = new Set((element.getAttribute(attribute) ?? '').split(/\s+/).filter(Boolean));
    ids.add(id);
    element.setAttribute(attribute, [...ids].join(' '));
}

/** Removes one owned ID while preserving every other ARIA reference. */
function removeIdReference(element: HTMLElement, attribute: string, id: string): void {
    const ids = (element.getAttribute(attribute) ?? '')
        .split(/\s+/)
        .filter((value) => value && value !== id);
    if (ids.length > 0) {
        element.setAttribute(attribute, ids.join(' '));
    } else {
        element.removeAttribute(attribute);
    }
}

/** Restores an attribute to its original value or removes it when originally absent. */
function restoreAttribute(element: HTMLElement, attribute: string, value: string | null): void {
    if (value === null) {
        element.removeAttribute(attribute);
    } else {
        element.setAttribute(attribute, value);
    }
}
