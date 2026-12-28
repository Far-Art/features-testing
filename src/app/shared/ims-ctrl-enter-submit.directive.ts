import {afterNextRender, DestroyRef, Directive, ElementRef, inject, Injector} from '@angular/core';
import {isSubmitShortcut, submitReady} from './ims-submit-shortcut';

/** Fields that may hand their value over only when focus leaves them. */
const NATIVE_FIELD_SELECTOR = 'input, select, textarea';

/**
 * Submits the form on Ctrl+Enter, or Cmd+Enter on a Mac, from any control
 * inside it, including the ones that use Enter themselves.
 *
 * It clicks the form's submit button, as the browser does for a plain Enter in
 * a text field. A disabled button therefore blocks it, and `ngSubmit` and
 * validation run as they do for a real click.
 *
 * ```html
 * <form [formGroup]="form" (ngSubmit)="save()" imsCtrlEnterSubmit>
 * ```
 */
@Directive({
    selector: 'form[imsCtrlEnterSubmit]',
    standalone: true,
    host: {
        '(keydown)': 'onKeydown($event)'
    }
})
export class ImsCtrlEnterSubmitDirective {
    private readonly form = inject<ElementRef<HTMLFormElement>>(ElementRef).nativeElement;
    private readonly injector = inject(Injector);

    /** Counts key presses, so only the latest one submits. */
    private latestPress = 0;

    constructor() {
        // A press still waiting for a value must not submit a form that is gone.
        inject(DestroyRef).onDestroy(() => this.latestPress++);
    }

    protected onKeydown(event: KeyboardEvent): void {
        // Ctrl+Enter on a link opens it in a new tab.
        if (!isSubmitShortcut(event) || event.isComposing || this.isLink(event.target)) return;

        // An ims control prevents the default too, and has already handed over its value.
        const valueCommitted = event.defaultPrevented;
        event.preventDefault();
        if (event.repeat) return;

        if (!valueCommitted) this.commitNativeField(event.target);
        void this.submitWhenReady(event, ++this.latestPress);
    }

    private async submitWhenReady(event: KeyboardEvent, press: number): Promise<void> {
        if (!(await submitReady(event)) || press !== this.latestPress) return;

        // The value just committed may be what enables the submit button.
        afterNextRender(() => {
            if (press === this.latestPress) this.submit();
        }, {injector: this.injector});
    }

    private submit(): void {
        const button = this.submitButton();

        if (button) {
            button.click();
        } else {
            this.form.requestSubmit();
        }
    }

    /** The first submit button, including one outside the form that names it with `form="id"`. */
    private submitButton(): HTMLButtonElement | HTMLInputElement | undefined {
        return Array.from(this.form.elements).find(
            (element): element is HTMLButtonElement | HTMLInputElement =>
                (element instanceof HTMLButtonElement || element instanceof HTMLInputElement)
                && element.type === 'submit'
        );
    }

    /** Leaves the field and comes back, so a value written on `change` or blur reaches the form. */
    private commitNativeField(target: EventTarget | null): void {
        if (!(target instanceof HTMLElement) || !target.matches(NATIVE_FIELD_SELECTOR)) return;

        target.blur();
        target.focus({preventScroll: true});
    }

    private isLink(target: EventTarget | null): boolean {
        return target instanceof Element && target.closest('a[href]') !== null;
    }
}
