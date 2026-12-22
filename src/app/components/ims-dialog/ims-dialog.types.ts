import { DialogConfig } from '@angular/cdk/dialog';
import { ComponentType } from '@angular/cdk/portal';
import { InjectionToken, Signal } from '@angular/core';

export type ImsDialogSeverity = 'info' | 'success' | 'warning' | 'danger';
export type ImsDialogMode = 'standard' | 'confirmation' | 'readonly' | 'confirmation-readonly';
/** Inline placement of the title text and icon within the title row. */
export type ImsDialogTitleAlign = 'start' | 'center';
/** Structured, component, message, or text content accepted by dialog severity methods. */
export type ImsDialogContentType<C = unknown> =
  | ComponentType<C>
  | IBaseOutput
  | IMessage[]
  | string[]
  | string;
export type ImsDialogConfirmationLabels =
  'yes_no' | 'approve_cancel' | { readonly yes: string; readonly no: string };

/** Structured result content rendered by the dialog shell. */
export interface IBaseOutput {
  resultCode: number;
  resultDesc: string;
  messages: IMessage[];
}

export interface IMessage {
  level: number;
  message: string;
}

export interface ImsDialogResolvedConfirmationLabels {
  readonly yes: string;
  readonly no: string;
}

/**
 * Angular CDK dialog configuration accepted by the builder `config()` methods,
 * extended with IMS options.
 */
export interface ImsDialogConfig<D = unknown> extends DialogConfig<D> {
  /**
   * Text of the generated Close action. An empty or whitespace-only label
   * keeps the default.
   *
   * @defaultValue `'סגור'`
   */
  readonly closeButtonLabel?: string;
}

/** Options accepted by the builder `asReadonly()` method. */
export interface ImsDialogReadonlyOptions {
  /**
   * Locks the content: it stays readonly whatever it asks for, and
   * `ims-readonly-override-parent` has no effect inside it.
   * `ImsDialogRef.setReadonly(false)` can't lift the lock;
   * `ImsDialogRef.setLocked(false)` can.
   *
   * @defaultValue `false`
   */
  readonly locked?: boolean;
}

export interface ImsDialogRuntimeConfig<D = unknown> {
  readonly severity: ImsDialogSeverity;
  readonly mode: ImsDialogMode;
  /** Effective readonly state: readonly, or locked. */
  readonly readonlySignal: Signal<boolean>;
  /** Whether the content is locked readonly. */
  readonly lockedSignal: Signal<boolean>;
  readonly content: ImsDialogContentType | null;
  readonly title: string;
  readonly icon: string | null;
  /** Alignment of the generated title. */
  readonly titleAlign: ImsDialogTitleAlign;
  readonly confirmationLabels: ImsDialogResolvedConfirmationLabels | null;
  /** Text of the generated Close action. */
  readonly closeButtonLabel: string;
  readonly data: D;
  readonly direction: 'ltr' | 'rtl';
  readonly dragBoundary: HTMLElement | string;
  /** Supporting text lines rendered beneath structured content. */
  readonly details: readonly string[];
}

export interface ImsDialogOpenOptions {
  readonly severity: ImsDialogSeverity;
  readonly content: ImsDialogContentType | null;
  readonly details: readonly string[];
  readonly title: string;
  readonly titleAlign: ImsDialogTitleAlign;
  readonly iconRequested: boolean;
  /** Icon shown in the generated title: the `withIcon()` name or the entrypoint default. */
  readonly iconName: string;
  readonly mode: ImsDialogMode;
  /** Whether the dialog opens locked, from `asReadonly({ locked: true })`. */
  readonly locked: boolean;
  readonly confirmationLabels: ImsDialogConfirmationLabels | null;
  readonly data: unknown;
  readonly hasData: boolean;
  readonly insideClassName: string | null;
  readonly config: ImsDialogConfig;
}

/**
 * Hook a dialog content component declares to choose the result of a close
 * without a value.
 *
 * The dialog looks for the method on any content component, so implementing
 * this interface or extending `ImsAbstractDialog` is optional.
 *
 * @typeParam R - Result the dialog closes with.
 */
export interface ImsDialogOnDismiss<R = unknown> {
  /**
   * Called while the dialog closes without a value: through the X control,
   * the generated Close action, Escape, a backdrop click, or
   * `ImsDialogRef.close()` without a result.
   *
   * @returns The result `ImsDialogRef.closed` emits. Confirmation dialogs
   * convert it to a boolean.
   */
  onDismiss(): R | undefined;
}

export const IMS_DIALOG_DATA = new InjectionToken<unknown>('IMS_DIALOG_DATA');

export const IMS_DIALOG_CONFIG = new InjectionToken<ImsDialogRuntimeConfig>('IMS_DIALOG_CONFIG');

/** Live readonly state available to components rendered inside an IMS dialog. */
export const IMS_DIALOG_READONLY = new InjectionToken<Signal<boolean>>('IMS_DIALOG_READONLY');

export function resolveConfirmationLabels(
  labels: ImsDialogConfirmationLabels,
): ImsDialogResolvedConfirmationLabels {
  if (labels === 'yes_no') {
    return { yes: 'כן', no: 'לא' };
  }

  if (labels === 'approve_cancel') {
    return { yes: 'אשר', no: 'בטל' };
  }

  return labels;
}

/** Narrows a value to the structured result content rendered by the shell. */
export function isBaseOutput(content: unknown): content is IBaseOutput {
  if (typeof content !== 'object' || content === null || Array.isArray(content)) return false;

  const candidate = content as Partial<IBaseOutput>;
  return (
    typeof candidate.resultCode === 'number' &&
    typeof candidate.resultDesc === 'string');
}

/** Narrows a value to the message-row content rendered by the shell. */
export function isMessageArray(content: unknown): content is IMessage[] {
  return Array.isArray(content) && content.every(isImsDialogMessage);
}

/** Narrows a value to the plain text content rendered by the shell. */
export function isImsDialogStringArray(content: unknown): content is string[] {
  return Array.isArray(content) && content.every((item) => typeof item === 'string');
}

function isImsDialogMessage(content: unknown): content is IMessage {
  if (typeof content !== 'object' || content === null) return false;

  const candidate = content as Partial<IMessage>;
  return typeof candidate.level === 'number' && typeof candidate.message === 'string';
}
