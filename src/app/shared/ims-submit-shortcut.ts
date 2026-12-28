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
