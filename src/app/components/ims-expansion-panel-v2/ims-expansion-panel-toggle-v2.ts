import {ChangeDetectionStrategy, Component, computed, inject, input} from '@angular/core';
import {
    ImsExpandCollapseButtonDirective,
    ImsExpandCollapseButtonSeverity,
    ImsExpandCollapseButtonVariation
} from '../ims-expand-collapse-button/ims-expand-collapse-button.directive';
import {IMS_EXPANSION_PANEL_V2} from './ims-expansion-panel-v2.tokens';

/**
 * The button that opens and closes the nearest `ims-expansion-panel-v2`.
 *
 * It is the only thing that does: the header row around it is not clickable,
 * so the header can hold checkboxes, selects and buttons of its own.
 *
 * `ims-expansion-panel-header-v2` renders one at its start. Place one yourself where
 * the header is not that component — in a cell of the `ims-grid-row-v2` or `tr`
 * that heads a panel in a table:
 *
 * ```html
 * <ims-grid-cell-v2><ims-expansion-panel-toggle-v2/></ims-grid-cell-v2>
 * ```
 *
 * While the panel's `hideToggle` is set the button is hidden in place: it
 * keeps its space, so what follows it stays where it was, and it cannot be
 * seen, clicked, focused or found by assistive technology.
 */
@Component({
    selector: 'ims-expansion-panel-toggle-v2',
    standalone: true,
    imports: [ImsExpandCollapseButtonDirective],
    template: `
        <button
            imsExpandCollapseButton
            class="ims-expansion-panel-toggle-v2__button"
            [variation]="resolvedVariation()"
            [ims-button-severity]="resolvedSeverity() ?? 'info'"
            [expanded]="panel.isExpanded()"
            [disabled]="panel.isDisabled()"
            [expandAriaLabel]="expandLabel()"
            [collapseAriaLabel]="collapseLabel()"
            [attr.aria-controls]="panel.bodyId"
            (expandedChange)="panel.toggle()"
        ></button>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        class: 'ims-expansion-panel-toggle-v2',
        '[class.ims-expansion-panel-toggle-v2--hidden]': 'panel.hideToggle()'
    }
})
export class ImsExpansionPanelToggleV2 {
    /**
     * `light`, a white plate with a coloured glyph, or `dark`, a solid fill
     * with a white one.
     *
     * Unset, it stands out from what it sits on: `light` on the tinted header
     * of a `default` panel; `dark` on the white header of a `secondary` one, and
     * in a grid or table row that heads a panel, which is white too.
     *
     * @defaultValue `undefined`
     */
    readonly variation = input<ImsExpandCollapseButtonVariation | undefined>(undefined);
    /**
     * The button's own severity, as `ims-button-severity` is on any button.
     * `danger` paints a light toggle's glyph red and a dark
     * one's fill, for a panel whose content needs attention before it is
     * opened — a field inside it that does not validate, say.
     *
     * Unset, it keeps the house blue whatever the panel's severity. A panel marked `invalid` makes it `danger` whatever this
     * says. Colour does not reach a screen reader, so say the same in
     * `expandLabel` and `collapseLabel`.
     *
     * @defaultValue `undefined`
     */
    readonly severity = input<ImsExpandCollapseButtonSeverity | undefined>(undefined);
    /**
     * Accessible name while the panel is closed.
     *
     * @defaultValue `'הרחב'`
     */
    readonly expandLabel = input('הרחב');
    /**
     * Accessible name while the panel is open.
     *
     * @defaultValue `'כווץ'`
     */
    readonly collapseLabel = input('כווץ');

    protected readonly panel = inject(IMS_EXPANSION_PANEL_V2);
    /** The severity the button is painted in: danger while the panel's content is invalid, else its own, if any. */
    protected readonly resolvedSeverity = computed<ImsExpandCollapseButtonSeverity | undefined>(() =>
        this.panel.invalid() ? 'danger' : this.severity()
    );
    protected readonly resolvedVariation = computed<ImsExpandCollapseButtonVariation>(
        () =>
            this.variation() ??
            (this.panel.variation() === 'secondary' || this.panel.isHeadedByRow() ? 'dark' : 'light')
    );
}
