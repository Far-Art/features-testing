import {
  ChangeDetectionStrategy,
  booleanAttribute,
  Component,
  computed,
  Directive,
  forwardRef,
  OnDestroy,
  OnInit,
  inject,
  input,
  signal,
} from '@angular/core';
import { CdkDragHandle } from '@angular/cdk/drag-drop';
import {
  IMS_READONLY_HOST_PARENT,
  IMS_READONLY_STATE,
  ImsReadonlyStateProvider,
  resolveImsReadonly,
} from '../../shared/readonly.directive';
import { ImsDialogSection, ImsDialogSectionRegistry } from './ims-dialog-section-registry';
import {
  IMS_DIALOG_CONFIG,
  ImsDialogRuntimeConfig,
  ImsDialogTitleAlign,
} from './ims-dialog.types';

@Directive()
abstract class ImsDialogSectionBase implements OnInit, OnDestroy {
  /**
   * Marks a section created by the internal dialog shell.
   *
   * Generated sections do not register as caller-provided sections and
   * therefore cannot suppress themselves.
   *
   * @internal
   */
  readonly generated = input(false);

  private readonly registry = inject(ImsDialogSectionRegistry, { optional: true });
  private unregister: (() => void) | null = null;
  private destroyed = false;

  protected abstract readonly section: ImsDialogSection;

  ngOnInit(): void {
    if (!this.generated()) {
      queueMicrotask(() => {
        if (!this.destroyed) {
          this.unregister = this.registry?.register(this.section) ?? null;
        }
      });
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.unregister?.();
  }
}

/**
 * Projects the dialog heading and acts as the primary drag handle.
 *
 * Project title text through the component body. This component declares no
 * Angular outputs; dialog results flow through `ImsDialogRef.closed`.
 */
@Component({
  selector: 'ims-dialog-title',
  standalone: true,
  imports: [CdkDragHandle],
  template: `
    <div class="ims-dialog-title__inner" cdkDragHandle>
      @if (icon()) {
        <span class="ims-dialog-title__icon material-symbols-sharp" aria-hidden="true">
          {{ icon() }}
        </span>
      }
      <span class="ims-dialog-title__text"><ng-content /></span>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'ims-dialog-title',
    role: 'heading',
    '[attr.aria-level]': '2',
    '[class.ims-dialog-title--center]': 'align() === "center"',
  },
})
export class ImsDialogTitle extends ImsDialogSectionBase {
  /**
   * Optional Material icon ligature rendered before the projected title.
   *
   * @defaultValue `null`
   */
  readonly icon = input<string | null>(null);

  /**
   * Places the title text at the inline start of the row, or centers it on
   * the full dialog width rather than on the room left beside the close X.
   * The icon stays at the inline start either way.
   *
   * @defaultValue `'start'`
   */
  readonly align = input<ImsDialogTitleAlign>('start');
  protected readonly section = 'title' as const;
}

/**
 * Projects caller-owned controls into a full-width toolbar row beneath the
 * title.
 *
 * The shell keeps its X close control in the title row. This component has no
 * public inputs or Angular outputs.
 */
@Component({
  selector: 'ims-dialog-toolbar',
  standalone: true,
  template: `<ng-content />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'ims-dialog-toolbar',
    role: 'toolbar',
  },
})
export class ImsDialogToolbar {}

/**
 * Projects the primary, scrollable dialog body.
 *
 * When omitted, the shell wraps the complete supplied component in a generated
 * content section. The content host owns scrolling directly. Its readonly
 * inputs can refine or explicitly override the dialog state.
 */
@Component({
  selector: 'ims-dialog-content',
  standalone: true,
  template: `<ng-content />`,
  providers: [
    {
      provide: IMS_READONLY_STATE,
      useExisting: forwardRef(() => ImsDialogContent),
    },
    {
      // The dialog's own state, for a `ReadonlyDirective` on this same host.
      provide: IMS_READONLY_HOST_PARENT,
      useFactory: (): ImsReadonlyStateProvider => {
        const config = inject(IMS_DIALOG_CONFIG, { optional: true });
        return {
          readonlySignal: config?.readonlySignal ?? signal(false),
          lockedSignal: config?.lockedSignal ?? signal(false),
        };
      },
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'ims-dialog-content',
    '[class.ims-readonly]': 'readonlySignal()',
    '[class.ims-readonly-locked]': 'lockedSignal()',
    '[attr.disabled]': 'readonlySignal() ? "" : null',
    '[attr.ims-readonly-provider]': 'inherited() ? null : readonlySignal()',
    '[attr.ims-readonly-inherited]': 'inherited() ? readonlySignal() : null',
    // A dialog's lock starts here: no provider sits above the content.
    '[attr.ims-readonly-lock-provider]': 'lockedSignal() ? "" : null',
  },
})
export class ImsDialogContent extends ImsDialogSectionBase implements ImsReadonlyStateProvider {
  protected readonly section = 'content' as const;
  private readonly config = inject(IMS_DIALOG_CONFIG, { optional: true }) as
    | ImsDialogRuntimeConfig
    | null;
  /** Local readonly state. `null` and `undefined` inherit the dialog state. Ignored while the dialog is locked. */
  readonly localReadonly = input<boolean | null | undefined>(null, { alias: 'ims-readonly' });

  /** Allows the local state to replace an inherited readonly dialog state. Never applies under a lock. */
  readonly overrideDialogReadonly = input<boolean, boolean | string | null | undefined>(false, {
    alias: 'ims-readonly-override-parent',
    transform: booleanAttribute,
  });

  private readonly state = computed(() =>
    resolveImsReadonly(
      {
        readonly: this.config?.readonlySignal() ?? false,
        locked: this.config?.lockedSignal() ?? false,
      },
      {
        readonly: this.localReadonly(),
        overrideParent: this.overrideDialogReadonly(),
        locked: false,
      },
    ),
  );

  /**
   * Whether the effective state is the dialog's: the dialog is locked, no local
   * value is set, or the local `false` sits under a readonly dialog it may not
   * override.
   */
  protected readonly inherited = computed(() => this.state().inherited);

  readonly readonlySignal = computed(() => this.state().readonly);

  /** True while the dialog is locked. Passed on to every provider inside the content. */
  readonly lockedSignal = computed(() => this.state().locked);
}

/**
 * Projects caller-owned footer actions.
 *
 * Its presence suppresses actions generated by confirmation or read-only
 * modes. This component has no public inputs or Angular outputs; actions close
 * the dialog through `ImsDialogRef`.
 */
@Component({
  selector: 'ims-dialog-actions',
  standalone: true,
  template: `<ng-content />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'ims-dialog-actions',
  },
})
export class ImsDialogActions extends ImsDialogSectionBase {
  protected readonly section = 'actions' as const;
}
