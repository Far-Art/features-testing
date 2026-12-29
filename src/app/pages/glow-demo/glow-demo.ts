import {ChangeDetectionStrategy, Component, signal} from '@angular/core';
import {ImsButton} from '../../components/ims-button';
import {ImsExpansionPanel, ImsExpansionPanelBody, ImsExpansionPanelHeader} from '../../components/ims-expansion-panel';
import {ImsIcon} from '../../components/ims-icon';
import {ImsGlow, ImsGlowPosition, ImsGlowSeverity} from '../../shared/ims-glow.directive';

@Component({
    selector: 'app-glow-demo',
    imports: [
        ImsButton,
        ImsExpansionPanel,
        ImsExpansionPanelBody,
        ImsExpansionPanelHeader,
        ImsGlow,
        ImsIcon
    ],
    templateUrl: './glow-demo.html',
    styleUrl: './glow-demo.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class GlowDemo {
    readonly severities: readonly ImsGlowSeverity[] = ['neutral', 'info', 'success', 'warning', 'danger'];

    // In reading order of the element they light: three across the top, the two sides,
    // three across the bottom.
    readonly positions: readonly ImsGlowPosition[] = [
        'top-left', 'top', 'top-right',
        'left', 'right',
        'bottom-left', 'bottom', 'bottom-right'
    ];

    readonly glowing = signal(true);
}
