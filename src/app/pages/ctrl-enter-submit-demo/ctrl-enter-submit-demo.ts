import {JsonPipe} from '@angular/common';
import {ChangeDetectionStrategy, Component, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {ImsAutocompleteAsync} from '../../components/ims-autocomplete';
import {ImsButton} from '../../components/ims-button';
import {ImsDatepicker, type ImsDatepickerValue} from '../../components/ims-datepicker';
import {ImsFormField, ImsFormFieldGrid} from '../../components/ims-form-layout';
import {ImsOption, ImsSelect} from '../../components/ims-select';
import {ImsTooltip} from '../../components/ims-tooltip';
import {ImsInputDirective} from '../../ims-input.directive';
import {ImsCtrlEnterSubmitDirective} from '../../shared/ims-ctrl-enter-submit.directive';

const CITIES: readonly string[] = ['ירושלים', 'תל אביב', 'חיפה', 'באר שבע', 'נתניה', 'אילת'];

/** Slow enough to submit before the results arrive. */
const CITY_LOAD_MS = 1200;

@Component({
    selector: 'app-ctrl-enter-submit-demo',
    standalone: true,
    imports: [
        ImsAutocompleteAsync,
        ImsButton,
        ImsCtrlEnterSubmitDirective,
        ImsDatepicker,
        ImsFormField,
        ImsFormFieldGrid,
        ImsInputDirective,
        ImsOption,
        ImsSelect,
        ImsTooltip,
        JsonPipe,
        ReactiveFormsModule
    ],
    templateUrl: './ctrl-enter-submit-demo.html',
    styleUrl: './ctrl-enter-submit-demo.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class CtrlEnterSubmitDemo {
    protected readonly form = new FormGroup({
        name: new FormControl('', {nonNullable: true, validators: Validators.required, updateOn: 'blur'}),
        branch: new FormControl<string | null>('north'),
        city: new FormControl<string | null>(null),
        startDate: new FormControl<ImsDatepickerValue>(null),
        notes: new FormControl('', {nonNullable: true})
    });

    protected readonly submitCount = signal(0);
    protected readonly submitted = signal<unknown>(null);

    protected readonly loadCities = (query: string): Promise<readonly string[]> =>
        new Promise((resolve) => {
            setTimeout(() => resolve(CITIES.filter((city) => city.includes(query.trim()))), CITY_LOAD_MS);
        });

    protected save(): void {
        this.submitCount.update((count) => count + 1);
        this.submitted.set(this.form.getRawValue());
    }

    protected clear(): void {
        this.form.reset();
    }
}
