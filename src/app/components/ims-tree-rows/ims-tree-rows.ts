import {NgTemplateOutlet} from '@angular/common';
import {
    afterNextRender,
    booleanAttribute,
    ChangeDetectionStrategy,
    Component,
    computed,
    contentChild,
    contentChildren,
    forwardRef,
    inject,
    Injector,
    input,
    model
} from '@angular/core';
import {IMS_GRID_SORT} from '../ims-grid/ims-grid.tokens';
import {ImsTreeNode} from './ims-tree-node';
import {ImsTreeRowDirective} from './ims-tree-row.directive';
import {IMS_TREE_CONTEXT, ImsTreeContext, ImsTreeNodeRef} from './ims-tree-rows.tokens';


/**
 * Nested, collapsible rows for an `<ims-grid ims-table>`, to any depth.
 *
 * Levels that are known and differ from each other are written out, each as an
 * `ims-tree-node` inside the one above it:
 *
 * ```html
 * <ims-tree-rows>
 *     @for (policy of policies(); track policy.id) {
 *         <ims-tree-node>
 *             <ims-grid-row>…</ims-grid-row>
 *             @for (fund of policy.funds; track fund.id) {
 *                 <ims-tree-node>
 *                     <ims-grid-row>…</ims-grid-row>
 *                 </ims-tree-node>
 *             }
 *         </ims-tree-node>
 *     }
 * </ims-tree-rows>
 * ```
 *
 * Data nested in itself to no fixed depth, such as folders, is rendered from one
 * template that repeats at every level:
 *
 * ```html
 * <ims-tree-rows>
 *     <ims-grid-row *imsTreeRow="let file of files()">…</ims-grid-row>
 * </ims-tree-rows>
 * ```
 *
 * Either way the button that opens a row, its indentation and its state come with
 * the component. Only the button opens and closes a row; a click anywhere else on
 * it does not.
 *
 * On a grid with `imsGridSort`, its headers sort the repeating template's rows by
 * themselves, at every level. Written-out nodes are looped over by the call site,
 * which passes each list through the directive's `sortRows`.
 *
 * Presentation lives in `src/styles/ims-tree-rows.scss`.
 */
@Component({
    selector: 'ims-tree-rows',
    standalone: true,
    imports: [ImsTreeNode, NgTemplateOutlet],
    template: `
        <ng-content/>

        @if (definition(); as definition) {
            <ng-template #branch let-row let-level="level">
                <ims-tree-node
                    #node
                    [class.ims-tree-node--alternate]="alternateKeys().has(keyOf(row))"
                    [expandable]="childrenOf(row).length > 0"
                    [expanded]="isExpanded(row)"
                    (expandedChange)="setExpanded(row, $event)"
                >
                    <ng-container
                        ngProjectAs="ims-grid-row"
                        [ngTemplateOutlet]="definition.template"
                        [ngTemplateOutletContext]="{$implicit: row, level, expandable: node.hasNested(), expanded: node.isOpen()}"
                        [ngTemplateOutletInjector]="node.injector"
                    />
                    @if (node.opened()) {
                        @for (child of childrenOf(row); track keyOf(child)) {
                            <ng-container
                                [ngTemplateOutlet]="branch"
                                [ngTemplateOutletContext]="{$implicit: child, level: level + 1}"
                            />
                        }
                    }
                </ims-tree-node>
            </ng-template>

            @for (row of rows(); track keyOf(row)) {
                <ng-container [ngTemplateOutlet]="branch" [ngTemplateOutletContext]="{$implicit: row, level: 0}"/>
            }
        }
    `,
    host: {
        class: 'ims-tree-rows',
        '[class.ims-tree-rows--connector-lines]': 'connectorLines()'
    },
    providers: [
        {
            provide: IMS_TREE_CONTEXT,
            useExisting: forwardRef(() => ImsTreeRows)
        }
    ],
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class ImsTreeRows<K = unknown> implements ImsTreeContext {
    /**
     * Optional, with `*imsTreeRow`: the open rows, for a call site that opens,
     * closes or remembers them itself. Holds the row objects, or what `key`
     * returns when it is given. Replaced with a new set on every change, never
     * mutated. An `ims-tree-node` has an `expanded` of its own instead.
     */
    readonly expanded = model<ReadonlySet<K>>(new Set<K>());

    /** Draws lines that connect an open row's button to the rows nested in it. */
    readonly connectorLines = input<boolean, boolean | string | null | undefined>(false, {transform: booleanAttribute});

    private readonly nodes = contentChildren(ImsTreeNode);
    protected readonly definition = contentChild<ImsTreeRowDirective<unknown>>(ImsTreeRowDirective);
    private readonly sort = inject(IMS_GRID_SORT, {optional: true});
    private readonly injector = inject(Injector);
    protected readonly rows = computed(() => this.sorted(this.definition()?.imsTreeRowOf() ?? []));

    /**
     * What takes the second stripe, counting the rows showing now from the top.
     * CSS cannot count them: each sits in a box of its own.
     */
    private readonly alternateNodes = computed(() =>
        everySecondShowing<ImsTreeNodeRef>(this.nodes(), (node) => (node.isOpen() ? node.nested() : []))
    );
    protected readonly alternateKeys = computed(() => {
        const rows = everySecondShowing(this.rows(), (row) => (this.isExpanded(row) ? this.childrenOf(row) : []));
        return new Set([...rows].map((row) => this.keyOf(row)));
    });

    /**
     * Opens every row that has rows nested in it, at every level. Nodes that are
     * only created once their parent has `opened` are opened as they appear.
     */
    expandAll(): void {
        if (this.definition()) {
            const keys = new Set(this.expanded());
            this.addExpandableKeys(this.rows(), keys);
            this.expanded.set(keys);
        }

        this.openNodes(this.nodes(), new Set());
    }

    /** Closes every row, at every level, so a row opened again shows its nested rows closed. */
    collapseAll(): void {
        if (this.definition()) {
            this.expanded.set(new Set<K>());
        }

        closeNodes(this.nodes());
    }

    isAlternate(node: ImsTreeNodeRef): boolean {
        return this.alternateNodes().has(node);
    }

    protected childrenOf(row: unknown): readonly unknown[] {
        return this.sorted(this.definition()?.imsTreeRowChildren()(row) ?? []);
    }

    private sorted(rows: readonly unknown[]): readonly unknown[] {
        return this.sort?.sortRows(rows) ?? rows;
    }

    protected keyOf(row: unknown): unknown {
        return this.definition()?.imsTreeRowKey()(row);
    }

    protected isExpanded(row: unknown): boolean {
        return this.expanded().has(this.keyOf(row) as K);
    }

    protected setExpanded(row: unknown, expanded: boolean): void {
        const key = this.keyOf(row) as K;
        this.expanded.update((current) => {
            const next = new Set(current);
            if (expanded) {
                next.add(key);
            } else {
                next.delete(key);
            }

            return next;
        });
    }

    private addExpandableKeys(rows: readonly unknown[], keys: Set<K>): void {
        for (const row of rows) {
            const children = this.childrenOf(row);
            if (children.length > 0) {
                keys.add(this.keyOf(row) as K);
                this.addExpandableKeys(children, keys);
            }
        }
    }

    /**
     * Opens the nodes not in `handled` yet, then looks again after the render for
     * nodes that opening them created. Goes only into open nodes, so a row closed
     * in the meantime stays closed, and ends when a pass finds nothing to open.
     */
    private openNodes(nodes: readonly ImsTreeNode[], handled: Set<ImsTreeNode>): void {
        const handledBefore = handled.size;
        const visit = (siblings: readonly ImsTreeNode[]): void => {
            for (const node of siblings) {
                if (node.hasNested() && !handled.has(node)) {
                    handled.add(node);
                    node.open();
                }
                if (node.isOpen()) {
                    visit(node.nested());
                }
            }
        };

        visit(nodes);
        if (handled.size > handledBefore) {
            afterNextRender(() => this.openNodes(this.nodes(), handled), {injector: this.injector});
        }
    }
}

function closeNodes(nodes: readonly ImsTreeNode[]): void {
    for (const node of nodes) {
        node.close();
        closeNodes(node.nested());
    }
}

/** The second, fourth, sixth… of `items` and what is showing under each, from the top down. */
function everySecondShowing<T>(items: readonly T[], showingUnder: (item: T) => readonly T[]): ReadonlySet<T> {
    const result = new Set<T>();
    let position = 0;
    const visit = (siblings: readonly T[]): void => {
        for (const item of siblings) {
            if (position % 2 === 1) {
                result.add(item);
            }
            position += 1;
            visit(showingUnder(item));
        }
    };

    visit(items);
    return result;
}
