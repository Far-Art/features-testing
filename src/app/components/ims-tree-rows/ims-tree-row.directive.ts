import {Directive, inject, input, TemplateRef} from '@angular/core';
import {ImsTreeRowTemplateContext} from './ims-tree-rows.tokens';


/**
 * The row template of an `ims-tree-rows`, and the data it is rendered from:
 *
 * ```html
 * <ims-grid-row *imsTreeRow="let file of files()">
 * ```
 *
 * The same template renders every level. It must hold exactly one `ims-grid-row`.
 */
@Directive({
    selector: '[imsTreeRow]',
    standalone: true
})
export class ImsTreeRowDirective<T> {
    /** Top-level rows. */
    readonly imsTreeRowOf = input.required<readonly T[] | null | undefined>();
    /**
     * Returns the rows nested directly in a row, or nothing for a row that has
     * none. Reads the row's `children` property by default.
     */
    readonly imsTreeRowChildren = input<(row: T) => readonly T[] | null | undefined>(childrenProperty);
    /**
     * Returns a value that identifies a row, unique across the whole tree.
     *
     * The row object itself by default. Data that is loaded again arrives as new
     * objects, so give it an id here for the open rows to stay open.
     */
    readonly imsTreeRowKey = input<(row: T) => unknown>((row) => row);

    readonly template = inject<TemplateRef<ImsTreeRowTemplateContext<T>>>(TemplateRef);

    /** Types `let file` and the other template variables from the bound data. */
    static ngTemplateContextGuard<T>(
        directive: ImsTreeRowDirective<T>,
        // eslint-disable-next-line @typescript-eslint/no-unused-vars -- Angular reads this signature for its types and never calls it.
        context: unknown
    ): context is ImsTreeRowTemplateContext<T> {
        return true;
    }
}

function childrenProperty<T>(row: T): readonly T[] | null | undefined {
    return (row as {readonly children?: readonly T[] | null}).children;
}
