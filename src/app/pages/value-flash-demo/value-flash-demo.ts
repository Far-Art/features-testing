import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ImsButton } from '../../components/ims-button';
import { ImsTableDirective } from '../../components/ims-table';
import { ImsInputDirective } from '../../ims-input.directive';
import { ImsValueFlashDirective } from '../../shared/ims-value-flash.directive';
import { ValueFlashPlayground } from './value-flash-playground';

/** One currency's row in the rates table. */
type RateGroup = FormGroup<{
    code: FormControl<string>;
    name: FormControl<string>;
    rate: FormControl<number>;
}>;

const INITIAL_RATES = [
    { code: 'USD', name: 'דולר אמריקאי', rate: 3.712 },
    { code: 'EUR', name: 'אירו', rate: 4.025 },
    { code: 'GBP', name: 'לירה שטרלינג', rate: 4.731 },
    { code: 'CHF', name: 'פרנק שוויצרי', rate: 4.198 },
    { code: 'JPY', name: 'ין יפני (100)', rate: 2.451 },
];

/** Price of one item in the signals cart. */
const CART_ITEM_PRICE = 25;

/** A cart that reaches this total ships for free. */
const FREE_SHIPPING_FROM = 100;

const SHIPPING_PRICE = 20;

/** Gap between two automatic refreshes, in milliseconds. */
const AUTO_REFRESH_INTERVAL = 1500;

@Component({
    selector: 'app-value-flash-demo',
    standalone: true,
    imports: [DecimalPipe, ImsButton, ImsInputDirective, ImsTableDirective, ImsValueFlashDirective, ReactiveFormsModule, ValueFlashPlayground],
    templateUrl: './value-flash-demo.html',
    styleUrl: './value-flash-demo.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ValueFlashDemo {
    private readonly changeDetector = inject(ChangeDetectorRef);

    protected readonly order = new FormGroup({
        quantity: new FormControl<number | null>(3),
        unitPrice: new FormControl<number | null>(12.5),
        discount: new FormControl<number | null>(0),
    });

    /** Derived from `order`. Kept outside the group, so setting it doesn't re-emit the group. */
    protected readonly total = new FormControl(this.computeTotal(), { nonNullable: true });

    protected readonly cartQuantity = signal(3);

    protected readonly cartTotal = computed(() => this.cartQuantity() * CART_ITEM_PRICE);

    protected readonly cartShipping = computed(() => (this.cartTotal() >= FREE_SHIPPING_FROM ? 0 : SHIPPING_PRICE));

    protected readonly rates = new FormArray<RateGroup>(
        INITIAL_RATES.map(
            (rate) =>
                new FormGroup({
                    code: new FormControl(rate.code, { nonNullable: true }),
                    name: new FormControl(rate.name, { nonNullable: true }),
                    rate: new FormControl(rate.rate, { nonNullable: true }),
                }),
        ),
    );

    /** Flash the whole row instead of the rate cell. */
    protected readonly flashRow = signal(false);

    /** Flash a rate only when it differs from the previous one. */
    protected readonly uniqueValue = signal(false);

    protected readonly autoRefresh = signal(false);

    private autoRefreshTimer: ReturnType<typeof setInterval> | null = null;

    constructor() {
        this.order.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.total.setValue(this.computeTotal()));
        inject(DestroyRef).onDestroy(() => this.stopAutoRefresh());
    }

    /** Adds `step` items to the signals cart, or takes them out of it. */
    protected changeCart(step: number): void {
        this.cartQuantity.update((quantity) => Math.max(0, quantity + step));
    }

    /** Moves one or two rates by up to half a percent, as a server push would. */
    protected pushRates(): void {
        const rows = this.rates.controls;
        const count = 1 + Math.floor(Math.random() * 2);

        for (let pushed = 0; pushed < count; pushed++) {
            const rate = rows[Math.floor(Math.random() * rows.length)].controls.rate;
            const drift = 1 + (Math.random() - 0.5) * 0.01;
            rate.setValue(Math.round(rate.value * drift * 1000) / 1000);
        }

        this.changeDetector.markForCheck();
    }

    /** Sends every rate again, unchanged: every control emits, and flashes unless `uniqueValue` is on. */
    protected pushSameRates(): void {
        this.rates.setValue(this.rates.getRawValue());
    }

    protected toggleAutoRefresh(): void {
        if (this.autoRefreshTimer === null) {
            this.autoRefreshTimer = setInterval(() => this.pushRates(), AUTO_REFRESH_INTERVAL);
            this.autoRefresh.set(true);
        } else {
            this.stopAutoRefresh();
        }
    }

    protected onFlashRowChange(event: Event): void {
        this.flashRow.set((event.target as HTMLInputElement).checked);
    }

    protected onUniqueValueChange(event: Event): void {
        this.uniqueValue.set((event.target as HTMLInputElement).checked);
    }

    private stopAutoRefresh(): void {
        if (this.autoRefreshTimer !== null) {
            clearInterval(this.autoRefreshTimer);
            this.autoRefreshTimer = null;
        }

        this.autoRefresh.set(false);
    }

    private computeTotal(): number {
        const { quantity, unitPrice, discount } = this.order.getRawValue();
        const gross = (quantity ?? 0) * (unitPrice ?? 0);
        return Math.round(gross * (1 - (discount ?? 0) / 100) * 100) / 100;
    }
}
