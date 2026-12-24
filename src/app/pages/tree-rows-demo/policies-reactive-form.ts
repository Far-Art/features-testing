import {DecimalPipe} from '@angular/common';
import {ChangeDetectionStrategy, Component, input, signal} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {FormControl, FormRecord, ReactiveFormsModule, Validators} from '@angular/forms';
import {map} from 'rxjs';
import {ImsButton} from '../../components/ims-button';
import {ImsErrorPopoverDirective} from '../../components/ims-error-popover';
import {ImsGrid, ImsGridCell, ImsGridRow, ImsGridSortDirective, ImsGridSortHeader} from '../../components/ims-grid';
import {ImsTableDirective, ImsTableVariation} from '../../components/ims-table';
import {ImsTreeNode, ImsTreeRows} from '../../components/ims-tree-rows';
import {ImsInputDirective} from '../../ims-input.directive';
import {ImsFormatCurrencyDirective} from '../../shared/ims-format';
import {ImsPatternDirective} from '../../shared/ims-pattern.directive';
import {createDemoPolicies, DemoPolicy, demoPolicySortValue} from './policies-data';

/** Requested amounts by part, liquid and non-liquid. */
type FundForm = FormRecord<FormControl<string>>;
/** Funds by id. */
type PolicyForm = FormRecord<FundForm>;

@Component({
    selector: 'app-policies-reactive-form',
    imports: [
        DecimalPipe,
        ImsButton,
        ImsErrorPopoverDirective,
        ImsFormatCurrencyDirective,
        ImsGrid,
        ImsGridCell,
        ImsGridRow,
        ImsGridSortDirective,
        ImsGridSortHeader,
        ImsInputDirective,
        ImsPatternDirective,
        ImsTableDirective,
        ImsTreeNode,
        ImsTreeRows,
        ReactiveFormsModule
    ],
    templateUrl: './policies-reactive-form.html',
    styleUrl: './tree-rows-demo.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class PoliciesReactiveForm {
    readonly variation = input<ImsTableVariation>('default');
    readonly zebra = input(false);

    readonly policies = createDemoPolicies();
    readonly sortValue = demoPolicySortValue;
    readonly form = createForm(this.policies);
    readonly requestedTotal = toSignal(this.form.valueChanges.pipe(map(() => sumRequested(this.form))), {initialValue: 0});
    /** The open policies and funds, by key. The rows write to it too, so it follows their buttons and `collapseAll()`. */
    readonly openRows = signal<ReadonlySet<string>>(new Set());

    /** Fund ids repeat from one policy to the next. */
    fundRowKey(policyId: string, fundId: string): string {
        return `${policyId}/${fundId}`;
    }

    setOpen(key: string, open: boolean): void {
        this.openRows.update((current) => {
            const next = new Set(current);
            if (open) {
                next.add(key);
            } else {
                next.delete(key);
            }

            return next;
        });
    }

    /** Opens the way to every amount that does not validate, and leaves the other rows as they are. */
    openInvalidRows(): void {
        for (const [policyId, policyForm] of Object.entries(this.form.controls)) {
            for (const [fundId, fundForm] of Object.entries(policyForm.controls)) {
                if (fundForm.invalid) {
                    this.setOpen(policyId, true);
                    this.setOpen(this.fundRowKey(policyId, fundId), true);
                }
            }
        }
    }
}

function createForm(policies: readonly DemoPolicy[]): FormRecord<PolicyForm> {
    const form = new FormRecord<PolicyForm>({});
    for (const policy of policies) {
        const policyForm: PolicyForm = new FormRecord<FundForm>({});
        for (const fund of policy.funds) {
            const fundForm: FundForm = new FormRecord<FormControl<string>>({});
            for (const part of fund.parts) {
                fundForm.addControl(
                    part.kind,
                    new FormControl(part.requested, {nonNullable: true, validators: Validators.max(part.balance)})
                );
            }
            policyForm.addControl(fund.id, fundForm);
        }
        form.addControl(policy.id, policyForm);
    }

    return form;
}

function sumRequested(form: FormRecord<PolicyForm>): number {
    return Object.values(form.getRawValue())
        .flatMap((funds) => Object.values(funds))
        .flatMap((parts) => Object.values(parts))
        .reduce((total, amount) => total + Number(amount), 0);
}
