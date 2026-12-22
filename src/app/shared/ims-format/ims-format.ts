/**
 * The numeric display vocabulary shared by `imsFormat`, `imsFormatCurrency` and their pipes.
 *
 * A token describes a *shape*, not a value: how many fraction digits the number is shown with,
 * and whether its integer part is grouped. Everything here is pure text in, text out — nothing
 * about it is Angular-aware, so the directive and the pipe cannot drift apart.
 */

/**
 * Shapes common enough to name, widened so any `#` token is accepted:
 * `###` and `#,###.###` work without being listed.
 */
export type ImsFormatToken = '#,###' | '#,###.#' | '#,###.##' | '###.#' | '###.##' | (string & {});

/** What a bare `imsFormat`, with no value of its own, formats as. */
export const IMS_FORMAT_DEFAULT = '#,###';

/** The shape money is always shown in. */
export const IMS_CURRENCY_FORMAT = '#,###.##';

/** The symbol `imsFormatCurrency` shows, when it shows one, if it is not given one. */
export const IMS_CURRENCY_DEFAULT = '₪';

/** Text placed around a formatted number. */
export interface ImsFormatAffixes {
  readonly prefix?: string;
  readonly suffix?: string;
}

/** Spellings of the shekel, which is written before the number rather than after it. */
const SHEKEL_SYMBOLS = new Set(['₪', 'ILS']);

/**
 * Where a currency symbol goes: the shekel in front — `₪ 5,000.00` — and every other symbol after
 * the number — `5,000.00 $`. An empty symbol means `IMS_CURRENCY_DEFAULT`.
 */
export const currencyAffixes = (symbol: string): ImsFormatAffixes => {
  const resolved = symbol || IMS_CURRENCY_DEFAULT;

  return SHEKEL_SYMBOLS.has(resolved.toUpperCase())
    ? { prefix: `${resolved} ` }
    : { suffix: ` ${resolved}` };
};

/**
 * The grouped token that shows exactly `fractionDigits` decimals: `#,###.##` for two, `#,###` for
 * none — which is `IMS_FORMAT_DEFAULT` itself, so a shape of no decimals and no shape at all read
 * the same.
 *
 * It builds a display out of a shape known as a count rather than as text, which is how
 * `imsPattern` describes the number it guards.
 */
export const groupedToken = (fractionDigits: number): ImsFormatToken =>
  fractionDigits > 0 ? `${IMS_FORMAT_DEFAULT}.${'#'.repeat(fractionDigits)}` : IMS_FORMAT_DEFAULT;

/**
 * Formatting is pinned to `en-US` rather than the injected `LOCALE_ID`, on purpose.
 *
 * The separators have to stay `,` and `.`: the displayed text is unformatted back through
 * `Number()`, and while editing, the field holds exactly the shape `IMS_PATTERN.decimal` lets the
 * user type. A locale that groups with `.`, or writes digits in another script, would break that
 * round trip. `he-IL` produces identical digits and separators, so nothing is lost here today.
 */
const FORMAT_LOCALE = 'en-US';

/** The integer part is `#` groups, optionally followed by a run of `#` after a dot. */
const TOKEN = /^(#{1,3}(?:,#{3})*|#+)(?:\.(#+))?$/;

/** A raw or already-grouped number, and nothing else. */
const NUMERIC_TEXT = /^-?(?:[0-9]+(?:,[0-9]{3})*|[0-9]*)(?:\.[0-9]*)?$/;

/** The most fraction digits `Intl.NumberFormat` will accept. */
const MAX_FRACTION_DIGITS = 20;

/** What a token resolves to once its `#` are counted. */
interface ImsFormatShape {
  readonly grouping: boolean;
  /**
   * How many fraction digits to show, or `null` to keep however many the value already has.
   *
   * A token that says nothing about the fraction — `#,###`, `###` — is not asking for whole
   * numbers. It is asking for grouping and nothing else, so the decimals survive untouched.
   */
  readonly fractionDigits: number | null;
}

const shapeOf = (token: string): ImsFormatShape | null => {
  const match = TOKEN.exec(token);

  if (match === null) {
    return null;
  }

  return {
    grouping: match[1].includes(','),
    fractionDigits: match[2]?.length ?? null,
  };
};

/** How many fraction digits a raw numeric string carries, trailing zeros included. */
const fractionDigitsOf = (numeric: string): number => {
  const dot = numeric.indexOf('.');

  return dot === -1 ? 0 : Math.min(numeric.length - dot - 1, MAX_FRACTION_DIGITS);
};

/** The default shape, resolved once — also the fallback for a token that does not parse. */
const DEFAULT_SHAPE = shapeOf(IMS_FORMAT_DEFAULT) as ImsFormatShape;

const formatters = new Map<string, Intl.NumberFormat>();

/** One `Intl.NumberFormat` per distinct shape; building one per keystroke is not free. */
const formatterFor = (grouping: boolean, fractionDigits: number): Intl.NumberFormat => {
  const key = `${grouping}:${fractionDigits}`;
  const cached = formatters.get(key);

  if (cached !== undefined) {
    return cached;
  }

  const formatter = new Intl.NumberFormat(FORMAT_LOCALE, {
    useGrouping: grouping,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });

  formatters.set(key, formatter);

  return formatter;
};

/**
 * Strips a displayed value back to the characters a number is made of, removing grouping
 * separators, a currency symbol and the space beside it in one pass.
 */
export const unformatNumeric = (text: string): string => text.replace(/[^0-9.-]/g, '');

/**
 * The bare number inside a raw or displayed value, its affixes and grouping removed, or `null`
 * when the text is empty or is not a number.
 */
const numericBody = (value: string, { prefix = '', suffix = '' }: ImsFormatAffixes): string | null => {
  const text = value.trim();

  if (text === '') {
    return null;
  }

  const unprefixed = prefix !== '' && text.startsWith(prefix.trim()) ? text.slice(prefix.trim().length) : text;
  const body =
    suffix !== '' && unprefixed.endsWith(suffix.trim())
      ? unprefixed.slice(0, -suffix.trim().length).trim()
      : unprefixed.trim();

  return NUMERIC_TEXT.test(body) ? unformatNumeric(body) : null;
};

/**
 * Renders `value` in the shape `token` describes, with `prefix` in front and `suffix` after it.
 *
 * A token that fixes the fraction — `#,###.##` — pads and rounds to that many digits. A token
 * that does not — `#,###` — only groups, and leaves every decimal the value carries in place.
 *
 * Returns `value` **unchanged** when it is empty or is not a number: prose in a `textarea`, a
 * half-typed `-`, and a value the application wrote in some other notation are all left exactly
 * as they are rather than being coerced into a zero.
 *
 * Idempotent — an already formatted value has its affixes and grouping removed before it is
 * measured, so formatting twice is formatting once.
 */
export function formatNumeric(
  value: string,
  token: string,
  { prefix = '', suffix = '' }: ImsFormatAffixes = {},
): string {
  const numeric = numericBody(value, { prefix, suffix });

  if (numeric === null) {
    return value;
  }

  const number = Number(numeric);

  if (!Number.isFinite(number)) {
    return value;
  }

  const shape = shapeOf(token) ?? DEFAULT_SHAPE;
  const fractionDigits = shape.fractionDigits ?? fractionDigitsOf(numeric);

  return prefix + formatterFor(shape.grouping, fractionDigits).format(number) + suffix;
}

/** A number at any point of being typed: a lone minus, a trailing dot and a missing zero included. */
const TYPED_NUMBER = /^-?[0-9]*(?:\.[0-9]*)?$/;

/** A value as it is shown while it is being typed. */
export interface ImsTypedText {
  /** What the field shows. */
  readonly text: string;
  /** The value behind it, with nothing in it the user did not type. */
  readonly value: string;
  /** What the token adds to the end of the value to fill its fraction: `.00` after `1234`. */
  readonly padding: string;
  /** Whether the token names its fraction, so that the decimal point is always there. */
  readonly fixedFraction: boolean;
  /**
   * Where each character of the number — `value`, then `padding` — sits in `text`. Whatever is not
   * listed, a separator or a currency symbol, is not part of the number and cannot be edited.
   */
  readonly positions: readonly number[];
}

/** The key that deleted the one character beside the caret. */
export type ImsTypedDeletion = 'backward' | 'forward';

/** A value and the place of the caret in the number it is shown as, padding included. */
export interface ImsTypedEdit {
  readonly value: string;
  readonly caret: number;
}

/**
 * Text as a value: a whole number that arrives formatted, such as one pasted from another field,
 * loses its grouping and its symbol.
 *
 * Anything else is left exactly as it is. That includes a comma that does not group thousands:
 * dropping it would quietly turn `1234,5` into `12345`. It also includes a space at either end,
 * which may be the start of a second word.
 */
export const cleanNumeric = (text: string, affixes: ImsFormatAffixes): string =>
  text === text.trim() ? numericBody(text, affixes) || text : text;

/** What fills a half-typed fraction up to `digits`. A sign or a point alone is not filled yet. */
const fractionPadding = (numeric: string, digits: number | null): string => {
  if (digits === null || !/[0-9]/.test(numeric)) {
    return '';
  }

  return numeric.includes('.')
    ? '0'.repeat(Math.max(digits - fractionDigitsOf(numeric), 0))
    : `.${'0'.repeat(digits)}`;
};

/**
 * Renders a value that is still being typed: grouped, with its affixes, and with its fraction
 * filled up to the token, so `1234` under `#,###.##` is `1,234.00` from its first digit on.
 *
 * The zeros it fills in are kept apart as `padding`. They are shown, but they are not the value's,
 * and they give way to the digits typed over them.
 *
 * It never rounds. A value with more decimals than the token shows all of them, because an edit
 * made to a rounded number would lose the digits that were not on screen.
 *
 * It works on the text rather than through `Number`, so a half-typed `-` or `1234.` keeps its
 * shape. Like `formatNumeric`, it leaves a value that is not a number unchanged.
 */
export const formatTyped = (value: string, token: string, affixes: ImsFormatAffixes): ImsTypedText => {
  const numeric = cleanNumeric(value, affixes);

  if (numeric === '' || !TYPED_NUMBER.test(numeric)) {
    const positions = Array.from({ length: value.length }, (_, index) => index);

    return { text: value, value, padding: '', fixedFraction: false, positions };
  }

  const { grouping, fractionDigits } = shapeOf(token) ?? DEFAULT_SHAPE;
  const padding = fractionPadding(numeric, fractionDigits);
  const number = numeric + padding;
  const integerStart = number.startsWith('-') ? 1 : 0;
  const dot = number.indexOf('.');
  const integerEnd = dot === -1 ? number.length : dot;
  const positions: number[] = [];
  let text = affixes.prefix ?? '';

  for (let index = 0; index < number.length; index++) {
    if (grouping && index > integerStart && index < integerEnd && (integerEnd - index) % 3 === 0) {
      text += ',';
    }

    positions.push(text.length);
    text += number[index];
  }

  return {
    text: text + (affixes.suffix ?? ''),
    value: numeric,
    padding,
    fixedFraction: fractionDigits !== null,
    positions,
  };
};

/** The place in the number that a place in the shown text stands for. */
export const numberIndexAt = ({ positions }: ImsTypedText, textIndex: number): number =>
  positions.filter((position) => position < textIndex).length;

/** The place in the shown text right after the character that comes before `numberIndex`. */
export const textIndexAt = ({ positions }: ImsTypedText, numberIndex: number): number => {
  if (positions.length === 0) {
    return 0;
  }

  return numberIndex <= 0 ? positions[0] : positions[Math.min(numberIndex, positions.length) - 1] + 1;
};

/** Joins the two sides of the caret into a value, following the caret when that cleans it. */
const joinAtCaret = (before: string, after: string, affixes: ImsFormatAffixes): ImsTypedEdit => {
  const joined = before + after;
  const value = cleanNumeric(joined, affixes);

  return { value, caret: value === joined ? before.length : unformatNumeric(before).length };
};

/**
 * Where the text inserted up to the end of `before` starts, given that its first `kept` characters
 * match what was there already.
 *
 * A grouped number pasted over text it shares its first digits with looks as if those digits had
 * stayed, which leaves a run like `,234` that cannot be cleaned by itself. The whole number is
 * found by stepping back over them.
 */
const insertionStart = (before: string, kept: number, affixes: ImsFormatAffixes): number => {
  if (!before.includes(',', kept)) {
    return kept;
  }

  for (let start = kept; start >= 0; start--) {
    const inserted = before.slice(start);

    if (cleanNumeric(inserted, affixes) !== inserted) {
      return start;
    }
  }

  return kept;
};

/**
 * Deletes a run of the number, given by its two ends.
 *
 * Only what the value holds can go. A zero of the padding, or the point of a fraction that is always
 * shown, would be put straight back, so the key moves the caret past it and leaves the value alone:
 * Backspace from the end of `1,234.00` reaches the `4` in four strokes. Taking the point out
 * instead would turn `1,234.50` into `12,345.00`.
 */
const deleteTyped = (
  { value, padding, fixedFraction }: ImsTypedText,
  start: number,
  end: number,
  deletion: ImsTypedDeletion | null,
  affixes: ImsFormatAffixes,
): ImsTypedEdit => {
  const number = value + padding;
  // Only a separator or a part of the symbol went, so the key takes the character beyond it.
  const beside = start === end;
  const from = beside && deletion === 'backward' ? Math.max(start - 1, 0) : start;
  const to = beside && deletion === 'forward' ? Math.min(end + 1, number.length) : end;
  const before = value.slice(0, from);
  const after = value.slice(to);
  const keepsPoint = fixedFraction && after !== '' && number.slice(from, to) === '.';

  if (keepsPoint || before + after === value) {
    return { value, caret: deletion === 'forward' ? to : from };
  }

  return joinAtCaret(before, after, affixes);
};

/**
 * Reads the value back out of text the user has just edited.
 *
 * It finds what changed since `shown` was written and applies that change to the value, rather
 * than stripping separators from the text as a whole. The separators the format wrote are
 * recognised by their place, so they never reach the value, even once the text stops being a
 * number: an `a` typed into `1,234` makes the value `1234a`.
 *
 * Text typed into the padding makes the padding in front of it real: a `5` typed after `1,234.0`
 * makes the value `1234.05`.
 *
 * @param shown what the field showed before the edit, or `null` when that was not typed text.
 * @param text what the field holds now.
 * @param caret where the edit left the caret, which is where the changed run ends.
 * @param deletion the key behind the edit, when it was one that deletes a single character.
 */
export const readTypedEdit = (
  shown: ImsTypedText | null,
  text: string,
  caret: number,
  affixes: ImsFormatAffixes,
  deletion: ImsTypedDeletion | null = null,
): ImsTypedEdit => {
  const after = text.slice(caret);

  // Text that was replaced outright shares nothing with what was there before.
  if (shown === null || !shown.text.endsWith(after)) {
    return joinAtCaret(text.slice(0, caret), after, affixes);
  }

  const changeEnd = shown.text.length - after.length;
  const limit = Math.min(caret, changeEnd);
  let kept = 0;

  while (kept < limit && shown.text[kept] === text[kept]) {
    kept++;
  }

  const changeStart = insertionStart(text.slice(0, caret), kept, affixes);
  const inserted = cleanNumeric(text.slice(changeStart, caret), affixes);
  const start = numberIndexAt(shown, changeStart);
  const end = numberIndexAt(shown, changeEnd);

  if (inserted === '') {
    return deleteTyped(shown, start, end, deletion, affixes);
  }

  const number = shown.value + shown.padding;

  // The point of a fraction that is always shown is already there, so typing it steps over it.
  if (inserted === '.' && start === end && shown.fixedFraction && number[end] === '.') {
    return { value: shown.value, caret: end + 1 };
  }

  return joinAtCaret(number.slice(0, start) + inserted, shown.value.slice(end), affixes);
};
