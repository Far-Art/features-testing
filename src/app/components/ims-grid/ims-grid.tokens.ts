import {CdkVirtualScrollViewport} from '@angular/cdk/scrolling';
import {InjectionToken, Signal, TemplateRef} from '@angular/core';
import {ImsGridColumnTrack} from './ims-grid-track';


export type ImsGridAppearance = 'default';

/**
 * What an `ims-grid` is to assistive technology.
 *
 * `null` is a bare grid used for layout, such as a form; `table` and `grid` are
 * what `ims-table` makes it, without and with `imsTableInteractive`.
 */
export type ImsGridSemantics = 'table' | 'grid' | null;

/** Internal row contract consumed by the root grid to derive column count and track sizing. */
export interface ImsGridRowContext {
    /** Number of logical cells in the row's largest direct cell container. */
    readonly cellCount: Signal<number>;
    /** Number of logical header cells, or `0` for body rows. */
    readonly headerCellCount: Signal<number>;
    /** Whether the row host is an `ims-grid-header`. */
    readonly isHeaderRow: boolean;

    /** Returns the row/header host element used for ownership and DOM relation checks. */
    getHostElement(): HTMLElement;

    /** Returns a header-declared track for the requested column, when one exists. */
    resolveColumnTrack(columnIndex: number): ImsGridColumnTrack | null;

    /** Returns what `cell` draws ahead of its own content: the row's lead, in its first cell only. */
    resolveLead(cell: HTMLElement): TemplateRef<ImsGridRowLeadContext> | null;
}

/** What a row's lead can read about the cell it is drawn in. */
export interface ImsGridRowLeadContext {
    /** Id of the cell, so a control in the lead can take its name from the cell's text. */
    readonly $implicit: string;
}

/** Internal root grid contract injected by rows and related directives. */
export interface ImsGridContext {
    /** Appearance selected on the root grid. */
    readonly appearance: Signal<ImsGridAppearance>;
    /** Number of logical data columns shared by all subgrid rows. */
    readonly columnCount: Signal<number>;
    /** ARIA semantics rows and cells take their roles from. */
    readonly semantics: Signal<ImsGridSemantics>;

    /** Registers a row/header so the root grid can derive the shared column template. */
    registerRow(row: ImsGridRowContext): void;

    /** Removes a row/header from root grid calculations. */
    unregisterRow(row: ImsGridRowContext): void;

    /** Reports the virtual viewport a row scrolls in, so the rows outside it make room for its scrollbar. */
    registerViewport(viewport: CdkVirtualScrollViewport): void;
}

/** Injection token used to connect projected grid rows/cells to their owning root grid. */
export const IMS_GRID_CONTEXT = new InjectionToken<ImsGridContext>('IMS_GRID_CONTEXT');

/** What a grid's sort headers have chosen, for whatever renders rows inside the grid. */
export interface ImsGridSortContext {
    /** `rows` in the order of the active sort header, or as they are when none is active. */
    sortRows<R>(rows: readonly R[]): readonly R[];
}

/** Lets rows rendered from data, such as those of `ims-tree-rows`, follow the grid's sort headers. */
export const IMS_GRID_SORT = new InjectionToken<ImsGridSortContext>('IMS_GRID_SORT');

/** Connects projected cells to their nearest row or header. */
export const IMS_GRID_ROW_CONTEXT = new InjectionToken<ImsGridRowContext>('IMS_GRID_ROW_CONTEXT');

/**
 * Content drawn at the start of a row's first cell, provided by whatever renders
 * the row, such as the expand button of `ims-tree-rows`. Every `ims-grid` resets
 * it, so a grid nested in a cell does not repeat its outer row's.
 */
export const IMS_GRID_ROW_LEAD = new InjectionToken<Signal<TemplateRef<ImsGridRowLeadContext> | undefined> | null>(
    'IMS_GRID_ROW_LEAD'
);
