import {
    ChangeDetectionStrategy,
    Component,
    computed,
    contentChildren,
    inject,
    Injector,
    input,
    model,
    TemplateRef,
    viewChild
} from '@angular/core';
import {ImsButtonIcon} from '../ims-button';
import {IMS_GRID_ROW_LEAD, ImsGridRowLeadContext} from '../ims-grid/ims-grid.tokens';
import {ImsIcon} from '../ims-icon';
import {IMS_TREE_CONTEXT, ImsTreeNodeRef} from './ims-tree-rows.tokens';

let nextNodeId = 0;

/**
 * One row of an `ims-tree-rows`, and the nodes nested in it:
 *
 * ```html
 * <ims-tree-node>
 *     <ims-grid-row>…</ims-grid-row>
 *     @for (fund of policy.funds; track fund.id) {
 *         <ims-tree-node>
 *             <ims-grid-row>…</ims-grid-row>
 *         </ims-tree-node>
 *     }
 * </ims-tree-node>
 * ```
 *
 * Every level is markup of its own, so each can loop over its own type of data,
 * have its own cells, and carry a `formGroupName` or an `ngModelGroup`.
 *
 * A node with others nested in it gets a button in its row's first cell. The row
 * draws it, from `IMS_GRID_ROW_LEAD`. A node without gets the same space, so the
 * text of one level lines up.
 *
 * Every box here is a column subgrid of the root `ims-grid`, so a cell lands on
 * the same column track however deep its row is.
 */
@Component({
    selector: 'ims-tree-node',
    standalone: true,
    imports: [ImsButtonIcon, ImsIcon],
    template: `
        <ng-template #toggle let-cellId>
            <span class="ims-tree-node__toggle">
                @if (hasNested()) {
                    <button
                        type="button"
                        ims-button-icon
                        [attr.aria-labelledby]="cellId"
                        [attr.aria-expanded]="open()"
                        [attr.aria-controls]="nestedId"
                        (click)="expanded.set(!open())"
                    >
                        <ims-icon class="ims-tree-node__toggle-icon">expand_more</ims-icon>
                    </button>
                }
            </span>
        </ng-template>

        <ng-content select="ims-grid-row"/>
        @if (hasNested()) {
            <div class="ims-tree-node__nested" [id]="nestedId">
                <div class="ims-tree-node__clip">
                    <ng-content/>
                </div>
            </div>
        }
    `,
    host: {
        class: 'ims-tree-node',
        '[class.ims-tree-node--open]': 'open()',
        '[class.ims-tree-node--leaf]': '!hasNested()',
        '[class.ims-tree-node--alternate]': 'alternate()'
    },
    providers: [
        {
            provide: IMS_GRID_ROW_LEAD,
            useFactory: () => inject(ImsTreeNode).toggle
        }
    ],
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class ImsTreeNode implements ImsTreeNodeRef {
    /** Whether the nested nodes are showing. Closed by default. */
    readonly expanded = model(false);
    /**
     * Whether the node has others nested in it. Told from its content when left
     * out. Set it when that content is only created once the node has `opened`.
     */
    readonly expandable = input<boolean | undefined>(undefined);

    readonly nested = contentChildren(ImsTreeNode);
    readonly hasNested = computed(() => this.expandable() ?? this.nested().length > 0);
    readonly open = computed(() => this.hasNested() && this.expanded());

    /**
     * Whether the node has been open at least once, for nested content too heavy
     * to create before it is asked for. It stays `true`, so closing has content
     * left to animate and what is open inside stays as it was.
     */
    readonly opened = computed(() => (this.everOpened ||= this.open()));
    private everOpened = false;

    /** The button and the indentation, drawn by the row in its first cell. */
    readonly toggle = viewChild<string, TemplateRef<ImsGridRowLeadContext>>('toggle', {read: TemplateRef});
    /** Lets a row rendered from a template declared elsewhere find this node. */
    readonly injector = inject(Injector);

    protected readonly nestedId = `ims-tree-node-nested-${nextNodeId++}`;
    private readonly tree = inject(IMS_TREE_CONTEXT, {optional: true});
    protected readonly alternate = computed(() => this.tree?.isAlternate(this) ?? false);
}
