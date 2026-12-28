import {ChangeDetectionStrategy, Component, signal} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {ImsCtrlEnterSubmitDirective} from './ims-ctrl-enter-submit.directive';
import {delaySubmit} from './ims-submit-shortcut';

@Component({
    imports: [ImsCtrlEnterSubmitDirective, ReactiveFormsModule],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        @if (shown()) {
            <form id="main" [formGroup]="form" (ngSubmit)="submitted.push(form.getRawValue().name)" imsCtrlEnterSubmit>
                <button id="cancel" type="button" (click)="cancelled = true">Cancel</button>
                <input id="name" formControlName="name" />
                <textarea id="notes"></textarea>
                <a id="link" href="#help">Help</a>
                <button id="control" type="button" (keydown)="handleInControl($event)">Control</button>
                <button id="save" type="submit" [disabled]="form.invalid" (click)="clicked.push('save')">Save</button>
                <button id="save-other" type="submit" (click)="clicked.push('save-other')">Save and close</button>
            </form>
        }

        <form id="outer" (submit)="submitBare($event)" imsCtrlEnterSubmit>
            <input id="outer-field" />
        </form>
        <button id="outer-save" type="submit" form="outer" (click)="clicked.push('outer-save')">Save</button>

        <form id="bare" (submit)="submitBare($event)" imsCtrlEnterSubmit>
            <input id="bare-field" />
        </form>
    `
})
class SubmitHost {
    readonly shown = signal(true);
    readonly form = new FormGroup({
        name: new FormControl('Dana', {nonNullable: true, validators: Validators.required, updateOn: 'blur'})
    });
    readonly submitted: string[] = [];
    readonly clicked: string[] = [];
    readonly bareSubmits: string[] = [];
    cancelled = false;

    /** Stands in for an ims control that handles the shortcut itself. */
    handleInControl: (event: KeyboardEvent) => void = () => undefined;

    submitBare(event: Event): void {
        event.preventDefault();
        this.bareSubmits.push((event.target as HTMLFormElement).id);
    }
}

describe('ImsCtrlEnterSubmitDirective', () => {
    let fixture: ComponentFixture<SubmitHost>;
    let host: SubmitHost;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [SubmitHost]
        }).compileComponents();

        fixture = TestBed.createComponent(SubmitHost);
        host = fixture.componentInstance;
        await settle();
    });

    afterEach(() => {
        fixture.destroy();
    });

    it('submits once on Ctrl+Enter and on Cmd+Enter', async () => {
        press('notes', {ctrlKey: true});
        await settle();
        expect(host.submitted).toEqual(['Dana']);

        press('notes', {metaKey: true});
        await settle();
        expect(host.submitted).toEqual(['Dana', 'Dana']);
    });

    it('leaves other Enter presses alone', async () => {
        const others: KeyboardEventInit[] = [
            {},
            {shiftKey: true},
            // AltGr is reported as Ctrl+Alt.
            {ctrlKey: true, altKey: true},
            {ctrlKey: true, isComposing: true}
        ];

        for (const init of others) {
            expect(press('notes', init).defaultPrevented).toBe(false);
        }
        await settle();

        expect(host.submitted).toEqual([]);
    });

    it('clicks the first submit button only', async () => {
        press('notes', {ctrlKey: true});
        await settle();

        expect(host.clicked).toEqual(['save']);
    });

    it('clicks a submit button outside the form that names it', async () => {
        press('outer-field', {ctrlKey: true});
        await settle();

        expect(host.clicked).toEqual(['outer-save']);
        expect(host.bareSubmits).toEqual(['outer']);
    });

    it('submits a form with no submit button', async () => {
        press('bare-field', {ctrlKey: true});
        await settle();

        expect(host.bareSubmits).toEqual(['bare']);
    });

    it('does nothing while the first submit button is disabled', async () => {
        host.form.controls.name.setValue('');
        await refresh();

        press('notes', {ctrlKey: true});
        await settle();

        expect(host.submitted).toEqual([]);
        expect(host.clicked).toEqual([]);
    });

    it('takes a value written on blur, which may enable the button, and keeps focus in the field', async () => {
        host.form.controls.name.setValue('');
        await refresh();
        const name = element<HTMLInputElement>('name');
        name.focus();
        name.value = 'Noa';
        name.dispatchEvent(new Event('input', {bubbles: true}));
        expect(element<HTMLButtonElement>('save').disabled).toBe(true);

        press('name', {ctrlKey: true});
        await settle();

        expect(host.submitted).toEqual(['Noa']);
        expect(document.activeElement).toBe(name);
    });

    it('submits rather than clicks when another button has focus', async () => {
        const enter = press('cancel', {ctrlKey: true});
        await settle();

        // Prevented, or the browser could click the button.
        expect(enter.defaultPrevented).toBe(true);
        expect(host.cancelled).toBe(false);
        expect(host.submitted).toEqual(['Dana']);
    });

    it('leaves Ctrl+Enter on a link to the browser, which opens it in a new tab', async () => {
        const enter = press('link', {ctrlKey: true});
        await settle();

        expect(enter.defaultPrevented).toBe(false);
        expect(host.submitted).toEqual([]);
    });

    it('submits once for a held key', async () => {
        press('notes', {ctrlKey: true});
        const repeated = press('notes', {ctrlKey: true, repeat: true});
        await settle();
        press('notes', {ctrlKey: true, repeat: true});
        await settle();

        expect(repeated.defaultPrevented).toBe(true);
        expect(host.submitted).toEqual(['Dana']);
    });

    it('submits after a control that prevents the default, but not after one that stops the key', async () => {
        host.handleInControl = (event) => event.preventDefault();
        press('control', {ctrlKey: true});
        await settle();
        expect(host.submitted).toEqual(['Dana']);

        host.handleInControl = (event) => event.stopPropagation();
        press('control', {ctrlKey: true});
        await settle();
        expect(host.submitted).toEqual(['Dana']);
    });

    describe('while a control delays the submit', () => {
        let resolvers: ((ready: boolean) => void)[];

        beforeEach(() => {
            resolvers = [];
            host.handleInControl = (event) => {
                event.preventDefault();
                delaySubmit(event, new Promise((resolve) => resolvers.push(resolve)));
            };
        });

        it('waits for the value', async () => {
            press('control', {ctrlKey: true});
            await settle();
            expect(host.submitted).toEqual([]);

            resolvers[0](true);
            await settle();
            expect(host.submitted).toEqual(['Dana']);
        });

        it('drops the submit when the user goes back to editing', async () => {
            press('control', {ctrlKey: true});
            resolvers[0](false);
            await settle();

            expect(host.submitted).toEqual([]);
        });

        it('submits once when the shortcut is pressed again', async () => {
            press('control', {ctrlKey: true});
            press('control', {ctrlKey: true});
            resolvers.forEach((resolve) => resolve(true));
            await settle();

            expect(host.submitted).toEqual(['Dana']);
        });

        it('drops the submit of a form removed in the meantime', async () => {
            // Watched directly: a removed button no longer reports its clicks to the host.
            // Scheduling the click anyway would throw NG0911, which fails the run as unhandled.
            const click = vi.spyOn(element<HTMLButtonElement>('save'), 'click');
            press('control', {ctrlKey: true});
            host.shown.set(false);
            await settle();
            resolvers[0](true);
            await settle();

            expect(click).not.toHaveBeenCalled();
        });
    });

    function element<T extends HTMLElement = HTMLElement>(id: string): T {
        return (fixture.nativeElement as HTMLElement).querySelector<T>(`#${id}`)!;
    }

    function press(id: string, init: KeyboardEventInit): KeyboardEvent {
        const event = new KeyboardEvent('keydown', {key: 'Enter', bubbles: true, cancelable: true, ...init});
        element(id).dispatchEvent(event);
        return event;
    }

    /** Renders form state set from the test, which marks nothing for change detection itself. */
    async function refresh(): Promise<void> {
        fixture.changeDetectorRef.markForCheck();
        await settle();
    }

    async function settle(): Promise<void> {
        await new Promise((resolve) => setTimeout(resolve, 0));
        fixture.detectChanges();
        await fixture.whenStable();
    }
});
