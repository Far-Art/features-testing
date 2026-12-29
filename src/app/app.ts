import {Component, ChangeDetectionStrategy} from '@angular/core';
import {RouterLink, RouterLinkActive, RouterOutlet} from '@angular/router';

interface DemoLink {
    readonly path: string;
    readonly label: string;
}

const DEMO_LINKS: readonly DemoLink[] = [
    {path: '/buttons', label: 'כפתורים'},
    {path: '/checkbox', label: 'תיבות סימון'},
    {path: '/component-states', label: 'מצבי רכיבים'},
    {path: '/ctrl-enter-submit', label: 'שליחה במקלדת'},
    {path: '/datepicker', label: 'תאריכים'},
    {path: '/dialog', label: 'דיאלוגים'},
    {path: '/dock', label: 'סרגל הפעלה'},
    {path: '/dropdown-panel', label: 'חלוניות נפתחות'},
    {path: '/error-popover', label: 'שגיאות'},
    {path: '/expansion-panel', label: 'פאנלים נפתחים'},
    {path: '/focus-mode', label: 'מצב מיקוד'},
    {path: '/format', label: 'פורמט מספרים'},
    {path: '/forms', label: 'טפסים וטבלה'},
    {path: '/glow', label: 'זוהר'},
    {path: '/icons', label: 'אייקונים'},
    {path: '/pagination', label: 'עימוד'},
    {path: '/panel', label: 'פאנלים'},
    {path: '/pattern', label: 'תבניות קלט'},
    {path: '/process-toolbar', label: 'סרגל תהליך'},
    {path: '/radio', label: 'כפתורי בחירה'},
    {path: '/readonly', label: 'Readonly'},
    {path: '/scroll-container', label: 'גלילה'},
    {path: '/selection', label: 'בחירה והשלמה'},
    {path: '/snackbar', label: 'הודעות'},
    {path: '/table', label: 'טבלאות'},
    {path: '/text-truncate', label: 'קיצור טקסט'},
    {path: '/toggle-switch', label: 'מתגי בחירה'},
    {path: '/tooltip', label: 'הסברים וחלוניות'},
    {path: '/tree-rows', label: 'שורות מקוננות'},
    {path: '/value-flash', label: 'סימון שינויים'}
];

const byLabel = new Intl.Collator('he');

@Component({
    selector: 'app-root',
    imports: [RouterLink, RouterLinkActive, RouterOutlet],
    templateUrl: './app.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './app.scss'
})
export class App {
    // Sorted by the label the reader sees, so a new demo can be added anywhere in the list above.
    protected readonly links = [...DEMO_LINKS].sort((a, b) => byLabel.compare(a.label, b.label));
}
