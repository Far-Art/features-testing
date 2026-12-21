import { OverlayContainer } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
    FormControl,
    FormGroup,
    ReactiveFormsModule,
    ValidationErrors,
    Validators
} from '@angular/forms';
import { ImsErrorPopoverDirective } from './ims-error-popover.directive';
import { IMS_ERROR_POPOVER_CONFIG } from './ims-error-popover.types';

@Component({
    imports: [ReactiveFormsModule, ImsErrorPopoverDirective],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `
        <form [formGroup]="form">
            <input id="name" ims-error-popover formControlName="name">
        </form>
        <div id="server" [ims-error-popover]="serverErrors"></div>
    `
})
class ErrorPopoverTestHost {
    readonly name = new FormControl('', {
        nonNullable: true,
        validators: [Validators.required]
    });
    readonly form = new FormGroup({ name: this.name });
    readonly serverErrors = signal<ValidationErrors | null>(null);
}

/** Stands in for the browser's observer, which jsdom lacks, and reports what a test tells it to. */
class FakeIntersectionObserver {
    static active: FakeIntersectionObserver[] = [];

    constructor(private readonly callback: IntersectionObserverCallback) {}

    observe(): void {
        FakeIntersectionObserver.active.push(this);
    }

    disconnect(): void {
        FakeIntersectionObserver.active = FakeIntersectionObserver.active.filter((observer) => observer !== this);
    }

    /** Reports a field 20px high whose top is at `top`, in a window 600px high. */
    report(isIntersecting: boolean, top: number): void {
        const entry = {
            isIntersecting,
            boundingClientRect: { top, bottom: top + 20, left: 0, right: 100 },
            rootBounds: { top: 0, bottom: 600, left: 0, right: 800 }
        } as IntersectionObserverEntry;
        this.callback([entry], this as unknown as IntersectionObserver);
    }
}

describe('ImsErrorPopoverDirective', () => {
    let fixture: ComponentFixture<ErrorPopoverTestHost>;
    let host: ErrorPopoverTestHost;
    let overlayContainer: OverlayContainer;

    /**
     * Renders the current state.
     *
     * A visible popover holds an automatic-visibility timer, and waiting for the zone to fall
     * quiet would mean waiting for that timer to run out, so nothing here waits for it.
     */
    function render(): void {
        fixture.detectChanges();
    }

    /** Every message currently on screen, in the order the panels render them. */
    function visibleMessages(): string[] {
        return Array.from(
            overlayContainer.getContainerElement().querySelectorAll('.ims-error-popover__error')
        ).map((row) => row.textContent?.trim() ?? '');
    }

    function nameInput(): HTMLInputElement {
        return (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#name')!;
    }

    /** Moves the pointer onto the open panel from outside, as a user reaching for it would. */
    function enterPanel(): void {
        const pane = overlayContainer.getContainerElement().querySelector('.cdk-overlay-pane')!;
        pane.dispatchEvent(new PointerEvent('pointerleave'));
        pane.dispatchEvent(new PointerEvent('pointerenter'));
    }

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ErrorPopoverTestHost]
        }).compileComponents();

        fixture = TestBed.createComponent(ErrorPopoverTestHost);
        host = fixture.componentInstance;
        overlayContainer = TestBed.inject(OverlayContainer);
        fixture.detectChanges();
        // The directive resolves a bare host control again after the first render.
        await fixture.whenStable();
        fixture.detectChanges();
    });

    afterEach(() => {
        fixture.destroy();
        overlayContainer.getContainerElement().remove();
    });

    it('says nothing about a control the user has not been at', () => {
        expect(host.name.invalid).toBe(true);
        expect(visibleMessages()).toEqual([]);
        expect(nameInput().getAttribute('aria-invalid')).toBeNull();
    });

    it('stays quiet under the pointer and under focus while the control is untouched', () => {
        const input = nameInput();
        input.dispatchEvent(new PointerEvent('pointerenter', { bubbles: false }));
        input.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
        render();

        expect(visibleMessages()).toEqual([]);
    });

    it('shows the standing error as soon as the control is touched', () => {
        host.name.markAsTouched();
        render();

        expect(visibleMessages()).toEqual(['This field is required.']);
        expect(nameInput().getAttribute('aria-invalid')).toBe('true');
    });

    it('shows errors of a value the user has changed', () => {
        host.name.markAsDirty();
        render();

        expect(visibleMessages()).toEqual(['This field is required.']);
    });

    it('shows errors of untouched fields once the form is submitted', () => {
        const form = (fixture.nativeElement as HTMLElement).querySelector('form')!;
        form.dispatchEvent(new Event('submit'));
        render();

        expect(host.name.touched).toBe(false);
        expect(visibleMessages()).toEqual(['This field is required.']);
    });

    it('falls silent again when the form is reset', () => {
        host.name.markAsTouched();
        render();
        expect(visibleMessages()).toEqual(['This field is required.']);

        host.form.reset();
        render();

        expect(visibleMessages()).toEqual([]);
        expect(nameInput().getAttribute('aria-invalid')).toBeNull();
    });

    it('still announces what the user has just done, whatever the control state', () => {
        const popover = fixture.debugElement
            .query(By.directive(ImsErrorPopoverDirective))
            .injector.get(ImsErrorPopoverDirective);

        popover.announceErrors({ imsPattern: { message: 'Digits only.' } });
        render();

        expect(visibleMessages()).toEqual(['Digits only.']);
        // An announcement describes a refused keystroke, not the state of the value.
        expect(nameInput().getAttribute('aria-invalid')).toBeNull();
    });

    it('shows signal errors as they arrive, with no control to have been visited', () => {
        host.serverErrors.set({ required: true });
        render();

        expect(visibleMessages()).toEqual(['This field is required.']);
    });

    it('dismisses on entering the panel while the host is focused, until focus leaves', () => {
        const input = nameInput();
        host.name.markAsTouched();
        input.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
        render();
        expect(visibleMessages()).toEqual(['This field is required.']);

        enterPanel();
        render();
        expect(visibleMessages()).toEqual([]);

        input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
        input.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
        render();
        expect(visibleMessages()).toEqual(['This field is required.']);
    });

    it('shows changed errors again after a dismissal on a focused host', () => {
        host.name.markAsTouched();
        nameInput().dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
        render();
        enterPanel();
        render();
        expect(visibleMessages()).toEqual([]);

        host.name.setErrors({ policyRejected: true });
        render();

        expect(visibleMessages()).toEqual(['Policy Rejected.']);
    });

    describe('when the field is hidden', () => {
        const view = document.defaultView as unknown as { IntersectionObserver?: unknown };
        const originalObserver = view.IntersectionObserver;

        /** Says whether the field is rendered, which jsdom cannot. */
        function setRendered(rendered: boolean): void {
            nameInput().checkVisibility = () => rendered;
        }

        /** Reports the field to the one observer that should be watching it. */
        function reportField(isIntersecting: boolean, top = 100): void {
            expect(FakeIntersectionObserver.active.length).toBe(1);
            FakeIntersectionObserver.active[0].report(isIntersecting, top);
            render();
        }

        beforeEach(() => {
            FakeIntersectionObserver.active = [];
            view.IntersectionObserver = FakeIntersectionObserver;
        });

        afterEach(() => {
            vi.useRealTimers();
            view.IntersectionObserver = originalObserver;
        });

        it('closes when a collapsing ancestor clips the field, and comes back with it', () => {
            host.name.markAsTouched();
            render();
            expect(visibleMessages()).toEqual(['This field is required.']);

            reportField(false);
            expect(visibleMessages()).toEqual([]);

            reportField(true);
            expect(visibleMessages()).toEqual(['This field is required.']);
        });

        it('does not come back once its time is up', () => {
            vi.useFakeTimers();
            host.name.markAsTouched();
            render();
            const [observer] = FakeIntersectionObserver.active;
            reportField(false);

            vi.advanceTimersByTime(TestBed.inject(IMS_ERROR_POPOVER_CONFIG).duration);
            observer.report(true, 100);
            render();

            expect(visibleMessages()).toEqual([]);
        });

        it('opens nothing for a field that is already hidden until the field shows', () => {
            setRendered(false);
            host.name.markAsTouched();
            render();

            expect(visibleMessages()).toEqual([]);
            // The error stands whether or not there is a message beside the field.
            expect(nameInput().getAttribute('aria-invalid')).toBe('true');

            setRendered(true);
            reportField(true);
            expect(visibleMessages()).toEqual(['This field is required.']);
        });

        it('stays open beside a field the page has only been scrolled past', () => {
            host.name.markAsTouched();
            render();

            reportField(false, -200);

            expect(visibleMessages()).toEqual(['This field is required.']);
        });

        it('watches the field only while there is a message to show', () => {
            expect(FakeIntersectionObserver.active.length).toBe(0);

            host.name.markAsTouched();
            render();
            expect(FakeIntersectionObserver.active.length).toBe(1);

            host.name.setValue('Dana');
            render();
            expect(FakeIntersectionObserver.active.length).toBe(0);

            host.name.setValue('');
            render();
            expect(FakeIntersectionObserver.active.length).toBe(1);

            fixture.destroy();
            expect(FakeIntersectionObserver.active.length).toBe(0);
        });
    });
});
