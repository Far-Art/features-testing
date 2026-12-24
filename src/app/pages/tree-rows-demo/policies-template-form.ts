import {DecimalPipe} from '@angular/common';
import {ChangeDetectionStrategy, Component, input} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ImsErrorPopoverDirective} from '../../components/ims-error-popover';
import {ImsGrid, ImsGridCell, ImsGridRow, ImsGridSortDirective, ImsGridSortHeader} from '../../components/ims-grid';
import {ImsTableDirective, ImsTableVariation} from '../../components/ims-table';
import {ImsTreeNode, ImsTreeRows} from '../../components/ims-tree-rows';
import {ImsInputDirective} from '../../ims-input.directive';
import {ImsFormatCurrencyDirective} from '../../shared/ims-format';
import {ImsPatternDirective} from '../../shared/ims-pattern.directive';
import {createDemoPolicies, demoPolicySortValue} from './policies-data';

@Component({
    selector: 'app-policies-template-form',
    imports: [
        DecimalPipe,
        FormsModule,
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
        ImsTreeRows
    ],
    templateUrl: './policies-template-form.html',
    styleUrl: './tree-rows-demo.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class PoliciesTemplateForm {
    readonly variation = input<ImsTableVariation>('default');
    readonly zebra = input(false);

    readonly policies = createDemoPolicies();
    readonly sortValue = demoPolicySortValue;

    requestedTotal(): number {
        return this.policies
            .flatMap((policy) => policy.funds)
            .flatMap((fund) => fund.parts)
            .reduce((total, part) => total + Number(part.requested), 0);
    }
}
