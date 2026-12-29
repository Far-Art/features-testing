import {ChangeDetectionStrategy, Component, signal} from '@angular/core';
import {ImsButton} from '../../components/ims-button';
import {ImsExpansionPanel, ImsExpansionPanelBody, ImsExpansionPanelHeader} from '../../components/ims-expansion-panel';
import {ImsIcon} from '../../components/ims-icon';
import {ImsGlow, ImsGlowSeverity} from '../../shared/ims-glow.directive';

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

    readonly glowing = signal(true);
}
