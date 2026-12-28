/**
 * Whether a key press is the "submit from anywhere" shortcut: Ctrl+Enter, or
 * Cmd+Enter on a Mac.
 *
 * A control that uses Enter itself leaves this one alone, without stopping its
 * propagation, so whatever surrounds the control can act on it. A control whose
 * focused element is a native button also has to prevent the default, or the
 * browser may turn the key into a click.
 *
 * Alt rules it out: AltGr is reported as Ctrl+Alt on many Windows layouts.
 */
export function isSubmitShortcut(event: KeyboardEvent): boolean {
    return event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.altKey;
}

/** Values still on their way when the shortcut was pressed, by the key press that waits for them. */
const awaitedValues = new WeakMap<KeyboardEvent, Promise<boolean>[]>();

/**
 * Makes the submit wait for a value the control cannot give its form yet, such
 * as typed text it has to look up first. Call it while handling the key press.
 *
 * `ready` resolves to `true` once the form holds the value, or to `false` when
 * the user went back to editing, which drops the submit.
 */
export function delaySubmit(event: KeyboardEvent, ready: Promise<boolean>): void {
    awaitedValues.set(event, [...(awaitedValues.get(event) ?? []), ready]);
}

/** Whether to go on with the submit, once every value `delaySubmit()` announced has settled. */
export async function submitReady(event: KeyboardEvent): Promise<boolean> {
    const settled = await Promise.all(awaitedValues.get(event) ?? []);
    return settled.every(Boolean);
}
