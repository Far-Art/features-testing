import {DecimalPipe} from '@angular/common';
import {ChangeDetectionStrategy, Component, input} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {FormControl, FormRecord, ReactiveFormsModule, Validators} from '@angular/forms';
import {map} from 'rxjs';
import {ImsErrorPopoverDirective} from '../../components/ims-error-popover';
import {ImsGrid, ImsGridCell, ImsGridRow, ImsGridSortDirective, ImsGridSortHeader} from '../../components/ims-grid';
import {ImsTableDirective} from '../../components/ims-table';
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
    readonly zebra = input(false);

    readonly policies = createDemoPolicies();
    readonly sortValue = demoPolicySortValue;
    readonly form = createForm(this.policies);
    readonly requestedTotal = toSignal(this.form.valueChanges.pipe(map(() => sumRequested(this.form))), {initialValue: 0});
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
