import {CdkVirtualScrollViewport} from '@angular/cdk/scrolling';
import {ApplicationRef, ChangeDetectionStrategy, Component} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {By} from '@angular/platform-browser';
import {submitReady} from '../../shared/ims-submit-shortcut';
import {ImsAutocomplete} from './ims-autocomplete';
import {ImsAutocompleteAsync} from './ims-autocomplete-async';
import {ImsAutocompleteOption, ImsAutocompleteOptionsLoader} from './ims-autocomplete.types';

interface Bag {
    readonly id: number;
    readonly label: string;
}

const BAGS: readonly Bag[] = [
    {id: 1, label: 'Documents'},
    {id: 2, label: 'Receipts'},
    {id: 3, label: 'Policies'},
    {id: 4, label: 'Claims'}
];

const OPTIONS: readonly ImsAutocompleteOption<Bag>[] = BAGS.map((bag) => ({value: bag, label: bag.label}));

function filterOptions(query: string): readonly ImsAutocompleteOption<Bag>[] {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return OPTIONS.filter((option) => option.label.toLocaleLowerCase().includes(normalizedQuery));
}

@Component({
    imports: [ImsAutocomplete, ImsAutocompleteAsync, ReactiveFormsModule],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <ims-autocomplete
            data-test="single"
            [options]="options"
            [formControl]="single"
            [compareWith]="compareById"
        />

        <ims-autocomplete-async
            data-test="async-multi"
            multiple
            [loadOptions]="loadImmediately"
            [formControl]="asyncMulti"
            [compareWith]="compareById"
        />

        <ims-autocomplete-async
            data-test="async-strict"
            strict
            [loadDebounceMs]="20"
            [loadOptions]="loadSlowly"
            [formControl]="asyncStrict"
            [compareWith]="compareById"
        />

        <ims-autocomplete-async
            data-test="async-free"
            [loadOptions]="loadAndRecord"
            [formControl]="asyncFree"
            [compareWith]="compareById"
        />

        <ims-autocomplete data-test="strings" strict [options]="colors" [formControl]="color" />
        <ims-autocomplete data-test="strings-multi" multiple [options]="colors" [formControl]="colorList" />
        <ims-autocomplete-async data-test="strings-async" [loadOptions]="loadColors" [formControl]="asyncColor" />
    `
})
class AutocompleteHost {
    readonly options = OPTIONS;
    readonly single = new FormControl<Bag | string | null>(null);
    readonly asyncMulti = new FormControl<readonly Bag[]>([], {nonNullable: true});
    readonly asyncStrict = new FormControl<Bag | string | null>(null);
    readonly asyncFree = new FormControl<Bag | string | null>(null);
    readonly recordedQueries: string[] = [];

    readonly compareById = (first: Bag, second: Bag) => first?.id === second?.id;

    readonly loadImmediately: ImsAutocompleteOptionsLoader<Bag> = (query) => filterOptions(query);

    readonly loadSlowly: ImsAutocompleteOptionsLoader<Bag> = (query) =>
        new Promise((resolve) => setTimeout(() => resolve(filterOptions(query)), 10));

    readonly loadAndRecord: ImsAutocompleteOptionsLoader<Bag> = (query) => {
        this.recordedQueries.push(query);
        return filterOptions(query);
    };

    readonly colors: readonly string[] = ['Red', 'Green', 'Blue'];
    readonly color = new FormControl<string | null>(null);
    readonly colorList = new FormControl<readonly string[]>([], {nonNullable: true});
    readonly asyncColor = new FormControl<string | null>(null);
    readonly loadColors = (query: string) => Promise.resolve(
        this.colors.filter((color) => color.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
    );
}

describe('ImsAutocomplete', () => {
    let fixture: ComponentFixture<AutocompleteHost>;

    beforeAll(() => {
        // jsdom has no ResizeObserver; trigger measurement only needs one to construct.
        globalThis.ResizeObserver ??= class {
            observe = () => undefined;
            unobserve = () => undefined;
            disconnect = () => undefined;
        } as unknown as typeof ResizeObserver;
        // Nor does it scroll elements, which the active option is kept in view with.
        Element.prototype.scrollTo ??= () => undefined;
        Element.prototype.scrollIntoView ??= () => undefined;
    });

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [AutocompleteHost]
        }).compileComponents();

        fixture = TestBed.createComponent(AutocompleteHost);
        await settle(fixture);
    });

    afterEach(() => {
        fixture.destroy();
        document.querySelectorAll('.cdk-overlay-container').forEach((element) => element.remove());
        vi.restoreAllMocks();
    });

    it('keeps a single panel closed after an option is picked with the mouse', async () => {
        const component = autocomplete<ImsAutocomplete<Bag>>(fixture, 'single');
        const input = hostElement(fixture, 'single').querySelector('input')!;

        input.focus();
        await settle(fixture);
        expect(component.open()).toBe(true);

        const option = overlayOptions().find((element) => element.textContent?.trim() === 'Receipts')!;
        pressWithMouse(option);
        await settle(fixture);

        expect(fixture.componentInstance.single.value).toEqual(BAGS[1]);
        expect(component.open()).toBe(false);
    });

    it('emits selectionChange only for user changes, and not twice for the same value', async () => {
        const component = autocomplete<ImsAutocomplete<Bag>>(fixture, 'single');
        const input = hostElement(fixture, 'single').querySelector('input')!;
        const emitted: unknown[] = [];
        component.selectionChange.subscribe((value) => emitted.push(value));

        // A form write is not a user change.
        fixture.componentInstance.single.setValue(BAGS[0]);
        await settle(fixture);
        expect(emitted).toEqual([]);

        input.focus();
        typeInto(input, 'Rec');
        await settle(fixture);
        expect(emitted).toEqual(['Rec']);

        // Tab commits the free text the field already holds.
        input.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab', bubbles: true}));
        await settle(fixture);
        expect(emitted).toEqual(['Rec']);

        // The input never lost focus, so refocusing it would fire no event.
        component.openPanel();
        await settle(fixture);
        pressWithMouse(overlayOptions().find((element) => element.textContent?.trim() === 'Receipts')!);
        await settle(fixture);
        expect(emitted).toEqual(['Rec', BAGS[1]]);
    });

    it('emits each multi toggle as a new value', async () => {
        const component = autocomplete<ImsAutocomplete<string>>(fixture, 'strings-multi');
        const emitted: unknown[] = [];
        component.selectionChange.subscribe((value) => emitted.push(value));

        component.openPanel();
        await settle(fixture);
        component.selectOption(component.sourceOptions()[2]);
        component.selectOption(component.sourceOptions()[0]);
        component.selectOption(component.sourceOptions()[2]);
        await settle(fixture);

        expect(emitted).toEqual([['Blue'], ['Blue', 'Red'], ['Red']]);
    });

    it('puts the listbox back on its active option when the query changes', async () => {
        const component = autocomplete<ImsAutocomplete<Bag>>(fixture, 'single');
        const input = hostElement(fixture, 'single').querySelector('input')!;

        // jsdom lays nothing out, so the offset a narrowed list leaves behind
        // and the room the viewport has for rows are both supplied here.
        vi.spyOn(CdkVirtualScrollViewport.prototype, 'measureScrollOffset').mockReturnValue(200);
        vi.spyOn(CdkVirtualScrollViewport.prototype, 'getViewportSize').mockReturnValue(330);
        const scrollToOffset = vi
            .spyOn(CdkVirtualScrollViewport.prototype, 'scrollToOffset')
            .mockImplementation(() => undefined);

        input.focus();
        typeInto(input, 'Claims');
        await settle(fixture);
        scrollToOffset.mockClear();

        typeInto(input, 'C');
        await settle(fixture);

        expect(component.visibleOptions().map((option) => option.label))
            .toEqual(['Documents', 'Receipts', 'Policies', 'Claims']);
        expect(component.activeIndex()).toBe(0);
        expect(scrollToOffset).toHaveBeenCalledWith(0, 'auto');
    });

    it('labels selected values that the current async results no longer include', async () => {
        const component = autocomplete<ImsAutocompleteAsync<Bag>>(fixture, 'async-multi');

        component.openPanel();
        await settle(fixture);
        component.selectOption(OPTIONS[0]);
        component.selectOption(OPTIONS[1]);
        await settle(fixture);

        component.query.set('Claims');
        await settle(fixture);

        expect(component.sourceOptions().map((option) => option.label)).toEqual(['Claims']);
        expect(component.selectedLabels()).toEqual(['Documents', 'Receipts']);
    });

    it('marks a multi trigger touched when focus leaves it without opening', async () => {
        const trigger = hostElement(fixture, 'async-multi')
            .querySelector<HTMLButtonElement>('.ims-autocomplete__trigger')!;

        trigger.focus();
        trigger.blur();
        await settle(fixture);

        expect(fixture.componentInstance.asyncMulti.touched).toBe(true);
    });

    it('waits for results matching the typed text before a strict async commit', async () => {
        const component = autocomplete<ImsAutocompleteAsync<Bag>>(fixture, 'async-strict');
        const input = hostElement(fixture, 'async-strict').querySelector('input')!;

        input.focus();
        typeInto(input, 'Doc');
        await settle(fixture, 60);
        await settle(fixture, 60);
        expect(component.sourceOptions().map((option) => option.label)).toEqual(['Documents']);

        // Leave before the results for the new text arrive.
        typeInto(input, 'Claims');
        input.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab', bubbles: true}));
        await settle(fixture, 60);
        await settle(fixture, 60);

        expect(fixture.componentInstance.asyncStrict.value).toEqual(BAGS[3]);
        expect(input.value).toBe('Claims');
    });

    it('calls the async loader only while options are needed, and reuses loaded results', async () => {
        const component = autocomplete<ImsAutocompleteAsync<Bag>>(fixture, 'async-free');
        const host = fixture.componentInstance;

        host.asyncFree.setValue('free text');
        await settle(fixture, 10);
        expect(host.recordedQueries).toEqual([]);

        component.openPanel();
        await settle(fixture, 10);
        expect(host.recordedQueries).toEqual(['free text']);

        component.closePanel(false);
        await settle(fixture, 10);
        component.openPanel();
        await settle(fixture, 10);
        expect(host.recordedQueries).toEqual(['free text']);
    });

    it('sizes the menu with hidden copies of the longest options, whatever the query', async () => {
        const component = autocomplete<ImsAutocomplete<Bag>>(fixture, 'single');
        const input = hostElement(fixture, 'single').querySelector('input')!;

        input.focus();
        typeInto(input, 'Cla');
        await settle(fixture);

        const sizer = document.querySelector('.cdk-overlay-container .ims-autocomplete__sizer')!;
        const sizerLabels = Array.from(sizer.children, (row) => row.textContent?.trim());
        expect(overlayOptions().map((option) => option.textContent?.trim())).toEqual(['Claims']);
        expect(sizerLabels).toEqual(['Documents', 'Receipts', 'Policies', 'Claims']);
        expect(component.sizingLabels()).toEqual(sizerLabels);
        expect(sizer.getAttribute('aria-hidden')).toBe('true');
    });

    it('uses each string option as both value and label, and marks the chosen one selected', async () => {
        const component = autocomplete<ImsAutocomplete<string>>(fixture, 'strings');
        const input = hostElement(fixture, 'strings').querySelector('input')!;

        input.focus();
        typeInto(input, 'green');
        input.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab', bubbles: true}));
        await settle(fixture);

        expect(fixture.componentInstance.color.value).toBe('Green');
        expect(input.value).toBe('Green');

        component.openPanel();
        await settle(fixture);
        const selected = overlayOptions().filter((option) => option.getAttribute('aria-selected') === 'true');
        expect(selected.map((option) => option.textContent?.trim())).toEqual(['Green']);
    });

    it('writes the chosen strings in multiple mode', async () => {
        const component = autocomplete<ImsAutocomplete<string>>(fixture, 'strings-multi');

        component.openPanel();
        await settle(fixture);
        component.selectOption(component.sourceOptions()[2]);
        component.selectOption(component.sourceOptions()[0]);
        await settle(fixture);

        expect(fixture.componentInstance.colorList.value).toEqual(['Blue', 'Red']);
        expect(component.selectedLabels()).toEqual(['Blue', 'Red']);
    });

    it('selects the active option with Enter, but not with Ctrl+Enter or Cmd+Enter', async () => {
        const component = autocomplete<ImsAutocomplete<Bag>>(fixture, 'single');
        const input = hostElement(fixture, 'single').querySelector('input')!;

        input.focus();
        await settle(fixture);
        component.activateOption(component.visibleOptions()[1]);
        for (const modifier of [{ctrlKey: true}, {metaKey: true}]) {
            pressKey(input, {key: 'Enter', ...modifier});
            await settle(fixture);

            // Closed with the typed text committed, as Tab does. Nothing was typed.
            expect(component.open()).toBe(false);
            expect(fixture.componentInstance.single.value).toBe('');

            component.openPanel();
            await settle(fixture);
            component.activateOption(component.visibleOptions()[1]);
        }

        pressKey(input, {key: 'Enter'});
        await settle(fixture);

        expect(component.open()).toBe(false);
        expect(fixture.componentInstance.single.value).toEqual(BAGS[1]);
    });

    it('prevents a native click from Ctrl+Enter on the multiple trigger, which is a button', async () => {
        const trigger = hostElement(fixture, 'strings-multi').querySelector('button')!;

        const enter = pressKey(trigger, {key: 'Enter', ctrlKey: true});
        await settle(fixture);

        expect(enter.defaultPrevented).toBe(true);
        expect(autocomplete<ImsAutocomplete<string>>(fixture, 'strings-multi').open()).toBe(false);
    });

    it('keeps a closed text input closed on Ctrl+Enter', async () => {
        const input = hostElement(fixture, 'single').querySelector('input')!;

        const enter = pressKey(input, {key: 'Enter', ctrlKey: true});
        await settle(fixture);

        expect(enter.defaultPrevented).toBe(true);
        expect(autocomplete<ImsAutocomplete<Bag>>(fixture, 'single').open()).toBe(false);
        expect(fixture.componentInstance.single.value).toBeNull();
    });

    it('commits the typed text of a strict field on Ctrl+Enter, with nothing to wait for', async () => {
        const input = hostElement(fixture, 'strings').querySelector('input')!;
        input.focus();
        typeInto(input, 'green');
        await settle(fixture);

        const enter = pressKey(input, {key: 'Enter', ctrlKey: true});

        expect(fixture.componentInstance.color.value).toBe('Green');
        await expect(submitReady(enter)).resolves.toBe(true);
    });

    it('holds a Ctrl+Enter submit until a strict async commit has its results', async () => {
        const input = hostElement(fixture, 'async-strict').querySelector('input')!;
        input.focus();
        typeInto(input, 'Receipts');
        // Pressed at once: settle() would wait for the loader too.
        const enter = pressKey(input, {key: 'Enter', ctrlKey: true});
        let ready: boolean | undefined;
        void submitReady(enter).then((value) => ready = value);
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(ready).toBeUndefined();
        expect(fixture.componentInstance.asyncStrict.value).toBeNull();

        await settle(fixture, 60);
        await settle(fixture);
        expect(ready).toBe(true);
        expect(fixture.componentInstance.asyncStrict.value).toEqual(BAGS[1]);
    });

    it('drops a held Ctrl+Enter submit when the panel opens again', async () => {
        const component = autocomplete<ImsAutocompleteAsync<Bag>>(fixture, 'async-strict');
        const input = hostElement(fixture, 'async-strict').querySelector('input')!;
        input.focus();
        typeInto(input, 'Receipts');
        // Pressed at once: settle() would wait for the loader too.
        const enter = pressKey(input, {key: 'Enter', ctrlKey: true});
        component.openPanel();

        await expect(submitReady(enter)).resolves.toBe(false);
    });

    it('takes string options from an async loader', async () => {
        const component = autocomplete<ImsAutocompleteAsync<string>>(fixture, 'strings-async');

        component.openPanel();
        await settle(fixture);
        await settle(fixture);
        expect(component.sourceOptions()).toEqual([
            {value: 'Red', label: 'Red'},
            {value: 'Green', label: 'Green'},
            {value: 'Blue', label: 'Blue'}
        ]);

        pressWithMouse(overlayOptions().find((option) => option.textContent?.trim() === 'Blue')!);
        await settle(fixture);

        expect(fixture.componentInstance.asyncColor.value).toBe('Blue');
    });
});

/** Waits out timers, then runs change detection everywhere, overlays included. */
async function settle(fixture: ComponentFixture<unknown>, milliseconds = 0): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, milliseconds));
    fixture.detectChanges();
    TestBed.inject(ApplicationRef).tick();
    await fixture.whenStable();
    fixture.detectChanges();
}

function hostElement(fixture: ComponentFixture<unknown>, name: string): HTMLElement {
    return fixture.debugElement.query(By.css(`[data-test="${name}"]`)).nativeElement;
}

function autocomplete<C>(fixture: ComponentFixture<unknown>, name: string): C {
    return fixture.debugElement.query(By.css(`[data-test="${name}"]`)).componentInstance as C;
}

/** Listed options only: the menu also holds hidden, role-less copies of the longest ones. */
function overlayOptions(): HTMLElement[] {
    return Array.from(document.querySelectorAll<HTMLElement>('.cdk-overlay-container [role="option"]'));
}

function pressKey(target: HTMLElement, init: KeyboardEventInit): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {bubbles: true, cancelable: true, ...init});
    target.dispatchEvent(event);
    return event;
}

function typeInto(input: HTMLInputElement, text: string): void {
    input.value = text;
    input.dispatchEvent(new Event('input', {bubbles: true}));
}

/**
 * Presses an element the way a browser does. jsdom performs no default action
 * for a synthetic mousedown, so the focus move a real press makes onto a
 * focusable target is replayed here unless the page prevented it.
 */
function pressWithMouse(element: HTMLElement): void {
    const mousedown = new MouseEvent('mousedown', {bubbles: true, cancelable: true});
    element.dispatchEvent(mousedown);
    if (!mousedown.defaultPrevented) {
        element.focus();
    }

    element.dispatchEvent(new MouseEvent('mouseup', {bubbles: true, cancelable: true}));
    element.click();
}
