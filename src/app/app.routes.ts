import {Routes} from '@angular/router';

export const routes: Routes = [
    {
        path: 'forms',
        loadComponent: () =>
            import('./pages/form-layout-demo/form-layout-demo').then((module) => module.FormLayoutDemo)
    },
    {
        path: 'selection',
        loadComponent: () =>
            import('./pages/selection-demo/selection-demo').then((module) => module.SelectionDemo)
    },
    {
        path: 'radio',
        loadComponent: () =>
            import('./pages/radio-demo/radio-demo').then((module) => module.RadioDemo)
    },
    {
        path: 'toggle-switch',
        loadComponent: () =>
            import('./pages/toggle-switch-demo/toggle-switch-demo').then((module) => module.ToggleSwitchDemo)
    },
    {
        path: 'checkbox',
        loadComponent: () =>
            import('./pages/checkbox-demo/checkbox-demo').then((module) => module.CheckboxDemo)
    },
    {
        path: 'buttons',
        loadComponent: () =>
            import('./pages/buttons-demo/buttons-demo').then((module) => module.ButtonsDemo)
    },
    {
        path: 'scroll-container',
        loadComponent: () =>
            import('./pages/scroll-container-demo/scroll-container-demo').then(
                (module) => module.ScrollContainerDemo
            )
    },
    {
        path: 'datepicker',
        loadComponent: () =>
            import('./pages/datepicker-demo/datepicker-demo').then((module) => module.DatepickerDemo)
    },
    {
        path: 'error-popover',
        loadComponent: () =>
            import('./pages/error-popover-demo/error-popover-demo').then(
                (module) => module.ErrorPopoverDemo
            )
    },
    {
        path: 'snackbar',
        loadComponent: () =>
            import('./pages/snackbar-demo/snackbar-demo').then((module) => module.SnackbarDemo)
    },
    {
        path: 'dialog',
        loadComponent: () =>
            import('./pages/dialog-demo/dialog-demo').then((module) => module.DialogDemo)
    },
    {
        path: 'dock',
        loadComponent: () =>
            import('./pages/dock-demo/dock-demo').then((module) => module.DockDemo)
    },
    {
        path: 'process-toolbar',
        loadComponent: () =>
            import('./pages/process-toolbar-demo/process-toolbar-demo').then(
                (module) => module.ProcessToolbarDemo
            )
    },
    {
        path: 'readonly',
        loadComponent: () =>
            import('./pages/readonly-demo/readonly-demo').then((module) => module.ReadonlyDemo)
    },
    {
        path: 'focus-mode',
        loadComponent: () =>
            import('./pages/focus-mode-demo/focus-mode-demo').then((module) => module.FocusModeDemo)
    },
    {
        path: 'component-states',
        loadComponent: () =>
            import('./pages/component-states-demo/component-states-demo').then(
                (module) => module.ComponentStatesDemo
            )
    },
    {
        path: 'pattern',
        loadComponent: () =>
            import('./pages/pattern-demo/pattern-demo').then((module) => module.PatternDemo)
    },
    {
        path: 'ctrl-enter-submit',
        loadComponent: () =>
            import('./pages/ctrl-enter-submit-demo/ctrl-enter-submit-demo').then(
                (module) => module.CtrlEnterSubmitDemo
            )
    },
    {
        path: 'format',
        loadComponent: () =>
            import('./pages/format-demo/format-demo').then((module) => module.FormatDemo)
    },
    {
        path: 'value-flash',
        loadComponent: () =>
            import('./pages/value-flash-demo/value-flash-demo').then((module) => module.ValueFlashDemo)
    },
    {
        path: 'text-truncate',
        loadComponent: () =>
            import('./pages/text-truncate-demo/text-truncate-demo').then(
                (module) => module.TextTruncateDemo
            )
    },
    {
        path: 'table',
        loadComponent: () =>
            import('./pages/table-demo/table-demo').then((module) => module.TableDemo)
    },
    {
        path: 'tree-rows',
        loadComponent: () =>
            import('./pages/tree-rows-demo/tree-rows-demo').then((module) => module.TreeRowsDemo)
    },
    {
        path: 'pagination',
        loadComponent: () =>
            import('./pages/pagination-demo/pagination-demo').then((module) => module.PaginationDemo)
    },
    {
        path: 'glow',
        loadComponent: () =>
            import('./pages/glow-demo/glow-demo').then((module) => module.GlowDemo)
    },
    {
        path: 'panel',
        loadComponent: () =>
            import('./pages/panel-demo/panel-demo').then((module) => module.PanelDemo)
    },
    {
        path: 'expansion-panel',
        loadComponent: () =>
            import('./pages/expansion-panel-demo/expansion-panel-demo').then(
                (module) => module.ExpansionPanelDemo
            )
    },
    {
        path: 'dropdown-panel',
        loadComponent: () =>
            import('./pages/dropdown-panel-demo/dropdown-panel-demo').then(
                (module) => module.DropdownPanelDemo
            )
    },
    {
        path: 'tooltip',
        loadComponent: () =>
            import('./pages/tooltip-demo/tooltip-demo').then((module) => module.TooltipDemo)
    },
    {
        path: 'icons',
        loadComponent: () =>
            import('./pages/icons-demo/icons-demo').then((module) => module.IconsDemo)
    },
    {
        path: '',
        pathMatch: 'full',
        redirectTo: 'forms'
    },
    {
        path: '**',
        redirectTo: 'forms'
    }
];
