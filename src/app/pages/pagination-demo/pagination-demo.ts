import {DatePipe, DecimalPipe} from '@angular/common';
import {ChangeDetectionStrategy, Component, computed, signal} from '@angular/core';
import {toObservable, toSignal} from '@angular/core/rxjs-interop';
import {FormArray, FormControl, FormGroup, ReactiveFormsModule} from '@angular/forms';
import {delay, map, Observable, of, switchMap, tap} from 'rxjs';
import {ImsButton} from '../../components/ims-button';
import {ImsCheckbox} from '../../components/ims-checkbox';
import {ImsGrid, ImsGridCell, ImsGridRow, ImsGridSortDirective, ImsGridSortHeader} from '../../components/ims-grid';
import {ImsPagePipe, ImsPagination} from '../../components/ims-pagination';
import {ImsTableDirective, ImsTableRowDirective} from '../../components/ims-table';
import {ImsInputDirective} from '../../ims-input.directive';
import {ReadonlyDirective} from '../../shared/readonly.directive';

interface DemoPolicy {
    readonly id: number;
    readonly policyNumber: string;
    readonly customerName: string;
    readonly validUntil: Date;
    readonly premium: number;
}

interface DemoPolicyPage {
    readonly rows: readonly DemoPolicy[];
    readonly total: number;
}

const CUSTOMER_NAMES = ['דנה כהן', 'יוסי לוי', 'מיכל אברהם', 'אורי פרץ', 'נועה מזרחי', 'אבי שושן', 'שרה ביטון', 'עומר דהן', 'רונית אזולאי', 'גיל פרידמן'];

/** Deterministic rows, so the page reads the same on every load. */
function createPolicies(count: number): DemoPolicy[] {
    return Array.from({length: count}, (_, index) => ({
        id: index + 1,
        policyNumber: `PL-${100000 + ((index * 7919) % 900000)}`,
        customerName: CUSTOMER_NAMES[(index * 3) % CUSTOMER_NAMES.length],
        validUntil: new Date(Date.UTC(2027, index % 12, (index % 28) + 1)),
        premium: 120 + ((index * 137) % 880) + 0.5
    }));
}

function createPolicyRow(policy: DemoPolicy) {
    return new FormGroup({
        policyNumber: new FormControl(policy.policyNumber, {nonNullable: true}),
        customerName: new FormControl(policy.customerName, {nonNullable: true}),
        premium: new FormControl(policy.premium, {nonNullable: true})
    });
}

const SERVER_POLICIES = createPolicies(1240);

/** Stands in for a server that answers with one page and the total. */
function fetchPolicies(pageIndex: number, pageSize: number): Observable<DemoPolicyPage> {
    const start = pageIndex * pageSize;
    return of({rows: SERVER_POLICIES.slice(start, start + pageSize), total: SERVER_POLICIES.length}).pipe(delay(600));
}

@Component({
    selector: 'app-pagination-demo',
    standalone: true,
    imports: [
        DatePipe,
        DecimalPipe,
        ReactiveFormsModule,
        ImsButton,
        ImsCheckbox,
        ImsGrid,
        ImsGridCell,
        ImsGridRow,
        ImsGridSortDirective,
        ImsGridSortHeader,
        ImsInputDirective,
        ImsPagePipe,
        ImsPagination,
        ImsTableDirective,
        ImsTableRowDirective,
        ReadonlyDirective
    ],
    templateUrl: './pagination-demo.html',
    styleUrl: './pagination-demo.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class PaginationDemo {
    /** The sorted and filtered grid. */
    readonly policies = signal<readonly DemoPolicy[]>(createPolicies(213));
    readonly filter = signal('');
    readonly filteredPolicies = computed(() => {
        const filter = this.filter().trim();
        return this.policies().filter((policy) => policy.customerName.includes(filter) || policy.policyNumber.includes(filter));
    });
    readonly gridPageIndex = signal(0);
    readonly gridPageSize = signal(10);
    readonly gridPageSizes = [10, 25, 50, 100];
    readonly selectedId = signal<number | null>(null);

    /** The native table. */
    readonly tablePolicies = signal<readonly DemoPolicy[]>(createPolicies(11));
    readonly tablePageIndex = signal(0);
    readonly tablePageSize = signal(5);
    readonly tablePageSizes = [5, 10, 20];
    /** No room to keep once everything fits on one page. */
    readonly tableMinRows = computed(() => (this.tablePolicies().length > this.tablePageSize() ? this.tablePageSize() : 0));

    /** The server-paged grid. The previous page stays up until the next one arrives. */
    readonly serverPageIndex = signal(0);
    /** The default of `ims-pagination`, which is not given one here. */
    readonly serverPageSize = 10;
    readonly serverLoading = signal(true);
    readonly serverPage = toSignal(
        toObservable(this.serverPageIndex).pipe(
            tap(() => this.serverLoading.set(true)),
            // Drops the answer to a page the user has already left.
            switchMap((pageIndex) => fetchPolicies(pageIndex, this.serverPageSize)),
            map((page): DemoPolicyPage | null => page),
            tap(() => this.serverLoading.set(false))
        ),
        {initialValue: null}
    );

    /** The FormArray. */
    readonly policyRows = new FormArray(createPolicies(18).map(createPolicyRow));
    readonly formPageIndex = signal(0);
    readonly formPageSize = signal(5);
    readonly formReadonly = signal(false);

    onFilterInput(event: Event): void {
        this.filter.set((event.target as HTMLInputElement).value);
        this.gridPageIndex.set(0);
    }

    removeTablePolicy(id: number): void {
        this.tablePolicies.update((policies) => policies.filter((policy) => policy.id !== id));
    }

    resetTablePolicies(): void {
        this.tablePolicies.set(createPolicies(11));
    }
}
