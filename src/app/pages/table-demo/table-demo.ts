import {ChangeDetectionStrategy, Component, computed, signal} from '@angular/core';
import {DatePipe, DecimalPipe} from '@angular/common';
import {ScrollingModule} from '@angular/cdk/scrolling';
import {FormArray, FormControl, FormGroup, ReactiveFormsModule} from '@angular/forms';
import {ImsButton, ImsButtonIcon} from '../../components/ims-button';
import {ImsGrid, ImsGridCell, ImsGridRow, ImsGridSortDirective, ImsGridSortHeader} from '../../components/ims-grid';
import {ImsIcon} from '../../components/ims-icon';
import {ImsRadio, ImsRadioGroup, type ImsRadioGroupValue} from '../../components/ims-radio';
import {
    ImsTableDirective,
    ImsTableRowDirective,
    ImsTableRowTrigger,
    ImsTableVariation
} from '../../components/ims-table';
import {ImsInputDirective} from '../../ims-input.directive';
import {ImsViewportFillHeightDirective} from '../../ims-viewport-fill-height.directive';

type DemoPolicyStatus = 'active' | 'pending' | 'cancelled';

interface DemoPolicy {
    readonly id: number;
    readonly policyNumber: string;
    readonly customerName: string;
    readonly status: DemoPolicyStatus;
    readonly validUntil: Date;
    readonly premium: number;
}

const CUSTOMER_NAMES = [
    'דנה כהן',
    'יוסי לוי',
    'מיכל אברהם',
    'אורי פרץ',
    'נועה מזרחי',
    'אבי שושן',
    'שרה ביטון',
    'עומר דהן',
    'רונית אזולאי',
    'גיל פרידמן'
];

/** Deterministic rows, so the page reads the same on every load. */
/** One editable row of the FormArray example. */
function createPolicyRow(policy: Pick<DemoPolicy, 'policyNumber' | 'customerName' | 'premium'>) {
    return new FormGroup({
        policyNumber: new FormControl(policy.policyNumber, {nonNullable: true}),
        customerName: new FormControl(policy.customerName, {nonNullable: true}),
        premium: new FormControl(policy.premium, {nonNullable: true})
    });
}

type PolicyRow = ReturnType<typeof createPolicyRow>;

function createPolicies(count: number): DemoPolicy[] {
    return Array.from({length: count}, (_, index) => ({
        id: index + 1,
        policyNumber: `40-${String(118 + (index % 7) * 31).padStart(3, '0')}-${String(2231 + index * 457).slice(-4)}`,
        customerName: CUSTOMER_NAMES[index % CUSTOMER_NAMES.length],
        status: index % 7 === 3 ? 'cancelled' : index % 5 === 2 ? 'pending' : 'active',
        validUntil: new Date(Date.UTC(2026 + (index % 3), (index * 5) % 12, 1 + ((index * 11) % 28))),
        premium: 480 + ((index * 173) % 1900) + (index % 4) * 0.25
    }));
}

@Component({
    selector: 'app-table-demo',
    imports: [
        DatePipe,
        DecimalPipe,
        ReactiveFormsModule,
        ScrollingModule,
        ImsButton,
        ImsButtonIcon,
        ImsGrid,
        ImsGridCell,
        ImsGridRow,
        ImsGridSortDirective,
        ImsGridSortHeader,
        ImsIcon,
        ImsInputDirective,
        ImsRadio,
        ImsRadioGroup,
        ImsTableDirective,
        ImsTableRowDirective,
        ImsViewportFillHeightDirective
    ],
    templateUrl: './table-demo.html',
    styleUrl: './table-demo.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class TableDemo {
    readonly statusLabels: Readonly<Record<DemoPolicyStatus, string>> = {
        active: 'פעילה',
        pending: 'ממתינה',
        cancelled: 'בוטלה'
    };

    readonly policies = createPolicies(8);
    /** The header background example. */
    readonly headerDemoPolicies = this.policies.slice(0, 3);
    /** The FormArray example: rows sorted as controls, edited in place. */
    readonly policyRows = new FormArray(createPolicies(5).map(createPolicyRow));
    readonly manyPolicies = createPolicies(2000);
    readonly totalPremium = sumPremiums(this.policies);
    readonly manyTotalPremium = sumPremiums(this.manyPolicies);

    /** Editable rows for the FormArray sort demo. */
    readonly policyForms = new FormArray(this.policies.slice(0, 5).map((policy) => createPolicyForm(policy)));
    private nextFormPolicyId = 100;

    /** The row the color picker paints, and the cell that shows a cell-only fill. */
    readonly highlightedRowId = 2;
    readonly highlightedCellRowId = 6;
    readonly customFill = signal('#FFE0B2');
    readonly zebra = signal(true);

    /** The look every table on the page takes. */
    readonly variations: readonly {readonly value: ImsTableVariation; readonly label: string}[] = [
        {value: 'default', label: 'ברירת מחדל'},
        {value: 'dark', label: 'כהה'},
        {value: 'dark-gradient', label: 'כהה מדורג'},
        {value: 'light', label: 'בהיר'}
    ];
    readonly variation = signal<ImsTableVariation>('default');

    readonly nativeSelectedId = signal<number | null>(null);
    readonly nativeOpenedId = signal<number | null>(null);
    readonly gridSelectedId = signal<number | null>(3);
    readonly gridOpenedId = signal<number | null>(null);
    readonly virtualSelectedId = signal<number | null>(null);
    readonly virtualOpenedId = signal<number | null>(null);
    /** The virtual row marked as selected by class rather than by `aria-selected`. */
    readonly virtualMarkedId = 3;

    /** The resizable example: the container's height, in px, dragged by the handle under it. */
    readonly resizableMinHeight = 128;
    readonly resizableMaxHeight = 704;
    readonly resizableHeight = signal(320);
    /** Pointer position and height when the drag began, or `null` when not dragging. */
    private resizeStart: {readonly pointerY: number; readonly height: number} | null = null;

    readonly events = signal<readonly string[]>([]);
    readonly latestEvents = computed(() => this.events().slice(0, 5));

    readonly trackPolicy = (_: number, policy: DemoPolicy): number => policy.id;

    onResizeStart(event: PointerEvent): void {
        if (event.button !== 0) {
            return;
        }

        // Captured, so the drag goes on when the pointer leaves the thin handle.
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
        this.resizeStart = {pointerY: event.clientY, height: this.resizableHeight()};
    }

    onResizeMove(event: PointerEvent): void {
        if (this.resizeStart) {
            this.setResizableHeight(this.resizeStart.height + event.clientY - this.resizeStart.pointerY);
        }
    }

    onResizeEnd(): void {
        this.resizeStart = null;
    }

    onResizeKeydown(event: KeyboardEvent): void {
        const step = 32;
        switch (event.key) {
            case 'ArrowDown':
                this.setResizableHeight(this.resizableHeight() + step);
                break;
            case 'ArrowUp':
                this.setResizableHeight(this.resizableHeight() - step);
                break;
            case 'Home':
                this.setResizableHeight(this.resizableMinHeight);
                break;
            case 'End':
                this.setResizableHeight(this.resizableMaxHeight);
                break;
            default:
                return;
        }

        // The page would scroll as well.
        event.preventDefault();
    }

    private setResizableHeight(height: number): void {
        this.resizableHeight.set(
            Math.round(Math.max(this.resizableMinHeight, Math.min(this.resizableMaxHeight, height)))
        );
    }

    addPolicyForm(): void {
        const id = this.nextFormPolicyId++;
        this.policyForms.push(createPolicyForm({
            id,
            customerName: `לקוח חדש ${id}`,
            premium: 500
        }));
    }

    removePolicyForm(form: DemoPolicyForm): void {
        this.policyForms.removeAt(this.policyForms.controls.indexOf(form));
    }

    onVariationChange(value: ImsRadioGroupValue<ImsTableVariation> | undefined): void {
        this.variation.set(this.variations.find((option) => option.value === value)?.value ?? 'default');
    }

    onZebraChange(event: Event): void {
        this.zebra.set((event.target as HTMLInputElement).checked);
    }

    onFillInput(event: Event): void {
        this.customFill.set((event.target as HTMLInputElement).value);
    }

    select(target: 'native' | 'grid' | 'virtual', policy: DemoPolicy, trigger: ImsTableRowTrigger): void {
        this.selectedSignal(target).set(policy.id);
        this.log(`rowClick · ${policy.customerName} · ${describeTrigger(trigger)}`);
    }

    open(target: 'native' | 'grid' | 'virtual', policy: DemoPolicy, trigger: ImsTableRowTrigger): void {
        this.openedSignal(target).set(policy.id);
        this.log(`rowDblclick · ${policy.customerName} · ${describeTrigger(trigger)}`);
    }

    onDetailsButton(policy: DemoPolicy): void {
        this.log(`כפתור פרטים · ${policy.customerName} · השורה לא קיבלה את הלחיצה`);
    }

    private selectedSignal(target: 'native' | 'grid' | 'virtual') {
        return target === 'native' ? this.nativeSelectedId : target === 'grid' ? this.gridSelectedId : this.virtualSelectedId;
    }

    private openedSignal(target: 'native' | 'grid' | 'virtual') {
        return target === 'native' ? this.nativeOpenedId : target === 'grid' ? this.gridOpenedId : this.virtualOpenedId;
    }

    private log(entry: string): void {
        this.events.update((events) => [entry, ...events].slice(0, 20));
    }

    addPolicyRow(): void {
        const number = this.policyRows.length + 1;
        this.policyRows.push(createPolicyRow({
            policyNumber: `40-900-${String(1000 + number * 37).slice(-4)}`,
            customerName: 'לקוח חדש',
            premium: 500
        }));
    }

    removePolicyRow(row: PolicyRow): void {
        this.policyRows.removeAt(this.policyRows.controls.indexOf(row));
    }
}

type DemoPolicyForm = ReturnType<typeof createPolicyForm>;

function createPolicyForm(policy: Pick<DemoPolicy, 'id' | 'customerName' | 'premium'>) {
    return new FormGroup({
        id: new FormControl(policy.id, {nonNullable: true}),
        customerName: new FormControl(policy.customerName, {nonNullable: true}),
        premium: new FormControl(policy.premium, {nonNullable: true})
    });
}

function sumPremiums(policies: readonly DemoPolicy[]): number {
    return policies.reduce((total, policy) => total + policy.premium, 0);
}

function describeTrigger(trigger: ImsTableRowTrigger): string {
    if (trigger instanceof KeyboardEvent) {
        return `מקלדת (${trigger.key === ' ' ? 'Space' : trigger.key})`;
    }

    return 'עכבר';
}
