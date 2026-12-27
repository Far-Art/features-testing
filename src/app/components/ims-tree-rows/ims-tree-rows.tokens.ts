import {InjectionToken, Signal} from '@angular/core';


/** What a `*imsTreeRow` template can read besides the row itself. */
export interface ImsTreeRowTemplateContext<T> {
    /** The row's data: `let file`. */
    readonly $implicit: T;
    /** Nesting depth, `0` for a top-level row: `let level = level`. */
    readonly level: number;
    /** Whether the row has rows nested in it: `let expandable = expandable`. */
    readonly expandable: boolean;
    /** Whether the rows nested in it are showing: `let expanded = expanded`. */
    readonly expanded: boolean;
}

/** One node of the tree, as `ims-tree-rows` reads it to count the rows showing. */
export interface ImsTreeNodeRef {
    /** Whether the nodes nested in it are showing. */
    readonly isOpen: Signal<boolean>;
    /** Nodes written directly inside it, in order. */
    readonly nested: Signal<readonly ImsTreeNodeRef[]>;
}

/** The tree contract injected by each node. */
export interface ImsTreeContext {
    /** Whether the node's row takes the second stripe of an `imsTableZebra` table, counted over the rows showing now. */
    isAlternate(node: ImsTreeNodeRef): boolean;
}

/** Connects nodes to their `ims-tree-rows`. */
export const IMS_TREE_CONTEXT = new InjectionToken<ImsTreeContext>('IMS_TREE_CONTEXT');
