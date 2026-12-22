import { WritableSignal, signal } from '@angular/core';
import { Observable, map } from 'rxjs';

interface DialogRefAdapter {
  readonly closed: Observable<unknown>;
  readonly overlayRef: {
    readonly overlayElement: HTMLElement;
  };
  close(result?: unknown): void;
}

export class ImsDialogRef<R = unknown> {
  /** CDK overlay pane element containing the dialog shell. */
  readonly panelElement: HTMLElement;

  readonly closed: Observable<R>;

  constructor(
    private readonly dialogRef: DialogRefAdapter,
    confirmation: boolean,
    private readonly readonlyState: WritableSignal<boolean> = signal(false),
    private readonly lockedState: WritableSignal<boolean> = signal(false),
  ) {
    this.panelElement = dialogRef.overlayRef.overlayElement;
    this.closed = (
      confirmation ? dialogRef.closed.pipe(map((result) => Boolean(result))) : dialogRef.closed
    ) as Observable<R>;
  }

  /**
   * Closes the dialog.
   *
   * @param result Value `closed` emits. Without one, the dialog closes with
   * what the content component's `onDismiss()` returns, if it declares one.
   */
  close(result?: R): void {
    this.dialogRef.close(result);
  }

  /**
   * Updates the dialog's live readonly state.
   *
   * Readonly affects the dialog content and generated actions while leaving
   * the title, toolbar, and close control interactive. While the dialog is
   * locked, `false` takes effect only once the lock is lifted.
   */
  setReadonly(state = true): void {
    this.readonlyState.set(state);
  }

  /**
   * Locks or unlocks the dialog's content.
   *
   * A locked dialog is readonly whatever `setReadonly()` or its content asks
   * for, and `ims-readonly-override-parent` has no effect inside it. Unlocking
   * returns it to the state `setReadonly()` last set.
   */
  setLocked(state = true): void {
    this.lockedState.set(state);
  }
}
