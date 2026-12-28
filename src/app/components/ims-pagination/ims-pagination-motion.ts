import {ImsPaginationSlot} from './ims-pagination.utils';

/** What the row of page buttons shows. */
export interface ImsPaginationView {
    readonly pageCount: number | null;
    readonly slots: readonly ImsPaginationSlot[];
    /** Slot of the current page, where the square is. */
    readonly currentSlot: number;
}

/**
 * The easing is on the whole effect and the keyframes are linear, so a keyframe
 * offset is a share of the distance rather than of the time.
 */
const TIMING: KeyframeAnimationOptions = {duration: 220, easing: 'cubic-bezier(0.4, 0, 0.2, 1)'};
const SQUARE = '::before';
/** Distance over which a number changes colour at the square's edge, in slots either way. */
const COLOR_BLEND = 0.15;
/** Slots a number can be behind. Paging faster than the slide, as with Enter held down, would add up without end. */
const MAX_BEHIND = 2;

/**
 * Slides the page numbers to their new slots, and the square to the current
 * page's when that is another one.
 *
 * Only the drawing moves. The buttons are in their new slots from the start, so
 * a second click lands where the reader sees the slot.
 */
export class ImsPaginationMotion {
    private running: Animation[] = [];

    /** Call once `after` has rendered into `list` and before it is painted. */
    slide(list: HTMLElement, before: ImsPaginationView, after: ImsPaginationView): void {
        const slots = Array.from(list.children) as HTMLElement[];
        // Signed, so negative from right to left. Zero while the numbers are hidden.
        const pitch = slots.length > 1 ? slots[1].offsetLeft - slots[0].offsetLeft : 0;
        const numbers = slots.map((slot) => slot.querySelector<HTMLElement>('.ims-pagination__number'));

        // Read before the running slide is cancelled: a quick second click goes
        // on from where things are now, not from where they were heading.
        const numberTravel = numbers.map((number) => (number && pitch ? travelled(number) / pitch : 0));
        const squareTravel = pitch ? travelled(list, SQUARE) / pitch : 0;
        this.running.forEach((animation) => animation.cancel());
        this.running = [];

        // Another number of pages is another list, not a move along this one.
        if (!pitch || before.pageCount !== after.pageCount || prefersReducedMotion()) {
            return;
        }

        const slotBefore = new Map(before.slots.map((slot, index) => [slot.key, index]));
        const starts = after.slots.map((slot, index) => {
            const from = slotBefore.get(slot.key);
            const start = from === undefined ? null : from - index + numberTravel[index];
            return start === null ? null : Math.min(MAX_BEHIND, Math.max(-MAX_BEHIND, start));
        });
        // Numbers that were not there come in along with those that were, as far
        // behind as they are, or the two would overlap.
        const shift = starts.find((start) => !!start) ?? 0;
        const squareStart = before.currentSlot - after.currentSlot + squareTravel;
        this.move(list, squareStart * pitch, SQUARE);

        const colorOn = getComputedStyle(numbers[after.currentSlot]?.parentElement ?? list).color;
        const otherNumber = numbers.find((number, index) => number && index !== after.currentSlot);
        const colorOff = getComputedStyle(otherNumber?.parentElement ?? list).color;

        numbers.forEach((number, index) => {
            if (!number) {
                return;
            }

            const start = starts[index] ?? shift;
            this.move(number, start * pitch);
            if (starts[index] === null) {
                this.running.push(number.animate({opacity: [0, 1]}, TIMING));
            }

            const end = index - after.currentSlot;
            const colors = colorKeyframes(end + start - squareStart, end, colorOn, colorOff);
            if (colors) {
                this.running.push(number.animate(colors, TIMING));
            }
        });
    }

    private move(element: HTMLElement, from: number, pseudoElement?: string): void {
        if (Math.abs(from) >= 0.5) {
            const keyframes = {transform: [`translateX(${from}px)`, 'translateX(0)']};
            this.running.push(element.animate(keyframes, {...TIMING, pseudoElement}));
        }
    }
}

/**
 * Colours of a number whose distance from the square goes from `start` to `end`
 * slots. It changes at the square's edge, half a slot out: light on the page's
 * background, or dark on the square, it could not be read. `null` when it never
 * crosses the edge.
 */
function colorKeyframes(start: number, end: number, colorOn: string, colorOff: string): Keyframe[] | null {
    const distance = end - start;
    const crossings = [-0.5, 0.5]
        .map((edge) => (edge - start) / distance)
        .filter((progress) => progress > 0 && progress < 1)
        .sort((left, right) => left - right);
    if (crossings.length === 0) {
        return null;
    }

    const blend = COLOR_BLEND / Math.abs(distance);
    let onSquare = Math.abs(start) < 0.5;
    const color = (): string => (onSquare ? colorOn : colorOff);
    const keyframes: Keyframe[] = [{offset: 0, color: color()}];
    for (const crossing of crossings) {
        keyframes.push({offset: Math.max(0, crossing - blend), color: color()});
        onSquare = !onSquare;
        keyframes.push({offset: Math.min(1, crossing + blend), color: color()});
    }

    return [...keyframes, {offset: 1, color: color()}];
}

/** How far a running slide has the element from its place, in pixels. */
function travelled(element: HTMLElement, pseudoElement?: string): number {
    const {transform} = getComputedStyle(element, pseudoElement);
    return transform && transform !== 'none' ? new DOMMatrixReadOnly(transform).m41 : 0;
}

function prefersReducedMotion(): boolean {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
