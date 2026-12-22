import {
  DestroyRef,
  booleanAttribute,
  Directive,
  ElementRef,
  OnInit,
  Signal,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { NG_VALUE_ACCESSOR, NgControl } from '@angular/forms';
import { type ImsPatternField, type ImsPatternFieldState, ImsPatternDirective } from '../ims-pattern.directive';
import {
  IMS_CURRENCY_FORMAT,
  type ImsFormatAffixes,
  type ImsFormatToken,
  type ImsTypedDeletion,
  type ImsTypedText,
  cleanNumeric,
  currencyAffixes,
  formatNumeric,
  formatTyped,
  groupedToken,
  readTypedEdit,
  textIndexAt,
  numberIndexAt,
} from './ims-format';

type ImsFormatElement = HTMLInputElement | HTMLTextAreaElement;

/** The edits that delete the one character beside the caret. */
const SINGLE_DELETIONS: Readonly<Record<string, ImsTypedDeletion>> = {
  deleteContentBackward: 'backward',
  deleteContentForward: 'forward',
};

/** Shared by every field that shows nothing around the number. */
const NO_AFFIXES = signal<ImsFormatAffixes>({}).asReadonly();

/**
 * The machinery both formatting directives are built from.
 *
 * The field shows a *formatted* value while it is at rest and the *raw* value while it is being
 * edited. Only the raw value ever reaches the form: neither swap dispatches an `input` event, so
 * a bound `ngModel` or `FormControl` never sees a separator or a currency symbol.
 *
 * With `imsFormatPreserveOnFocus` the field stays formatted while it is being edited too. The form is
 * still handed the raw value, which is then read back through the display instead of straight
 * from the element.
 */
@Directive({
  host: {
    '(focus)': 'onFocus()',
    '(beforeinput)': 'onBeforeInput($event)',
    '(input)': 'onInput()',
    '(compositionstart)': 'onCompositionStart()',
    '(compositionend)': 'onCompositionEnd()',
    '(blur)': 'onBlur()',
  },
})
export abstract class ImsFormatBase implements OnInit {
  /**
   * Whether the field stays formatted while it is focused — separators, decimals and symbol — and
   * formats the value as the user types. Absent means the field is handed back raw on focus.
   *
   * Nothing is rounded before the field is left, so a value with more decimals than the token shows
   * all of them while it is being edited.
   */
  readonly imsFormatPreserveOnFocus = input<boolean, boolean | string | null | undefined>(false, { transform: booleanAttribute });

  /** The `#` token the display is built from. */
  protected abstract readonly token: Signal<string>;

  /** Text shown before and after the number, none by default. */
  protected readonly affixes: Signal<ImsFormatAffixes> = NO_AFFIXES;

  /** The guard on this same field, which has to be shown the value rather than its display. */
  protected readonly pattern = inject(ImsPatternDirective, { self: true, optional: true });

  private readonly element = inject<ElementRef<ImsFormatElement>>(ElementRef).nativeElement;
  private readonly valueAccessors = inject(NG_VALUE_ACCESSOR, { self: true, optional: true });
  private readonly ngControl = inject(NgControl, { optional: true, self: true });
  private readonly destroyRef = inject(DestroyRef);

  /**
   * The canonical text: what the control holds, and what the field shows while focused.
   *
   * It is written from exactly two places — the user's own typing, and a value the application
   * wrote through the value accessor — so it cannot drift away from the control.
   */
  private raw = '';

  /** What was last written to the field. Text that differs from it is an edit not yet read. */
  private written = '';

  /** The formatted text being edited, or `null` while the field is at rest or raw. */
  private typed: ImsTypedText | null = null;

  /** The key behind the edit under way, when it deletes just the character beside the caret. */
  private deletion: ImsTypedDeletion | null = null;

  /** The field as the guard is shown it while the display stays formatted: the raw value. */
  private readonly typedField: ImsPatternField = {
    read: () => {
      this.takeEdit();

      return this.read();
    },
    write: (value, caret) => {
      this.raw = value;
      this.showFormatted({ value, start: caret, end: caret });
    },
    insert: (text) => {
      const { value: shown, selectionStart, selectionEnd } = this.element;
      const start = selectionStart ?? shown.length;
      const after = shown.slice(selectionEnd ?? start);
      const inserted = shown.slice(0, start) + text + after;

      return {
        ...readTypedEdit(this.typed, inserted, start + text.length, this.affixes()),
        insertion: cleanNumeric(text, this.affixes()),
      };
    },
  };

  /** An input method owns the text while it composes, and loses its place if it is rewritten. */
  private composing = false;

  constructor() {
    // A token or symbol that changes while the field sits at rest has to reach the display, and
    // one that changes while the field is edited formatted has to reach what is being typed.
    effect(() => {
      this.token();
      this.affixes();
      this.showFormatted(this.imsFormatPreserveOnFocus() ? this.read() : null);
    });

    this.interceptOnChange();
    this.pattern?.readThrough(() => (this.imsFormatPreserveOnFocus() ? this.typedField : null));
  }

  ngOnInit(): void {
    // Seeds from the DOM, which covers a plain `value` attribute and a form that already wrote
    // its first value before this directive was initialised.
    this.raw = this.element.value;
    this.interceptWriteValue();
    this.showFormatted(null);
  }

  protected onFocus(): void {
    const { value, selectionStart, selectionEnd } = this.element;
    const selected = value !== '' && selectionStart === 0 && selectionEnd === value.length;

    this.showEditable(null);

    // Focus by keyboard selects the whole field, and so may a guard on a zero. A value that was
    // shown rounded is rewritten with all its decimals, which would drop that selection.
    if (selected && this.imsFormatPreserveOnFocus()) {
      this.element.select();
    }
  }

  protected onBeforeInput(event: Event): void {
    const { selectionStart, selectionEnd } = this.element;

    this.deletion =
      event instanceof InputEvent && selectionStart === selectionEnd
        ? (SINGLE_DELETIONS[event.inputType] ?? null)
        : null;
  }

  protected onInput(): void {
    if (this.imsFormatPreserveOnFocus()) {
      this.takeEdit();
      return;
    }

    // The field holds raw text while it is focused, so the value accessor's own `input` listener
    // already hands the control exactly what belongs in it.
    this.raw = this.element.value;
  }

  protected onCompositionStart(): void {
    this.composing = true;
  }

  protected onCompositionEnd(): void {
    this.composing = false;

    if (this.imsFormatPreserveOnFocus()) {
      this.takeEdit();
    }
  }

  protected onBlur(): void {
    this.showFormatted(null);
  }

  /**
   * Formats the raw value into the field: fully at rest, and in its editable form while the user
   * is in it. `selection` is put back if the text under it has to be rewritten.
   */
  private showFormatted(selection: ImsPatternFieldState | null): void {
    if (this.element.ownerDocument.activeElement === this.element) {
      this.showEditable(selection);
      return;
    }

    this.typed = null;
    this.write(formatNumeric(this.raw, this.token(), this.affixes()));
  }

  /** Shows the raw value in the form it is edited in. */
  private showEditable(selection: ImsPatternFieldState | null): void {
    if (this.composing) {
      return;
    }

    if (!this.imsFormatPreserveOnFocus()) {
      this.typed = null;
      this.write(this.raw);
      return;
    }

    const typed = formatTyped(this.raw, this.token(), this.affixes());

    this.typed = typed;
    this.raw = typed.value;
    this.write(typed.text);

    if (selection !== null && this.element.selectionStart !== null) {
      const end = selection.end ?? typed.positions.length;

      this.element.setSelectionRange(textIndexAt(typed, selection.start ?? end), textIndexAt(typed, end));
    }
  }

  /**
   * The raw value and the selection in it, read through the display. It only looks, so it answers
   * the same before and after the edit it finds is taken in.
   */
  private read(): ImsPatternFieldState {
    const { value: text, selectionStart, selectionEnd } = this.element;
    const { typed } = this;

    if (text !== this.written) {
      const caretInText = selectionEnd ?? text.length;
      const { value, caret } = readTypedEdit(typed, text, caretInText, this.affixes(), this.deletion);

      return { value, start: caret, end: caret };
    }

    if (typed === null || selectionStart === null || selectionEnd === null) {
      return { value: this.raw, start: selectionStart, end: selectionEnd };
    }

    return { value: this.raw, start: numberIndexAt(typed, selectionStart), end: numberIndexAt(typed, selectionEnd) };
  }

  /**
   * Takes in what the user has just done to formatted text, and formats it again.
   *
   * The value accessor, the guard and this directive all listen for the same `input`, in an order
   * nothing here decides. Whichever is first gets the edit taken in, and the rest find it done.
   */
  private takeEdit(): void {
    if (this.element.value === this.written) {
      return;
    }

    const edit = this.read();

    this.raw = edit.value;

    if (!this.composing) {
      this.deletion = null;
      this.showFormatted(edit);
    }
  }

  /**
   * Writes the display text, and only when it actually changes. A field whose raw and formatted
   * text are identical is left untouched, so a sibling directive's selection or caret survives.
   */
  private write(text: string): void {
    if (this.element.value !== text) {
      this.element.value = text;
    }

    this.written = text;
  }

  /**
   * Hands the control the raw value where the accessor would have handed it the display.
   *
   * It wraps the value accessors on this element rather than `NgControl.valueAccessor`, which is
   * only chosen in the form directive's first `ngOnChanges`, the same call that registers the
   * listener. The accessors already exist here, whatever order the directives run in.
   */
  private interceptOnChange(): void {
    for (const valueAccessor of this.valueAccessors ?? []) {
      const registerOnChange = valueAccessor.registerOnChange;

      const registerRawOnChange = (onChange: (value: unknown) => void): void => {
        registerOnChange.call(valueAccessor, (value: unknown) => {
          if (!this.imsFormatPreserveOnFocus() || typeof value !== 'string') {
            onChange(value);
            return;
          }

          this.takeEdit();
          onChange(this.raw);
        });
      };

      valueAccessor.registerOnChange = registerRawOnChange;
      this.destroyRef.onDestroy(() => {
        if (valueAccessor.registerOnChange === registerRawOnChange) {
          valueAccessor.registerOnChange = registerOnChange;
        }
      });
    }
  }

  /**
   * Follows values the application writes. The accessor puts the raw value in the DOM; this takes
   * it from there and formats over it, so the model stays the source of truth and the display
   * stays derived. The original is restored on destroy, in case the accessor outlives this.
   */
  private interceptWriteValue(): void {
    const valueAccessor = this.ngControl?.valueAccessor;
    const writeValue = valueAccessor?.writeValue;

    if (!valueAccessor || !writeValue) {
      return;
    }

    const formattingWriteValue = (value: unknown): void => {
      const { value: shown, selectionStart, selectionEnd } = this.element;

      writeValue.call(valueAccessor, value);
      this.raw = this.element.value;
      this.showFormatted(null);

      // An application that hands the value back, as a number say, must not move the caret in text
      // that looks the same as before.
      if (this.typed !== null && this.element.value === shown && selectionStart !== null) {
        this.element.setSelectionRange(selectionStart, selectionEnd);
      }
    };

    valueAccessor.writeValue = formattingWriteValue;
    this.destroyRef.onDestroy(() => {
      if (valueAccessor.writeValue === formattingWriteValue) {
        valueAccessor.writeValue = writeValue;
      }
    });
  }
}

/**
 * Shows a numeric field grouped, and hands it back raw the moment it is focused.
 *
 * The attribute on its own formats as `#,###` — thousands separators, and every decimal the value
 * carries left as it is. A value of its own names another shape, and a shape that names its
 * fraction rounds the display to it.
 *
 * An `imsPattern` on the same field already says how many decimals the number has, so the bare
 * attribute takes its shape from there rather than being told it twice: `decimal` beside it shows
 * `#,###.##`, `integer` shows `#,###`, and a pattern of your own — which need not describe a
 * number at all — leaves the default in place. A token written here outranks all of it.
 *
 * It restricts nothing — pair it with `imsPattern` for a field that must also refuse bad
 * keystrokes.
 *
 * ```html
 * <input imsFormat />
 * <input imsFormat="#,###.##" [(ngModel)]="amount" />
 * <input imsInput imsPattern="decimal" imsFormat [formControl]="premium" />
 * <input imsFormat imsFormatPreserveOnFocus [(ngModel)]="amount" />
 * ```
 */
@Directive({
  selector: 'input[imsFormat], textarea[imsFormat]',
  standalone: true,
})
export class ImsFormatDirective extends ImsFormatBase {
  /**
   * The shape to show. Absent — the bare attribute — means the shape the guard beside it
   * describes, and `#,###` where there is no guard to ask.
   */
  readonly format = input<ImsFormatToken>('', { alias: 'imsFormat' });

  protected readonly token = computed(
    () => this.format() || groupedToken(this.pattern?.fractionDigits() ?? 0),
  );
}

/**
 * The same field, shown as money: `#,###.##`, with a currency symbol only when
 * `imsFormatCurrencyShowSymbol` asks for one.
 *
 * The symbol is the attribute's own value and defaults to `₪`. The shekel goes in front of the
 * number — `₪ 5,000.00` — and any other symbol after it — `5,000.00 $`. It is added as plain text
 * rather than produced by `Intl`, which would wrap it in `U+200F` bidi marks — invisible
 * characters that would sit inside an editable field and travel with everything copied out of it.
 *
 * ```html
 * <input imsFormatCurrency />                                 → 5,000.00
 * <input imsFormatCurrency imsFormatCurrencyShowSymbol />     → ₪ 5,000.00
 * <input imsFormatCurrency="$" imsFormatCurrencyShowSymbol /> → 5,000.00 $
 * ```
 */
@Directive({
  selector: 'input[imsFormatCurrency], textarea[imsFormatCurrency]',
  standalone: true,
})
export class ImsFormatCurrencyDirective extends ImsFormatBase {
  /** The symbol to show. Absent — the bare attribute — means `₪`. */
  readonly symbol = input<string>('', { alias: 'imsFormatCurrency' });

  /** Whether the symbol is shown at all. Absent means the bare number. */
  readonly imsFormatCurrencyShowSymbol = input<boolean, boolean | string | null | undefined>(false, { transform: booleanAttribute });

  protected readonly token = signal(IMS_CURRENCY_FORMAT).asReadonly();

  protected override readonly affixes = computed(() =>
    this.imsFormatCurrencyShowSymbol() ? currencyAffixes(this.symbol()) : {},
  );
}
