import {DatePipe, DecimalPipe} from '@angular/common';
import {ChangeDetectionStrategy, Component, signal} from '@angular/core';
import {ImsGrid, ImsGridCell, ImsGridRow, ImsGridSortDirective, ImsGridSortHeader} from '../../components/ims-grid';
import {ImsIcon} from '../../components/ims-icon';
import {ImsRadio, ImsRadioGroup, ImsRadioGroupValue} from '../../components/ims-radio';
import {ImsTableDirective, ImsTableRowDirective, ImsTableVariation} from '../../components/ims-table';
import {ImsTreeRowDirective, ImsTreeRows} from '../../components/ims-tree-rows';
import {EmployeesTree} from './employees-tree';
import {PoliciesReactiveForm} from './policies-reactive-form';
import {PoliciesTemplateForm} from './policies-template-form';

interface DemoFile {
    /** Full path, unique across the tree. */
    readonly path: string;
    readonly name: string;
    readonly kind: string;
    readonly modified: Date;
    /** In kilobytes. A folder has none. */
    readonly size: number | null;
    /** Present on a folder, empty or not. */
    readonly children?: readonly DemoFile[];
}

function file(path: string, kind: string, modified: string, size: number): DemoFile {
    return {path, name: nameOf(path), kind, modified: new Date(modified), size};
}

function folder(path: string, modified: string, children: readonly DemoFile[]): DemoFile {
    return {path, name: nameOf(path), kind: 'תיקייה', modified: new Date(modified), size: null, children};
}

function nameOf(path: string): string {
    return path.slice(path.lastIndexOf('/') + 1);
}

const FILES: readonly DemoFile[] = [
    folder('/Movies', '2026-04-13T13:11', []),
    folder('/Music', '2026-04-12T21:16', [
        folder('/Music/Playlists', '2026-04-12T21:10', [
            file('/Music/Playlists/favorites.m3u', 'רשימת השמעה', '2026-04-12T21:10', 2)
        ]),
        file('/Music/theme.mp3', 'קובץ שמע', '2026-03-02T09:41', 4_198)
    ]),
    folder('/Pictures', '2026-04-15T20:36', [
        file('/Pictures/cover.png', 'תמונה', '2026-04-15T20:36', 820)
    ]),
    folder('/project', '2026-12-17T16:36', [
        folder('/project/backend', '2026-12-17T13:49', [
            folder('/project/backend/src', '2026-12-17T13:49', [
                file('/project/backend/src/main.ts', 'TypeScript', '2026-12-17T13:49', 3),
                file('/project/backend/src/routes.ts', 'TypeScript', '2026-12-16T11:20', 7)
            ]),
            file('/project/backend/package.json', 'JSON', '2026-12-10T08:15', 2)
        ]),
        file('/project/docker-compose.yml', 'YAML', '2026-12-17T16:20', 6),
        folder('/project/docs', '2026-12-21T16:55', [
            file('/project/docs/privacy-policy.md', 'Markdown', '2026-12-17T12:46', 3),
            file('/project/docs/ROADMAP.md', 'Markdown', '2026-12-03T14:43', 13),
            folder('/project/docs/samples', '2026-12-03T14:42', [
                file('/project/docs/samples/invoice-sample.png', 'תמונה', '2026-12-03T14:42', 46)
            ]),
            file('/project/docs/a-guide-with-a-name-too-long-for-its-column-at-most-window-widths.md', 'Markdown', '2026-12-20T10:44', 26)
        ]),
        folder('/project/frontend', '2026-12-03T14:44', [
            file('/project/frontend/index.html', 'HTML', '2026-12-03T14:44', 1)
        ]),
        file('/project/Makefile', 'Makefile', '2026-12-17T12:46', 2)
    ]),
    file('/README.md', 'Markdown', '2026-12-07T19:16', 4)
];

@Component({
    selector: 'app-tree-rows-demo',
    imports: [
        DatePipe,
        DecimalPipe,
        EmployeesTree,
        ImsGrid,
        ImsGridCell,
        ImsGridRow,
        ImsGridSortDirective,
        ImsGridSortHeader,
        ImsIcon,
        ImsRadio,
        ImsRadioGroup,
        ImsTableDirective,
        ImsTableRowDirective,
        ImsTreeRowDirective,
        ImsTreeRows,
        PoliciesReactiveForm,
        PoliciesTemplateForm
    ],
    templateUrl: './tree-rows-demo.html',
    styleUrl: './tree-rows-demo.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class TreeRowsDemo {
    /** The look every table on the page takes. */
    readonly variations: readonly {readonly value: ImsTableVariation; readonly label: string}[] = [
        {value: 'default', label: 'ברירת מחדל'},
        {value: 'dark', label: 'כהה'},
        {value: 'dark-gradient', label: 'כהה מדורג'},
        {value: 'light', label: 'בהיר'}
    ];
    readonly variation = signal<ImsTableVariation>('default');

    readonly files = FILES;
    readonly selectedPath = signal<string | null>(null);
    readonly zebra = signal(false);
    readonly interactive = signal(false);
    readonly connectorLines = signal(false);

    onVariationChange(value: ImsRadioGroupValue<ImsTableVariation> | undefined): void {
        this.variation.set(this.variations.find((option) => option.value === value)?.value ?? 'default');
    }

    onZebraChange(event: Event): void {
        this.zebra.set((event.target as HTMLInputElement).checked);
    }

    onConnectorLinesChange(event: Event): void {
        this.connectorLines.set((event.target as HTMLInputElement).checked);
    }

    onInteractiveChange(event: Event): void {
        this.interactive.set((event.target as HTMLInputElement).checked);
        this.selectedPath.set(null);
    }
}
