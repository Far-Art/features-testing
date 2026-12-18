import { ImsDialogRef } from './ims-dialog-ref';
import {
  ImsDialogConfig,
  ImsDialogConfirmationLabels,
  ImsDialogContentType,
  ImsDialogMode,
  ImsDialogOpenOptions,
  ImsDialogReadonlyOptions,
  ImsDialogSeverity,
  ImsDialogTitleAlign,
} from './ims-dialog.types';

export interface ImsDialogBuilderHost {
  openFromBuilder(options: ImsDialogOpenOptions): ImsDialogRef<unknown>;
}

/**
 * Reduced builder surface returned by `ImsDialogService.error()`.
 *
 * An error dialog renders text rather than a component and always closes
 * without a result, so the data, confirmation, and readonly options of the
 * full builder are not offered.
 */
export interface ImsDialogErrorBuilder {
  /**
   * Replaces the default `תקלה` title.
   *
   * @param text Text displayed in the generated title section, or an empty
   * string to open the dialog without a title row.
   * @returns This builder for continued chaining.
   */
  title(text: string): ImsDialogErrorBuilder;

  /**
   * Aligns the generated title.
   *
   * @param align `'center'` centers the title text on the dialog width,
   * with the icon kept at the inline start; `'start'` is the default.
   * @returns This builder for continued chaining.
   */
  titleAlign(align: ImsDialogTitleAlign): ImsDialogErrorBuilder;

  /**
   * Adds an icon to the generated title.
   *
   * @param materialSymbolName Optional Material icon ligature name;
   * `release_alert` is used when it is omitted.
   * @returns This builder for continued chaining.
   */
  withIcon(materialSymbolName?: string): ImsDialogErrorBuilder;

  /**
   * Adds supporting text beneath the error content.
   *
   * @param lines Text lines, such as the URL a failed request was sent to.
   * Calls append to earlier lines; empty lines are dropped.
   * @returns This builder for continued chaining.
   */
  withDetails(...lines: string[]): ImsDialogErrorBuilder;

  /**
   * Opens the dialog inside an element instead of the viewport.
   *
   * @param className A single class name without a leading period.
   * @returns This builder for continued chaining.
   */
  inside(className: string): ImsDialogErrorBuilder;

  /**
   * Applies Angular CDK dialog configuration and IMS options.
   *
   * @param config CDK configuration used when opening the dialog, optionally
   * with `closeButtonLabel` to replace the `סגור` text of the Close action.
   * @returns This builder for continued chaining.
   */
  config<D = unknown>(config: ImsDialogConfig<D>): ImsDialogErrorBuilder;

  /**
   * Opens the configured dialog.
   *
   * @returns A reference whose `closed` observable emits `undefined`.
   */
  open(): ImsDialogRef<undefined>;
}

/**
 * Fluent configuration object returned by the severity methods on
 * `ImsDialogService`.
 *
 * @typeParam C - Component type rendered inside the dialog.
 * @typeParam Confirmation - Whether the builder returns a boolean confirmation reference.
 */
export class ImsDialogBuilder<C = unknown, Confirmation extends boolean = false> {
  private customData: unknown;
  private hasCustomData = false;
  private dialogConfig: ImsDialogConfig<unknown> = {};
  private dialogTitle = '';
  private dialogTitleAlign: ImsDialogTitleAlign = 'start';
  private hasIcon = false;
  private materialIconName: string | null = null;
  private readonly detailLines: string[] = [];
  private dialogMode: ImsDialogMode = 'standard';
  private locked = false;
  private labels: ImsDialogConfirmationLabels | null = null;
  private insideClassName: string | null = null;

  constructor(
    private readonly host: ImsDialogBuilderHost,
    private readonly content: ImsDialogContentType<C> | null,
    private readonly severity: ImsDialogSeverity,
    private readonly defaultIconName: string,
  ) {}

  /**
   * Supplies data to the opened component.
   *
   * When `config.data` is also present, both objects are shallow-merged and
   * values from this method take precedence for duplicate keys. The resolved
   * value is injectable through both `IMS_DIALOG_DATA` and CDK `DIALOG_DATA`.
   *
   * @param data Object made available to the dialog content.
   * @returns This builder for continued chaining.
   */
  data<D extends object>(data: D): ImsDialogBuilder<C, Confirmation> {
    this.customData = data;
    this.hasCustomData = true;
    return this;
  }

  /**
   * Applies Angular CDK dialog configuration and IMS options.
   *
   * IMS defaults are used for omitted properties. Caller panel classes and
   * providers are preserved, while `data` participates in the IMS data merge.
   * A later call replaces the configuration supplied by an earlier call.
   *
   * `closeButtonLabel` replaces the `סגור` text of the generated Close action.
   * It has no effect when the supplied component owns `ims-dialog-actions`.
   *
   * @param config CDK configuration used when opening the dialog.
   * @returns This builder for continued chaining.
   */
  config<D = unknown>(config: ImsDialogConfig<D>): ImsDialogBuilder<C, Confirmation> {
    this.dialogConfig = config as ImsDialogConfig<unknown>;
    return this;
  }

  /**
   * Replaces the default title of the current severity.
   *
   * The value is ignored when the supplied component renders its own
   * `ims-dialog-title`.
   *
   * @param text Text displayed in the generated title section, or an empty
   * string to open the dialog without a title row.
   * @returns This builder for continued chaining.
   */
  title(text: string): ImsDialogBuilder<C, Confirmation> {
    this.dialogTitle = text;
    return this;
  }

  /**
   * Aligns the generated title.
   *
   * The value is ignored when the supplied component renders its own
   * `ims-dialog-title`; that title takes its `align` input instead.
   *
   * @param align `'center'` centers the title text on the dialog width,
   * with the icon kept at the inline start; `'start'` is the default.
   * @returns This builder for continued chaining.
   */
  titleAlign(align: ImsDialogTitleAlign): ImsDialogBuilder<C, Confirmation> {
    this.dialogTitleAlign = align;
    return this;
  }

  /**
   * Adds an icon to the generated title.
   *
   * Omitting the name selects the default Material icon for the current
   * severity. A component-provided `ims-dialog-title` takes precedence over
   * both the generated title and icon.
   *
   * @param materialSymbolName Optional Material icon ligature name.
   * @returns This builder for continued chaining.
   */
  withIcon(materialSymbolName?: string): ImsDialogBuilder<C, Confirmation> {
    this.hasIcon = true;
    this.materialIconName = materialSymbolName?.trim() || null;
    return this;
  }

  /**
   * Adds supporting text beneath the structured content.
   *
   * Each line renders as its own muted paragraph after the result, messages,
   * or text, such as the URL a failed request was sent to. Calls append to the
   * lines of earlier calls; lines are trimmed and empty lines are dropped.
   * Component content renders its own body and ignores details.
   *
   * @param lines Text lines displayed beneath the content.
   * @returns This builder for continued chaining.
   */
  withDetails(...lines: string[]): ImsDialogBuilder<C, Confirmation> {
    this.detailLines.push(...lines.map((line) => line.trim()).filter(Boolean));
    return this;
  }

  /**
   * Opens the dialog inside an element instead of the viewport.
   *
   * The first element inside `body` with the provided class becomes both the
   * initial positioning origin and the drag boundary. Inside dialogs open
   * without a backdrop and follow their boundary when the page scrolls.
   *
   * @param className A single class name without a leading period.
   * @returns This builder for continued chaining.
   */
  inside(className: string): ImsDialogBuilder<C, Confirmation> {
    this.insideClassName = className.trim();
    return this;
  }

  /**
   * Configures the dialog as a boolean confirmation.
   *
   * Generated affirmative and negative actions are added unless the supplied
   * component owns `ims-dialog-actions`. The returned reference emits `true`
   * for an affirmative close and `false` for all negative or empty closes.
   *
   * @param labels Built-in label set or custom affirmative/negative labels.
   * @returns This builder narrowed to a boolean confirmation result.
   */
  asConfirmation(labels: ImsDialogConfirmationLabels): ImsDialogBuilder<C, true> {
    this.dialogMode = this.dialogMode === 'readonly' || this.dialogMode === 'confirmation-readonly'
      ? 'confirmation-readonly'
      : 'confirmation';
    this.labels = labels;
    return this as unknown as ImsDialogBuilder<C, true>;
  }

  /**
   * Configures generated chrome for a read-only dialog.
   *
   * A Close action is generated when the supplied component does not render
   * `ims-dialog-actions`. The readonly state is provided only to
   * `ims-dialog-content`, leaving the title, toolbar, and actions interactive.
   *
   * @param options `locked: true` locks the content readonly, so nothing in it
   * can become editable until `ImsDialogRef.setLocked(false)`.
   * @returns This builder for continued chaining.
   */
  asReadonly(options: ImsDialogReadonlyOptions = {}): ImsDialogBuilder<C, Confirmation> {
    this.dialogMode =
      this.dialogMode === 'confirmation' || this.dialogMode === 'confirmation-readonly'
        ? 'confirmation-readonly'
        : 'readonly';
    this.locked = options.locked ?? false;
    return this;
  }

  /**
   * Opens the configured dialog.
   *
   * @typeParam R - Result accepted by `ImsDialogRef.close()` for a standard dialog.
   * @returns A boolean reference in confirmation mode; otherwise a reference
   * that emits `R` or `undefined`.
   */
  open<R = unknown>(): Confirmation extends true
    ? ImsDialogRef<boolean>
    : ImsDialogRef<R | undefined> {
    return this.host.openFromBuilder({
      severity: this.severity,
      content: this.content,
      details: [...this.detailLines],
      title: this.dialogTitle,
      titleAlign: this.dialogTitleAlign,
      iconRequested: this.hasIcon,
      iconName: this.materialIconName ?? this.defaultIconName,
      mode: this.dialogMode,
      locked: this.locked,
      confirmationLabels: this.labels,
      data: this.customData,
      hasData: this.hasCustomData,
      insideClassName: this.insideClassName,
      config: this.dialogConfig,
    }) as Confirmation extends true ? ImsDialogRef<boolean> : ImsDialogRef<R | undefined>;
  }

}
