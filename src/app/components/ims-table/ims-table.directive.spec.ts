import {ApplicationRef, ChangeDetectionStrategy, Component, signal} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {CdkVirtualScrollViewport, ScrollingModule} from '@angular/cdk/scrolling';
import {ImsExpansionPanel, ImsExpansionPanelBody} from '../ims-expansion-panel';
import {ImsGrid, ImsGridCell, ImsGridRow} from '../ims-grid';
import {ImsTableDirective, ImsTableVariation} from './ims-table.directive';
import {ImsTableRowDirective} from './ims-table-row.directive';

@Component({
    imports: [ImsTableDirective, ImsTableRowDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <button id="before" type="button">Before</button>
        <table ims-table class="ims-table" [imsTableInteractive]="interactive()" [imsTableZebra]="zebra()" [imsTableVariation]="variation()">
            <thead>
                <tr><th>Name</th><th>Action</th></tr>
            </thead>
            <tbody>
                @for (row of rows; track row) {
                    <tr
                        ims-table-row
                        [attr.data-row]="row"
                        [attr.aria-selected]="row === selected()"
                        (rowClick)="clicks.push(row + ':' + $event.type)"
                        (rowDblclick)="dblclicks.push(row + ':' + $event.type)"
                    >
                        <td class="name">{{ row }}</td>
                        <td>
                            <button type="button" class="action">Open</button>
                            @if (row === extraControlRow()) {
                                <a href="#extra" class="extra">More</a>
                            }
                        </td>
                    </tr>
                }
            </tbody>
        </table>
        <button id="after" type="button">After</button>
    `
})
class NativeTableHost {
    readonly interactive = signal(true);
    readonly zebra = signal(false);
    readonly variation = signal<ImsTableVariation>('default');
    readonly rows = ['a', 'b', 'c', 'd'];
    readonly selected = signal<string | null>(null);
    readonly extraControlRow = signal<string | null>(null);
    readonly clicks: string[] = [];
    readonly dblclicks: string[] = [];
}

@Component({
    imports: [ImsGrid, ImsGridCell, ImsGridRow, ImsTableDirective, ImsTableRowDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <ims-grid id="table" ims-table [imsTableInteractive]="interactive()" [imsTableVariation]="variation()">
            <ims-grid-header>
                <ims-grid-cell>Name</ims-grid-cell>
                <ims-grid-cell>Value</ims-grid-cell>
            </ims-grid-header>
            @for (row of rows; track row) {
                <ims-grid-row ims-table-row [attr.data-row]="row" (rowClick)="clicks.push(row)">
                    <ims-grid-cell>{{ row }}</ims-grid-cell>
                    <ims-grid-cell>
                        @if (row === 'a') {
                            <ims-grid-row data-row="nested">
                                <ims-grid-cell class="nested-cell">nested</ims-grid-cell>
                            </ims-grid-row>
                        }
                    </ims-grid-cell>
                </ims-grid-row>
            }
            <ims-grid-footer>
                <ims-grid-cell>Total</ims-grid-cell>
                <ims-grid-cell>3</ims-grid-cell>
            </ims-grid-footer>
        </ims-grid>

        <ims-grid id="layout">
            <ims-grid-row>
                <ims-grid-cell>Layout</ims-grid-cell>
            </ims-grid-row>
        </ims-grid>

        <ims-grid id="gapped" columnGap="8">
            <ims-grid-row>
                <ims-grid-cell>Gapped</ims-grid-cell>
            </ims-grid-row>
        </ims-grid>

        <ims-grid id="fixed" ims-table imsTableVariation="light">
            <ims-grid-header>
                <ims-grid-cell width="5rem">Id</ims-grid-cell>
                <ims-grid-cell width="8rem">Premium</ims-grid-cell>
            </ims-grid-header>
        </ims-grid>

        <ims-grid id="fixed-layout">
            <ims-grid-header>
                <ims-grid-cell width="5rem">Id</ims-grid-cell>
                <ims-grid-cell width="8rem">Premium</ims-grid-cell>
            </ims-grid-header>
        </ims-grid>

        <ims-grid id="min-width" ims-table>
            <ims-grid-header>
                <ims-grid-cell width="5rem">Id</ims-grid-cell>
                <ims-grid-cell minWidth="12rem">Name</ims-grid-cell>
            </ims-grid-header>
        </ims-grid>

        <ims-grid id="min-width-content" ims-table>
            <ims-grid-header>
                <ims-grid-cell width="5rem">Id</ims-grid-cell>
                <ims-grid-cell minWidth="12rem" maxWidth="max-content">Name</ims-grid-cell>
            </ims-grid-header>
        </ims-grid>

        <ims-grid id="blank-header" ims-table>
            <ims-grid-header>
                <ims-grid-cell width="5rem"></ims-grid-cell>
                <ims-grid-cell minWidth="12rem"></ims-grid-cell>
            </ims-grid-header>
        </ims-grid>
    `
})
class GridTableHost {
    readonly interactive = signal(false);
    readonly variation = signal<ImsTableVariation>('default');
    readonly rows = ['a', 'b', 'c'];
    readonly clicks: string[] = [];
}

@Component({
    imports: [ImsGrid, ImsGridCell, ImsGridRow, ImsTableDirective, ImsTableRowDirective, ScrollingModule],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <ims-grid ims-table imsTableInteractive>
            <ims-grid-header>
                <ims-grid-cell width="5rem">#</ims-grid-cell>
            </ims-grid-header>
            <cdk-virtual-scroll-viewport itemSize="32" minBufferPx="0" maxBufferPx="0">
                <ims-grid-row
                    [ims-table-row]="i"
                    *cdkVirtualFor="let item of items; let i = index"
                    [imsTableRowDisabled]="disabled()(item)"
                    [attr.data-row]="item"
                >
                    <ims-grid-cell>{{ item }}</ims-grid-cell>
                </ims-grid-row>
            </cdk-virtual-scroll-viewport>
            <ims-grid-footer>
                <ims-grid-cell>Total</ims-grid-cell>
            </ims-grid-footer>
        </ims-grid>
    `
})
class VirtualTableHost {
    readonly items = Array.from({length: 100}, (_, index) => index);
    readonly disabled = signal<(item: number) => boolean>(() => false);
}

@Component({
    imports: [ImsTableDirective, ImsTableRowDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <table ims-table [imsTableInteractive]="interactive()" [imsTableDisabled]="tableDisabled()" [(imsTableSelected)]="selected">
            <tbody>
                @for (name of rows; track name) {
                    <tr
                        ims-table-row
                        [imsTableRowValue]="name"
                        [imsTableRowDisabled]="disabledRows().includes(name)"
                        [attr.data-row]="name"
                        (rowClick)="events.push('click ' + name)"
                        (rowDblclick)="events.push('dblclick ' + name)"
                    >
                        <td class="name">{{ name }}</td>
                        <td><button type="button" class="action">Open</button></td>
                    </tr>
                }
            </tbody>
        </table>
    `
})
class DisabledTableHost {
    readonly interactive = signal(true);
    readonly tableDisabled = signal(false);
    readonly rows = ['a', 'b', 'c', 'd', 'e'];
    readonly disabledRows = signal<readonly string[]>(['a', 'c', 'e']);
    readonly selected = signal<string | null>(null);
    readonly events: string[] = [];
}

/** Rows written straight into the table's own view, one nested in the other. */
@Component({
    imports: [ImsGrid, ImsGridCell, ImsGridRow, ImsTableDirective, ImsTableRowDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <ims-grid ims-table imsTableInteractive>
            <ims-grid-row ims-table-row imsTableRowDisabled data-row="outer" (rowClick)="clicks.push('outer')">
                <ims-grid-cell>
                    <ims-grid-row ims-table-row data-row="inner" (rowClick)="clicks.push('inner')">
                        <ims-grid-cell class="inner-cell">inner</ims-grid-cell>
                    </ims-grid-row>
                </ims-grid-cell>
            </ims-grid-row>
        </ims-grid>
    `
})
class DisabledNestedHost {
    readonly clicks: string[] = [];
}

@Component({
    imports: [ImsTableDirective, ImsTableRowDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <table ims-table [imsTableInteractive]="interactive()">
            <tbody>
                @for (item of items(); track item) {
                    @if (item === marked()) {
                        <tr ims-table-row class="ims-selected" [attr.data-row]="item"><td class="name">{{ item }}</td></tr>
                    } @else {
                        <tr ims-table-row [attr.data-row]="item"><td class="name">{{ item }}</td></tr>
                    }
                }
            </tbody>
        </table>
    `
})
class UnboundTableHost {
    readonly interactive = signal(true);
    readonly items = signal<readonly string[]>(['a', 'b', 'c']);
    /** The row the template marks with the class itself. */
    readonly marked = signal<string | null>(null);
}

@Component({
    imports: [ImsTableDirective, ImsTableRowDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <table ims-table [imsTableInteractive]="interactive()" [(imsTableSelected)]="selected">
            <tbody>
                @for (item of items(); track $index) {
                    <tr
                        ims-table-row
                        [imsTableRowValue]="item.id"
                        [attr.data-row]="item.name"
                        (rowClick)="selectedOnClick.push(selected())"
                    >
                        <td class="name">{{ item.name }}</td>
                        <td><button type="button" class="action">Open</button></td>
                    </tr>
                }
            </tbody>
        </table>
    `
})
class SelectableTableHost {
    readonly interactive = signal(true);
    readonly selected = signal<number | null>(null);
    readonly items = signal<readonly {readonly id: number | null; readonly name: string}[]>([
        {id: 0, name: 'a'},
        {id: 1, name: 'b'},
        {id: null, name: 'new'}
    ]);
    /** What `selected` held each time `rowClick` fired. */
    readonly selectedOnClick: (number | null)[] = [];
}

@Component({
    imports: [ImsGrid, ImsGridCell, ImsGridRow, ImsTableDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <table ims-table [imsTableMinRows]="minRows()">
            <tbody>
                @for (item of items(); track item) {
                    <tr [attr.data-height]="rowHeight()">
                        <td><table><tbody><tr><td>nested</td></tr></tbody></table></td>
                    </tr>
                }
            </tbody>
        </table>

        <ims-grid ims-table rowGap="4" [imsTableMinRows]="minRows()">
            <ims-grid-header><ims-grid-cell>Name</ims-grid-cell></ims-grid-header>
            @for (item of items(); track item) {
                <ims-grid-row [attr.data-height]="rowHeight()">
                    <ims-grid-cell><ims-grid-row><ims-grid-cell>nested</ims-grid-cell></ims-grid-row></ims-grid-cell>
                </ims-grid-row>
            }
            <ims-grid-footer><ims-grid-cell>Total</ims-grid-cell></ims-grid-footer>
        </ims-grid>
    `
})
class MinRowsHost {
    readonly minRows = signal<number | null>(5);
    readonly items = signal<readonly string[]>(['a', 'b']);
    /** What `getBoundingClientRect()` is made to report for a row, which jsdom does not lay out. */
    readonly rowHeight = signal(40);
}

@Component({
    imports: [ImsGrid, ImsGridCell, ImsGridRow, ImsTableDirective, ScrollingModule],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <ims-grid ims-table imsTableMinRows="5">
            <cdk-virtual-scroll-viewport itemSize="32">
                <ims-grid-row *cdkVirtualFor="let item of items"><ims-grid-cell>{{ item }}</ims-grid-cell></ims-grid-row>
            </cdk-virtual-scroll-viewport>
        </ims-grid>
    `
})
class MinRowsVirtualHost {
    readonly items = ['a'];
}

@Component({
    imports: [ImsExpansionPanel, ImsExpansionPanelBody, ImsGrid, ImsGridCell, ImsGridRow, ImsTableDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <table ims-table imsTableMinRows="5">
            @for (item of items; track item) {
                <tbody ims-expansion-panel>
                    <tr><td>{{ item }}</td></tr>
                    <tr><td><ims-expansion-panel-body>body</ims-expansion-panel-body></td></tr>
                </tbody>
            }
        </table>

        <ims-grid ims-table imsTableMinRows="5">
            @for (item of items; track item) {
                <ims-expansion-panel>
                    <ims-grid-row><ims-grid-cell>{{ item }}</ims-grid-cell></ims-grid-row>
                    <ims-expansion-panel-body>body</ims-expansion-panel-body>
                </ims-expansion-panel>
            }
        </ims-grid>
    `
})
class MinRowsExpandableHost {
    readonly items = ['a', 'b'];
}

@Component({
    imports: [ImsGrid, ImsGridCell, ImsGridRow, ImsTableDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <table ims-table imsTableMinRows>
            <tbody><tr><td>a</td></tr></tbody>
        </table>

        <ims-grid ims-table imsTableMinRows>
            <ims-grid-row><ims-grid-cell>a</ims-grid-cell></ims-grid-row>
        </ims-grid>
    `
})
class MinRowsBareHost {}

/** Every variation but the default, which has no class of its own. */
/** What a header cell declares for its column. */
interface HeaderColumn {
    readonly width?: string | number;
    readonly minWidth?: string | number;
    readonly maxWidth?: string | number;
}

@Component({
    imports: [ImsGrid, ImsGridCell, ImsGridRow, ImsTableDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <ims-grid id="columns" ims-table>
            <ims-grid-header>
                @for (column of columns(); track $index) {
                    <ims-grid-cell [width]="column.width" [minWidth]="column.minWidth" [maxWidth]="column.maxWidth">
                        Title
                    </ims-grid-cell>
                }
            </ims-grid-header>
        </ims-grid>
    `
})
class ColumnWidthsHost {
    readonly columns = signal<readonly HeaderColumn[]>([]);
}

const VARIATIONS: readonly ImsTableVariation[] = ['dark', 'dark-gradient', 'light'];

describe('ImsTableDirective', () => {
    beforeAll(() => {
        // jsdom has no ResizeObserver; the virtual viewport only needs one to construct.
        globalThis.ResizeObserver ??= class {
            observe = () => undefined;
            unobserve = () => undefined;
            disconnect = () => undefined;
        } as unknown as typeof ResizeObserver;
    });

    afterEach(() => {
        document.getSelection()?.removeAllRanges();
    });

    describe('on a native table', () => {
        let fixture: ComponentFixture<NativeTableHost>;
        let host: NativeTableHost;

        beforeEach(async () => {
            await TestBed.configureTestingModule({imports: [NativeTableHost]}).compileComponents();
            fixture = TestBed.createComponent(NativeTableHost);
            host = fixture.componentInstance;
        });

        afterEach(() => fixture.destroy());

        it('adds ims-table-new beside the legacy ims-table class without replacing it', async () => {
            await settle(fixture);

            expect(table(fixture).classList).toContain('ims-table-new');
            expect(table(fixture).classList).toContain('ims-table');
        });

        it('keeps no room for missing rows without imsTableMinRows', async () => {
            await settle(fixture);

            expect(rows(fixture).length).toBe(4);
            expect(missingRoom(table(fixture))).toBeNull();
        });

        it('marks a zebra table only while zebra is on', async () => {
            await settle(fixture);
            expect(table(fixture).classList).not.toContain('ims-table-new--zebra');

            fixture.componentInstance.zebra.set(true);
            await settle(fixture);
            expect(table(fixture).classList).toContain('ims-table-new--zebra');
        });

        it('gives the default variation no class', async () => {
            await settle(fixture);

            expect(variationClasses(table(fixture))).toEqual([]);
        });

        it.each(VARIATIONS)('marks a %s table with that variation alone', async (variation) => {
            host.variation.set(variation);
            await settle(fixture);

            expect(variationClasses(table(fixture))).toEqual([`ims-table-new--${variation}`]);
        });

        it('replaces one variation with another, and drops it for the default', async () => {
            host.variation.set('dark-gradient');
            await settle(fixture);
            host.variation.set('light');
            await settle(fixture);
            expect(variationClasses(table(fixture))).toEqual(['ims-table-new--light']);

            host.variation.set('default');
            await settle(fixture);
            expect(variationClasses(table(fixture))).toEqual([]);
        });

        it('leaves a non-interactive table unfocusable, with its native role, and silent', async () => {
            host.interactive.set(false);
            await settle(fixture);

            expect(table(fixture).getAttribute('role')).toBeNull();
            expect(rows(fixture).map((row) => row.getAttribute('tabindex'))).toEqual([null, null, null, null]);

            cell(fixture, 'a').click();
            expect(host.clicks).toEqual([]);
        });

        it('makes an interactive table a grid with its first row as the only tab stop', async () => {
            await settle(fixture);

            expect(table(fixture).getAttribute('role')).toBe('grid');
            expect(rows(fixture).map((row) => row.getAttribute('tabindex'))).toEqual(['0', '-1', '-1', '-1']);
        });

        it('starts the tab stop on the selected row', async () => {
            host.selected.set('c');
            await settle(fixture);

            expect(rows(fixture).map((row) => row.getAttribute('tabindex'))).toEqual(['-1', '-1', '0', '-1']);
        });

        it('moves focus with the arrow keys, Home and End, and stops at either end', async () => {
            await settle(fixture);
            row(fixture, 'a').focus();

            pressKey('ArrowDown');
            expect(focusedRow()).toBe('b');

            pressKey('End');
            expect(focusedRow()).toBe('d');

            const pastEnd = pressKey('ArrowDown');
            expect(focusedRow()).toBe('d');
            expect(pastEnd.defaultPrevented).toBe(true);

            pressKey('Home');
            expect(focusedRow()).toBe('a');

            pressKey('ArrowUp');
            expect(focusedRow()).toBe('a');
        });

        it('moves the tab stop to the row that has focus', async () => {
            await settle(fixture);
            row(fixture, 'a').focus();

            pressKey('ArrowDown');
            pressKey('ArrowDown');

            expect(rows(fixture).map((row) => row.getAttribute('tabindex'))).toEqual(['-1', '-1', '0', '-1']);
        });

        it('emits rowClick for Space and rowDblclick for Enter, but not for a held key', async () => {
            await settle(fixture);
            row(fixture, 'b').focus();

            const space = pressKey(' ');
            pressKey('Enter');
            pressKey('Enter', {repeat: true});

            expect(space.defaultPrevented).toBe(true);
            expect(host.clicks).toEqual(['b:keydown']);
            expect(host.dblclicks).toEqual(['b:keydown']);
        });

        it('emits nothing for Ctrl+Enter or Cmd+Enter on the focused row', async () => {
            await settle(fixture);
            row(fixture, 'b').focus();

            pressKey('Enter', {ctrlKey: true});
            pressKey('Enter', {metaKey: true});

            expect(host.clicks).toEqual([]);
            expect(host.dblclicks).toEqual([]);
        });

        it('leaves selection to a template that binds aria-selected', async () => {
            await settle(fixture);

            cell(fixture, 'a').click();
            await settle(fixture);

            expect(host.clicks).toEqual(['a:click']);
            expect(ariaSelected(fixture)).toEqual(['false', 'false', 'false', 'false']);
            expect(selectedRows(fixture)).toEqual([]);
        });

        it('leaves keys pressed in a control inside the row to that control', async () => {
            await settle(fixture);
            const action = actionButton(fixture, 'a');
            action.focus();

            const arrow = pressKey('ArrowDown');
            pressKey(' ');

            expect(document.activeElement).toBe(action);
            expect(arrow.defaultPrevented).toBe(false);
            expect(host.clicks).toEqual([]);
        });

        it('emits rowClick for a click on the row, not for one on a control inside it', async () => {
            await settle(fixture);

            cell(fixture, 'a').click();
            actionButton(fixture, 'b').click();

            expect(host.clicks).toEqual(['a:click']);
        });

        it('does not emit rowClick when a click ends a drag that selected cell text', async () => {
            await settle(fixture);
            const range = document.createRange();
            range.selectNodeContents(cell(fixture, 'c'));
            document.getSelection()?.addRange(range);

            cell(fixture, 'c').click();

            expect(host.clicks).toEqual([]);
        });

        it('emits rowDblclick and keeps the second press from selecting a word', async () => {
            await settle(fixture);
            const secondPress = new MouseEvent('mousedown', {bubbles: true, cancelable: true, detail: 2});
            const pressOnControl = new MouseEvent('mousedown', {bubbles: true, cancelable: true, detail: 2});

            cell(fixture, 'b').dispatchEvent(secondPress);
            actionButton(fixture, 'b').dispatchEvent(pressOnControl);
            cell(fixture, 'b').dispatchEvent(new MouseEvent('dblclick', {bubbles: true, cancelable: true}));
            actionButton(fixture, 'c').dispatchEvent(new MouseEvent('dblclick', {bubbles: true, cancelable: true}));

            expect(secondPress.defaultPrevented).toBe(true);
            expect(pressOnControl.defaultPrevented).toBe(false);
            expect(host.dblclicks).toEqual(['b:dblclick']);
        });

        it('keeps only the tab stop row\'s controls in the tab order', async () => {
            await settle(fixture);

            expect(actionTabIndexes(fixture)).toEqual([null, '-1', '-1', '-1']);

            row(fixture, 'c').focus();

            expect(actionTabIndexes(fixture)).toEqual(['-1', '-1', null, '-1']);
        });

        it('takes a control added to another row later out of the tab order', async () => {
            await settle(fixture);

            host.extraControlRow.set('b');
            await settle(fixture);

            expect(row(fixture, 'b').querySelector('.extra')?.getAttribute('tabindex')).toBe('-1');
        });

        it('puts everything back when the table stops being interactive', async () => {
            await settle(fixture);

            host.interactive.set(false);
            await settle(fixture);

            expect(rows(fixture).map((row) => row.getAttribute('tabindex'))).toEqual([null, null, null, null]);
            expect(actionTabIndexes(fixture)).toEqual([null, null, null, null]);
            expect(table(fixture).querySelector('[data-ims-table-tabindex]')).toBeNull();
        });
    });

    describe('without selection bindings', () => {
        let fixture: ComponentFixture<UnboundTableHost>;
        let host: UnboundTableHost;

        beforeEach(async () => {
            await TestBed.configureTestingModule({imports: [UnboundTableHost]}).compileComponents();
            fixture = TestBed.createComponent(UnboundTableHost);
            host = fixture.componentInstance;
            document.body.append(fixture.nativeElement);
            await settle(fixture);
        });

        afterEach(() => fixture.destroy());

        it('marks the clicked row with ims-selected and aria-selected, one row at a time', async () => {
            expect(selectedRows(fixture)).toEqual([]);

            cell(fixture, 'a').click();
            await settle(fixture);
            cell(fixture, 'b').click();
            await settle(fixture);

            expect(selectedRows(fixture)).toEqual(['b']);
            expect(ariaSelected(fixture)).toEqual([null, 'true', null]);
        });

        it('marks the focused row for Space', async () => {
            row(fixture, 'c').focus();
            pressKey(' ');
            await settle(fixture);

            expect(selectedRows(fixture)).toEqual(['c']);
        });

        it('keeps the mark on the item when the rows are reordered', async () => {
            cell(fixture, 'a').click();
            host.items.set(['c', 'b', 'a']);
            await settle(fixture);

            expect(selectedRows(fixture)).toEqual(['a']);
        });

        it('marks nothing while the table is not interactive', async () => {
            host.interactive.set(false);
            await settle(fixture);

            cell(fixture, 'a').click();
            await settle(fixture);

            expect(selectedRows(fixture)).toEqual([]);
        });

        it('leaves an ims-selected written in the template in place', async () => {
            host.marked.set('c');
            await settle(fixture);

            cell(fixture, 'a').click();
            await settle(fixture);

            expect(selectedRows(fixture)).toEqual(['a', 'c']);
        });
    });

    describe('with imsTableSelected', () => {
        let fixture: ComponentFixture<SelectableTableHost>;
        let host: SelectableTableHost;

        beforeEach(async () => {
            await TestBed.configureTestingModule({imports: [SelectableTableHost]}).compileComponents();
            fixture = TestBed.createComponent(SelectableTableHost);
            host = fixture.componentInstance;
            document.body.append(fixture.nativeElement);
            await settle(fixture);
        });

        afterEach(() => fixture.destroy());

        it('selects the clicked row before rowClick, and keeps it on a second click', async () => {
            cell(fixture, 'b').click();
            await settle(fixture);
            expect(ariaSelected(fixture)).toEqual(['false', 'true', null]);

            cell(fixture, 'b').click();
            await settle(fixture);

            expect(host.selected()).toBe(1);
            expect(host.selectedOnClick).toEqual([1, 1]);
        });

        it('selects the focused row with Space, but not with the arrow keys', async () => {
            row(fixture, 'a').focus();

            pressKey('ArrowDown');
            expect(host.selected()).toBeNull();

            pressKey(' ');
            expect(host.selected()).toBe(1);
        });

        it('leaves the selection alone for a click on a control', async () => {
            host.selected.set(0);
            await settle(fixture);

            actionButton(fixture, 'b').click();
            await settle(fixture);

            expect(selectedRows(fixture)).toEqual(['a']);
            expect(host.selected()).toBe(0);
        });

        it('marks a clicked row that has no value, holding null, until a value is selected', async () => {
            host.selected.set(0);
            await settle(fixture);

            cell(fixture, 'new').click();
            await settle(fixture);
            expect(host.selected()).toBeNull();
            expect(selectedRows(fixture)).toEqual(['new']);

            host.selected.set(1);
            await settle(fixture);
            expect(selectedRows(fixture)).toEqual(['b']);
        });

        it('follows the bound value, and moves the tab stop to it', async () => {
            host.selected.set(1);
            await settle(fixture);
            expect(ariaSelected(fixture)).toEqual(['false', 'true', null]);
            expect(rows(fixture).map((element) => element.getAttribute('tabindex'))).toEqual(['-1', '0', '-1']);

            host.selected.set(null);
            await settle(fixture);
            expect(ariaSelected(fixture)).toEqual(['false', 'false', null]);
        });

        it('keeps the selection on the item when its row element shows another one', async () => {
            host.selected.set(0);
            await settle(fixture);

            // Tracked by index, so the row elements stay and their items swap.
            host.items.update(([first, second, ...rest]) => [second, first, ...rest]);
            await settle(fixture);

            expect(ariaSelected(fixture)).toEqual(['false', 'true', null]);
        });

        it('shows and changes no selection while the table is not interactive', async () => {
            host.selected.set(0);
            host.interactive.set(false);
            await settle(fixture);

            cell(fixture, 'b').click();

            expect(ariaSelected(fixture)).toEqual([null, null, null]);
            expect(host.selected()).toBe(0);
        });
    });

    describe('with disabled rows', () => {
        let fixture: ComponentFixture<DisabledTableHost>;
        let host: DisabledTableHost;

        beforeEach(async () => {
            await TestBed.configureTestingModule({imports: [DisabledTableHost]}).compileComponents();
            fixture = TestBed.createComponent(DisabledTableHost);
            host = fixture.componentInstance;
            document.body.append(fixture.nativeElement);
            await settle(fixture);
        });

        afterEach(() => fixture.destroy());

        it('marks a disabled row with its class and aria-disabled, and makes it no longer interactive', () => {
            expect(disabledRows(fixture)).toEqual(['a', 'c', 'e']);
            expect(rows(fixture).map((element) => element.getAttribute('aria-disabled'))).toEqual(['true', null, 'true', null, 'true']);
            expect(row(fixture, 'a').classList).not.toContain('ims-table-new__row--interactive');
            expect(row(fixture, 'b').classList).toContain('ims-table-new__row--interactive');
        });

        it('starts the tab stop on the first enabled row and leaves disabled ones unfocusable', () => {
            expect(rowTabIndexes(fixture)).toEqual([null, '0', null, '-1', null]);
        });

        it('passes over disabled rows with every navigation key', () => {
            row(fixture, 'b').focus();

            // Without layout a page is ten rows, so PageDown and PageUp aim at the disabled ends.
            const path = ['ArrowDown', 'ArrowUp', 'End', 'Home', 'PageDown', 'PageUp'].map((key) => {
                pressKey(key);
                return focusedRow();
            });

            expect(path).toEqual(['d', 'b', 'd', 'b', 'd', 'b']);
        });

        it('stays on the row, and still handles the key, when only disabled rows are left that way', () => {
            row(fixture, 'b').focus();
            expect(pressKey('ArrowUp').defaultPrevented).toBe(true);
            expect(focusedRow()).toBe('b');

            row(fixture, 'd').focus();
            expect(pressKey('ArrowDown').defaultPrevented).toBe(true);
            expect(focusedRow()).toBe('d');
        });

        it('selects and emits nothing for a click or double-click on a disabled row', async () => {
            cell(fixture, 'a').click();
            cell(fixture, 'a').dispatchEvent(new MouseEvent('dblclick', {bubbles: true}));
            await settle(fixture);

            expect(host.events).toEqual([]);
            expect(host.selected()).toBeNull();

            cell(fixture, 'b').click();
            await settle(fixture);

            expect(host.events).toEqual(['click b']);
            expect(host.selected()).toBe('b');
        });

        it('keeps the controls of a disabled row in the tab order', () => {
            expect(actionTabIndexes(fixture)).toEqual([null, null, null, '-1', null]);
        });

        it('keeps a selected row selected when it is disabled', async () => {
            host.selected.set('b');
            host.disabledRows.set(['b']);
            await settle(fixture);

            expect(selectedRows(fixture)).toEqual(['b']);
            expect(row(fixture, 'b').getAttribute('aria-selected')).toBe('true');
            expect(host.selected()).toBe('b');
            // Tab enters at the first enabled row rather than at the selected one.
            expect(rowTabIndexes(fixture)).toEqual(['0', null, '-1', '-1', '-1']);
        });

        it('hands focus to the nearest enabled row, the next one first, when the focused row is disabled', async () => {
            row(fixture, 'b').focus();
            host.disabledRows.set(['a', 'b', 'c']);
            await settle(fixture);
            expect(focusedRow()).toBe('d');

            host.disabledRows.set(['a', 'c', 'd', 'e']);
            await settle(fixture);
            expect(focusedRow()).toBe('b');
        });

        it('does not take focus when the active row is disabled while focus is elsewhere', async () => {
            row(fixture, 'b').focus();
            row(fixture, 'b').blur();
            host.disabledRows.set(['a', 'b', 'c']);
            await settle(fixture);

            expect(document.activeElement).toBe(document.body);
            expect(rowTabIndexes(fixture)).toEqual([null, null, null, '0', '-1']);
        });

        it('disables every row with imsTableDisabled, and enables them again', async () => {
            host.tableDisabled.set(true);
            await settle(fixture);

            expect(table(fixture).classList).toContain('ims-table-new--disabled');
            expect(table(fixture).getAttribute('aria-disabled')).toBe('true');
            expect(disabledRows(fixture)).toEqual(host.rows);
            expect(rowTabIndexes(fixture)).toEqual([null, null, null, null, null]);
            cell(fixture, 'b').click();
            expect(host.events).toEqual([]);

            host.tableDisabled.set(false);
            await settle(fixture);

            expect(table(fixture).hasAttribute('aria-disabled')).toBe(false);
            expect(disabledRows(fixture)).toEqual(['a', 'c', 'e']);
            expect(rowTabIndexes(fixture)).toEqual([null, '0', null, '-1', null]);
        });

        it('disables rows in a table that is not interactive, without aria-disabled on the table', async () => {
            host.interactive.set(false);
            await settle(fixture);
            expect(disabledRows(fixture)).toEqual(['a', 'c', 'e']);

            host.tableDisabled.set(true);
            await settle(fixture);

            expect(disabledRows(fixture)).toEqual(host.rows);
            expect(row(fixture, 'b').getAttribute('aria-disabled')).toBe('true');
            expect(table(fixture).hasAttribute('aria-disabled')).toBe(false);
        });
    });

    describe('with rows written straight into its view', () => {
        let fixture: ComponentFixture<DisabledNestedHost>;

        beforeEach(async () => {
            await TestBed.configureTestingModule({imports: [DisabledNestedHost]}).compileComponents();
            fixture = TestBed.createComponent(DisabledNestedHost);
            await settle(fixture);
        });

        it('leaves a row nested in a disabled one enabled', async () => {
            (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.inner-cell')?.click();
            await settle(fixture);

            expect(fixture.componentInstance.clicks).toEqual(['inner']);
            expect(disabledRows(fixture)).toEqual(['outer']);
            expect(gridRow(fixture, 'outer').hasAttribute('tabindex')).toBe(false);
            expect(gridRow(fixture, 'inner').getAttribute('tabindex')).toBe('0');
            fixture.destroy();
        });

        it('is destroyed without an error', () => {
            expect(() => fixture.destroy()).not.toThrow();
        });
    });

    describe('with imsTableMinRows', () => {
        let fixture: ComponentFixture<MinRowsHost>;
        let host: MinRowsHost;
        /** What to call for each observer that is watching a row. */
        let resizeCallbacks: Set<() => void>;

        /** A browser reports the size of a row once when it starts being observed, then on every change. */
        const reportRowSizes = (): void => resizeCallbacks.forEach((callback) => callback());

        beforeEach(async () => {
            resizeCallbacks = new Set();
            vi.stubGlobal('ResizeObserver', class {
                constructor(private readonly callback: () => void) {}

                observe = () => resizeCallbacks.add(this.callback);
                unobserve = () => undefined;
                disconnect = () => resizeCallbacks.delete(this.callback);
            });
            vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
                return new DOMRect(0, 0, 100, Number(this.dataset['height'] ?? 0));
            });
            await TestBed.configureTestingModule({imports: [MinRowsHost, MinRowsVirtualHost]}).compileComponents();
            fixture = TestBed.createComponent(MinRowsHost);
            host = fixture.componentInstance;
        });

        afterEach(() => {
            fixture.destroy();
            vi.restoreAllMocks();
            vi.unstubAllGlobals();
        });

        it('keeps room for the missing rows, at the height of those showing', async () => {
            await settle(fixture);
            reportRowSizes();

            // Nested rows, the header and the footer are not rows of the list.
            expect(missingRoom(table(fixture))).toBe('calc(3 * 40px + 0px)');
            // Three missing rows have two gaps between them.
            expect(missingRoom(minRowsGrid(fixture))).toBe('calc(3 * 40px + 8px)');
        });

        it('follows the rows as they come and go', async () => {
            await settle(fixture);

            host.items.set(['a', 'b', 'c', 'd']);
            await settle(fixture);
            expect(missingRoom(table(fixture))).toBe('calc(1 * 40px + 0px)');
            expect(missingRoom(minRowsGrid(fixture))).toBe('calc(1 * 40px + 0px)');

            host.items.set(['a', 'b', 'c', 'd', 'e', 'f']);
            await settle(fixture);
            expect(missingRoom(table(fixture))).toBeNull();
            expect(missingRoom(minRowsGrid(fixture))).toBeNull();
        });

        it('remembers the row height once every row is gone', async () => {
            await settle(fixture);
            reportRowSizes();
            host.items.set([]);
            await settle(fixture);

            expect(missingRoom(table(fixture))).toBe('calc(5 * 40px + 0px)');
        });

        it('takes the stylesheet\'s row height before there is a row to measure', async () => {
            host.items.set([]);
            await settle(fixture);

            expect(missingRoom(table(fixture))).toBe('calc(5 * var(--ims-table-row-height) + 0px)');
        });

        it('measures again when a row changes size, as when a closed panel opens', async () => {
            host.rowHeight.set(0);
            await settle(fixture);
            expect(missingRoom(table(fixture))).toBe('calc(3 * var(--ims-table-row-height) + 0px)');

            host.rowHeight.set(48);
            await settle(fixture);
            reportRowSizes();
            expect(missingRoom(table(fixture))).toBe('calc(3 * 48px + 0px)');
        });

        it('follows a new number of rows, and keeps no room for 0', async () => {
            await settle(fixture);
            host.minRows.set(10);
            await settle(fixture);
            expect(missingRoom(table(fixture))).toBe('calc(8 * 40px + 0px)');

            host.minRows.set(0);
            await settle(fixture);
            expect(missingRoom(table(fixture))).toBeNull();
            expect(table(fixture).style.getPropertyValue('--ims-table-missing-rows-height')).toBe('');
        });

        it('keeps room for the default number of rows when bound to null', async () => {
            host.minRows.set(null);
            await settle(fixture);
            reportRowSizes();

            expect(missingRoom(table(fixture))).toBe('calc(8 * 40px + 0px)');
        });

        it('keeps room for 10 rows, the default page size of ims-pagination, with no value', async () => {
            const bareFixture = TestBed.createComponent(MinRowsBareHost);
            await settle(bareFixture);

            expect(missingRoom(table(bareFixture))).toBe('calc(9 * var(--ims-table-row-height) + 0px)');
            expect(missingRoom(minRowsGrid(bareFixture))).toBe('calc(9 * var(--ims-table-row-height) + 0px)');
            bareFixture.destroy();
        });

        it('counts an expandable row once, without its body', async () => {
            const expandableFixture = TestBed.createComponent(MinRowsExpandableHost);
            await settle(expandableFixture);

            expect(missingRoom(table(expandableFixture))).toBe('calc(3 * var(--ims-table-row-height) + 0px)');
            expect(missingRoom(minRowsGrid(expandableFixture))).toBe('calc(3 * var(--ims-table-row-height) + 0px)');
            expandableFixture.destroy();
        });

        it('keeps no room around a virtual viewport', async () => {
            const virtualFixture = TestBed.createComponent(MinRowsVirtualHost);
            await settle(virtualFixture);

            expect(missingRoom(minRowsGrid(virtualFixture))).toBeNull();
            virtualFixture.destroy();
        });
    });

    describe('on an ims-grid', () => {
        let fixture: ComponentFixture<GridTableHost>;
        let host: GridTableHost;

        beforeEach(async () => {
            await TestBed.configureTestingModule({imports: [GridTableHost]}).compileComponents();
            fixture = TestBed.createComponent(GridTableHost);
            host = fixture.componentInstance;
        });

        afterEach(() => fixture.destroy());

        it('gives a table grid table roles and a layout grid none', async () => {
            await settle(fixture);
            const grid = gridById(fixture, 'table');
            const layout = gridById(fixture, 'layout');

            expect(grid.getAttribute('role')).toBe('table');
            expect(grid.querySelector('ims-grid-header')?.getAttribute('role')).toBe('row');
            expect(grid.querySelector('ims-grid-header ims-grid-cell')?.getAttribute('role')).toBe('columnheader');
            expect(gridRow(fixture, 'b').getAttribute('role')).toBe('row');
            expect(gridRow(fixture, 'b').querySelector('ims-grid-cell')?.getAttribute('role')).toBe('cell');

            expect(layout.getAttribute('role')).toBeNull();
            expect(layout.querySelector('ims-grid-row')?.getAttribute('role')).toBeNull();
            expect(layout.querySelector('ims-grid-cell')?.getAttribute('role')).toBeNull();
        });

        it('switches to grid roles when interactive', async () => {
            host.interactive.set(true);
            await settle(fixture);

            expect(gridById(fixture, 'table').getAttribute('role')).toBe('grid');
            expect(gridRow(fixture, 'b').querySelector('ims-grid-cell')?.getAttribute('role')).toBe('gridcell');
        });

        it.each(VARIATIONS)('marks a %s grid with that variation alone', async (variation) => {
            await settle(fixture);
            expect(variationClasses(gridById(fixture, 'table'))).toEqual([]);

            host.variation.set(variation);
            await settle(fixture);
            expect(variationClasses(gridById(fixture, 'table'))).toEqual([`ims-table-new--${variation}`]);
        });

        it('takes a variation written as a plain attribute', async () => {
            await settle(fixture);

            expect(variationClasses(gridById(fixture, 'fixed'))).toEqual(['ims-table-new--light']);
        });

        it('leaves the column gutter to the stylesheet unless columnGap is set', async () => {
            await settle(fixture);

            expect(gridById(fixture, 'layout').style.getPropertyValue('--ims-grid-column-gap')).toBe('');
            expect(gridById(fixture, 'gapped').style.getPropertyValue('--ims-grid-column-gap')).toBe('8px');
        });

        it('fills leftover width with the end rail only on a table whose columns cannot grow', async () => {
            await settle(fixture);
            const template = (id: string) => gridById(fixture, id).style.getPropertyValue('--ims-grid-template');

            expect(template('fixed')).toMatch(/minmax\(var\(--ims-grid-offset-end\), 1fr\)$/);
            expect(template('fixed-layout')).toMatch(/ var\(--ims-grid-offset-end\)$/);
            expect(template('table')).toMatch(/ var\(--ims-grid-offset-end\)$/);
        });

        it('grows a column with only a minWidth into the leftover width, unless maxWidth stops it', async () => {
            await settle(fixture);
            const template = (id: string) => gridById(fixture, id).style.getPropertyValue('--ims-grid-template');

            expect(template('min-width')).toMatch(/ minmax\(12rem, 1fr\) var\(--ims-grid-offset-end\)$/);
            expect(template('min-width-content'))
                .toMatch(/ minmax\(12rem, max-content\) minmax\(var\(--ims-grid-offset-end\), 1fr\)$/);
        });

        it('sizes the columns from header cells that are empty', async () => {
            await settle(fixture);

            expect(gridById(fixture, 'blank-header').style.getPropertyValue('--ims-grid-template'))
                .toContain(' 5rem var(--ims-grid-column-gap) minmax(12rem, 1fr) ');
        });

        it('navigates grid rows with the keyboard', async () => {
            host.interactive.set(true);
            await settle(fixture);
            gridRow(fixture, 'a').focus();

            pressKey('ArrowDown');

            expect(focusedRow()).toBe('b');
        });

        it('gives the footer row semantics and keeps it off the keyboard path', async () => {
            host.interactive.set(true);
            await settle(fixture);
            const footer = gridById(fixture, 'table').querySelector('ims-grid-footer') as HTMLElement;

            expect(footer.getAttribute('role')).toBe('row');
            expect(footer.querySelector('ims-grid-cell')?.getAttribute('role')).toBe('gridcell');
            expect(footer.hasAttribute('tabindex')).toBe(false);

            gridRow(fixture, 'a').focus();
            pressKey('End');

            expect(focusedRow()).toBe('c');
        });

        it('gives a click in a nested row to that row, not to its parent', async () => {
            host.interactive.set(true);
            await settle(fixture);

            (fixture.nativeElement.querySelector('.nested-cell') as HTMLElement).click();
            (gridRow(fixture, 'b').querySelector('ims-grid-cell') as HTMLElement).click();

            expect(host.clicks).toEqual(['b']);
        });
    });

    describe('with widths bounded by minWidth and maxWidth', () => {
        let fixture: ComponentFixture<ColumnWidthsHost>;

        beforeEach(async () => {
            await TestBed.configureTestingModule({imports: [ColumnWidthsHost]}).compileComponents();
            fixture = TestBed.createComponent(ColumnWidthsHost);
        });

        afterEach(() => fixture.destroy());

        /** The grid's template for `columns`, with the rails and the gutter by their short names. */
        async function template(columns: readonly HeaderColumn[], property = '--ims-grid-template'): Promise<string> {
            fixture.componentInstance.columns.set(columns);
            await settle(fixture);
            return gridById(fixture, 'columns').style.getPropertyValue(property)
                                               .replaceAll('var(--ims-grid-offset-start)', 'start')
                                               .replaceAll('var(--ims-grid-offset-end)', 'end')
                                               .replaceAll('var(--ims-grid-column-gap)', 'gap')
                                               .replaceAll('var(--ims-grid-scrollbar-gutter)', 'scrollbar');
        }

        // jsdom lays nothing out, so these check the track each header cell asks for.
        it.each<[string, HeaderColumn, string]>([
            ['caps a length', {width: '20rem', maxWidth: '10%'}, 'min(20rem, 10%)'],
            ['raises a length to its minimum', {width: '5%', minWidth: '10rem'}, 'max(10rem, 5%)'],
            [
                'lets the minimum win over a smaller maximum',
                {width: '20rem', minWidth: '15rem', maxWidth: '10rem'},
                'max(15rem, min(20rem, 10rem))'
            ],
            ['reads numbers as pixels', {width: 200, maxWidth: 120}, 'min(200px, 120px)'],
            ['keeps a length whose maximum is a keyword', {width: '20rem', maxWidth: 'max-content'}, '20rem'],
            ['gives an fr width its minimum', {width: '2fr', minWidth: '20rem'}, 'minmax(20rem, 2fr)'],
            ['stops an fr width at its content', {width: '1fr', maxWidth: 'max-content'}, 'minmax(auto, max-content)'],
            ['stops at the content without a width', {maxWidth: 'max-content'}, 'minmax(auto, max-content)'],
            ['fits the content up to a maximum', {maxWidth: '50%'}, 'fit-content(50%)'],
            ['leaves a track function alone', {width: 'minmax(5rem, 1fr)', maxWidth: '50%'}, 'minmax(5rem, 1fr)']
        ])('%s', async (_, column, track) => {
            expect(await template([column, {width: '1fr'}])).toBe(`start ${track} gap 1fr end`);
        });

        it('caps an fr column at the smaller of its maximum and its share', async () => {
            expect(await template([{width: '1fr', maxWidth: '50%'}, {width: '2fr'}, {width: '5rem'}])).toBe(
                'start minmax(auto, min(50%, calc((100% - start - end - gap * 2 - 5rem) * 1 / 3))) gap 2fr gap 5rem end'
            );
        });

        it('keeps the minimum of a capped fr column', async () => {
            expect(await template([{width: '1fr', minWidth: '8rem', maxWidth: '50%'}, {width: '1fr'}]))
                .toContain('start minmax(8rem, min(50%, ');
        });

        it('gives a capped fr column what another one leaves at its own maximum', async () => {
            expect(await template([{width: '1fr', maxWidth: '60%'}, {width: '1fr', maxWidth: '20%'}])).toContain(
                'start minmax(auto, min(60%, max('
                + 'calc((100% - start - end - gap * 1) * 1 / 2), '
                + 'calc((100% - start - end - gap * 1 - 20%) * 1 / 1)))) '
            );
        });

        it('takes the minimum of another fr column out of the share', async () => {
            expect(await template([{width: '1fr', maxWidth: '60%'}, {minWidth: '12rem'}])).toContain(
                'start minmax(auto, min(60%, min('
                + 'calc((100% - start - end - gap * 1) * 1 / 2), '
                + 'calc((100% - start - end - gap * 1 - 12rem) * 1 / 1)))) '
            );
        });

        it('leaves a keyword minimum out of the share, where it would not be valid', async () => {
            expect(await template([{width: '1fr', maxWidth: '50%'}, {width: '1fr', minWidth: 'max-content'}])).toBe(
                'start minmax(auto, min(50%, calc((100% - start - end - gap * 1) * 1 / 2))) gap minmax(max-content, 1fr) end'
            );
        });

        it('fills the frame with the end rail when every column is capped', async () => {
            expect(await template([{width: '1fr', maxWidth: '50%'}, {width: '5rem'}])).toMatch(/ gap 5rem minmax\(end, 1fr\)$/);
        });

        it('takes the scrollbar of a virtual viewport out of percentages once', async () => {
            const columns = [{width: '1fr', maxWidth: '50%'}, {width: '1fr'}];

            expect(await template(columns, '--ims-grid-host-template')).toBe(
                'start minmax(auto, min(calc(50% - scrollbar * 50 / 100), '
                + 'calc((calc(100% - scrollbar * 100 / 100) - start - end - gap * 1) * 1 / 2))) '
                + 'gap 1fr calc(end + scrollbar)'
            );
        });
    });

    describe('with a virtual viewport', () => {
        let fixture: ComponentFixture<VirtualTableHost>;
        let scrollOffset: number;

        beforeEach(async () => {
            scrollOffset = 0;
            // jsdom lays nothing out: the viewport's height and scroll position are supplied here.
            vi.spyOn(CdkVirtualScrollViewport.prototype, 'getViewportSize').mockReturnValue(96);
            vi.spyOn(CdkVirtualScrollViewport.prototype, 'measureScrollOffset').mockImplementation(() => scrollOffset);
            vi.spyOn(CdkVirtualScrollViewport.prototype, 'scrollToIndex').mockImplementation((index: number) => {
                scrollOffset = index * 32;
            });

            await TestBed.configureTestingModule({imports: [VirtualTableHost]}).compileComponents();
            fixture = TestBed.createComponent(VirtualTableHost);
            await settle(fixture);
        });

        afterEach(() => {
            fixture.destroy();
            vi.restoreAllMocks();
        });

        it('renders a window of the rows and says where each sits in the whole list', () => {
            const grid = fixture.nativeElement.querySelector('ims-grid') as HTMLElement;
            const rendered = Array.from(grid.querySelectorAll<HTMLElement>('ims-grid-row'));

            expect(rendered.map((row) => row.dataset['row'])).toEqual(['0', '1', '2']);
            expect(grid.getAttribute('aria-rowcount')).toBe('102');
            expect(rendered.map((row) => row.getAttribute('aria-rowindex'))).toEqual(['2', '3', '4']);
            expect(grid.querySelector('ims-grid-footer')?.getAttribute('aria-rowindex')).toBe('102');
        });

        it('marks rows by the parity of their bound item index', () => {
            const rendered = Array.from(
                (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('ims-grid-row')
            );

            expect(rendered.map((row) => row.classList.contains('ims-table-new__row--alternate'))).toEqual([false, true, false]);
        });

        it('scrolls to a row outside the rendered window and focuses it once rendered', async () => {
            gridRow(fixture, '0').focus();

            pressKey('End');
            await settle(fixture);

            expect(CdkVirtualScrollViewport.prototype.scrollToIndex).toHaveBeenCalledWith(99);
            expect(focusedRow()).toBe('99');
            expect(document.activeElement?.getAttribute('aria-rowindex')).toBe('101');
            expect(document.activeElement?.getAttribute('tabindex')).toBe('0');
        });

        it('keeps the selected mark on its item when row elements are reused', async () => {
            gridRow(fixture, '0').querySelector<HTMLElement>('ims-grid-cell')?.click();
            await settle(fixture);
            expect(selectedRows(fixture)).toEqual(['0']);

            gridRow(fixture, '0').focus();
            pressKey('End');
            await settle(fixture);
            expect(selectedRows(fixture)).toEqual([]);

            pressKey('Home');
            await settle(fixture);
            expect(selectedRows(fixture)).toEqual(['0']);
        });

        it('keeps the active row by index when its element is reused for another item', async () => {
            gridRow(fixture, '0').focus();
            pressKey('End');
            await settle(fixture);

            pressKey('Home');
            await settle(fixture);

            expect(focusedRow()).toBe('0');
            const grid = fixture.nativeElement.querySelector('ims-grid') as HTMLElement;
            expect(grid.querySelectorAll('ims-grid-row[tabindex="0"]').length).toBe(1);
        });

        it('goes on through several windows of disabled rows, in either direction', async () => {
            fixture.componentInstance.disabled.set((item) => item >= 1 && item <= 20);
            await settle(fixture);
            gridRow(fixture, '0').focus();

            pressKey('ArrowDown');
            await settleUntilFocused(fixture, '21');
            expect(focusedRow()).toBe('21');

            pressKey('ArrowUp');
            await settleUntilFocused(fixture, '0');
            expect(focusedRow()).toBe('0');
        });

        it('turns back to the last enabled row when the rows at the end are disabled', async () => {
            fixture.componentInstance.disabled.set((item) => item > 90);
            await settle(fixture);
            gridRow(fixture, '0').focus();

            pressKey('End');
            await settleUntilFocused(fixture, '90');

            expect(focusedRow()).toBe('90');
            expect(document.activeElement?.getAttribute('tabindex')).toBe('0');
        });
    });
});

/** Runs change detection and render hooks until the fixture settles, the way the browser would. */
async function settle(fixture: ComponentFixture<unknown>): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    TestBed.inject(ApplicationRef).tick();
    await fixture.whenStable();
    fixture.detectChanges();
}

/** Settles until the row has focus, for a move that takes a render per window it crosses. Gives up after 30. */
async function settleUntilFocused(fixture: ComponentFixture<unknown>, name: string): Promise<void> {
    for (let attempt = 0; attempt < 30 && focusedRow() !== name; attempt += 1) {
        await settle(fixture);
    }
}

function pressKey(key: string, init: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true, ...init});
    (document.activeElement ?? document.body).dispatchEvent(event);
    return event;
}

function focusedRow(): string | undefined {
    return (document.activeElement as HTMLElement | null)?.dataset['row'];
}

function table(fixture: ComponentFixture<unknown>): HTMLTableElement {
    return fixture.nativeElement.querySelector('table');
}

function rows(fixture: ComponentFixture<unknown>): HTMLElement[] {
    return Array.from(table(fixture).querySelectorAll<HTMLElement>('tbody > tr'));
}

/** Names of the rows that carry `ims-selected`. */
function selectedRows(fixture: ComponentFixture<unknown>): (string | undefined)[] {
    return Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.ims-selected'),
        (element) => element.dataset['row']
    );
}

/** Names of the rows that look disabled. */
function disabledRows(fixture: ComponentFixture<unknown>): (string | undefined)[] {
    return Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.ims-table-new__row--disabled'),
        (element) => element.dataset['row']
    );
}

function rowTabIndexes(fixture: ComponentFixture<unknown>): (string | null)[] {
    return rows(fixture).map((element) => element.getAttribute('tabindex'));
}

function ariaSelected(fixture: ComponentFixture<unknown>): (string | null)[] {
    return rows(fixture).map((element) => element.getAttribute('aria-selected'));
}

function row(fixture: ComponentFixture<unknown>, name: string): HTMLElement {
    return table(fixture).querySelector(`tr[data-row="${name}"]`) as HTMLElement;
}

function cell(fixture: ComponentFixture<unknown>, name: string): HTMLElement {
    return row(fixture, name).querySelector('.name') as HTMLElement;
}

function actionButton(fixture: ComponentFixture<unknown>, name: string): HTMLButtonElement {
    return row(fixture, name).querySelector('.action') as HTMLButtonElement;
}

function actionTabIndexes(fixture: ComponentFixture<unknown>): (string | null)[] {
    return rows(fixture).map((row) => row.querySelector('.action')?.getAttribute('tabindex') ?? null);
}

/** The variation classes on a table, whichever they are. */
function variationClasses(element: HTMLElement): string[] {
    return VARIATIONS.map((variation) => `ims-table-new--${variation}`).filter((name) =>
        element.classList.contains(name)
    );
}

function minRowsGrid(fixture: ComponentFixture<unknown>): HTMLElement {
    return fixture.nativeElement.querySelector('ims-grid');
}

/** The room a table keeps for rows it does not have, or `null` when it keeps none. */
function missingRoom(element: HTMLElement): string | null {
    return element.classList.contains('ims-table-new--short')
        ? element.style.getPropertyValue('--ims-table-missing-rows-height')
        : null;
}

function gridById(fixture: ComponentFixture<unknown>, id: string): HTMLElement {
    return fixture.nativeElement.querySelector(`ims-grid#${id}`);
}

function gridRow(fixture: ComponentFixture<unknown>, name: string): HTMLElement {
    return fixture.nativeElement.querySelector(`ims-grid-row[data-row="${name}"]`);
}
