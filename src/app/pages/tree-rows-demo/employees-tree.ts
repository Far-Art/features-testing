import {DatePipe} from '@angular/common';
import {ChangeDetectionStrategy, Component, input} from '@angular/core';
import {ImsGrid, ImsGridCell, ImsGridRow, ImsGridSortDirective, ImsGridSortHeader} from '../../components/ims-grid';
import {ImsTableDirective, ImsTableVariation} from '../../components/ims-table';
import {ImsTreeRowDirective, ImsTreeRows} from '../../components/ims-tree-rows';

interface DemoEmployee {
    readonly id: number;
    readonly name: string;
    readonly role: string;
    readonly startDate: Date;
    /** Who reports to this employee: the nested rows. Left out when there is no one. */
    readonly reports?: readonly DemoEmployee[];
}

const EMPLOYEES: readonly DemoEmployee[] = [
    {
        id: 1,
        name: 'נועה ברק',
        role: 'ניהול פיתוח',
        startDate: new Date('2016-03-01T00:00'),
        reports: [
            {
                id: 2,
                name: 'איתי לוי',
                role: 'ראשות צוות לקוח',
                startDate: new Date('2018-09-16T00:00'),
                reports: [
                    {id: 3, name: 'מאיה כהן', role: 'פיתוח צד לקוח', startDate: new Date('2021-01-10T00:00')},
                    {id: 4, name: 'דניאל פרץ', role: 'פיתוח צד לקוח', startDate: new Date('2023-06-04T00:00')}
                ]
            },
            {
                id: 5,
                name: 'תמר אדלר',
                role: 'ראשות צוות שרת',
                startDate: new Date('2017-11-05T00:00'),
                reports: [
                    {id: 6, name: 'יואב שגיא', role: 'פיתוח צד שרת', startDate: new Date('2020-02-23T00:00')}
                ]
            }
        ]
    },
    {
        id: 7,
        name: 'רונית גל',
        role: 'ניהול מוצר',
        startDate: new Date('2019-05-12T00:00'),
        reports: [
            {id: 8, name: 'עומר דיין', role: 'עיצוב מוצר', startDate: new Date('2022-08-21T00:00')}
        ]
    },
    {id: 9, name: 'אורי מזרחי', role: 'ייעוץ משפטי', startDate: new Date('2024-04-07T00:00')}
];

/** Nested rows read from a property other than `children`. */
@Component({
    selector: 'app-employees-tree',
    imports: [
        DatePipe,
        ImsGrid,
        ImsGridCell,
        ImsGridRow,
        ImsGridSortDirective,
        ImsGridSortHeader,
        ImsTableDirective,
        ImsTreeRowDirective,
        ImsTreeRows
    ],
    templateUrl: './employees-tree.html',
    styleUrl: './tree-rows-demo.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class EmployeesTree {
    readonly variation = input<ImsTableVariation>('default');
    readonly zebra = input(false);
    readonly connectorLines = input(false);

    readonly employees = EMPLOYEES;
    readonly reportsOf = (employee: DemoEmployee): readonly DemoEmployee[] | undefined => employee.reports;
}
