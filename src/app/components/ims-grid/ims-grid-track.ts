/** A column's track as its header cell declares it. */
export interface ImsGridColumnTrack {
    /** CSS track. When there is a `cap`, it is the track without it. */
    readonly css: string;
    /**
     * Length an `fr` column must not grow past. CSS has no track for that, so
     * {@link resolveColumnTracks} works it out from the other columns.
     */
    readonly cap: string | null;
}

/** What a track takes when the grid's width is shared out. */
interface TrackShare extends ImsGridColumnTrack {
    /** The `fr` number, or `0` for a track that does not flex. */
    readonly weight: number;
    /** Lower bound: a length or a keyword such as `max-content`. */
    readonly min: string | null;
    /** Width of a track that does not flex, when it is a length and not up to the content. */
    readonly size: string | null;
}

/**
 * How many other capped columns, and how many with a minimum, are weighed in
 * every combination. Each one doubles the length of the expression. Past these
 * the share is approximate, but the track still never outgrows its cap.
 */
const MAX_COMBINED_COLUMNS = 3;

/** The track for a header cell's normalized `width`, `minWidth` and `maxWidth`, or `null` without any. */
export function resolveDeclaredTrack(
    width: string | null,
    minWidth: string | null,
    maxWidth: string | null
): ImsGridColumnTrack | null {
    if (width && isFlexible(width)) {
        if (maxWidth && isLength(maxWidth)) {
            return {css: `minmax(${minWidth ?? 'auto'}, ${width})`, cap: maxWidth};
        }

        const max = maxWidth && !isFlexible(maxWidth) ? maxWidth : width;
        return uncapped(minWidth || max !== width ? `minmax(${minWidth ?? 'auto'}, ${max})` : width);
    }

    if (width && isLength(width)) {
        const upper = maxWidth && isLength(maxWidth) ? `min(${width}, ${maxWidth})` : width;
        // As in CSS, the minimum wins over a smaller maximum.
        return uncapped(minWidth && isLength(minWidth) ? `max(${minWidth}, ${upper})` : upper);
    }

    // `minmax()` and `fit-content()` already carry bounds of their own.
    if (width && !isContentKeyword(width)) {
        return uncapped(width);
    }

    if (minWidth) {
        return uncapped(`minmax(${minWidth}, ${maxWidth ?? width ?? '1fr'})`);
    }

    if (maxWidth) {
        return uncapped(isLength(maxWidth) ? `fit-content(${maxWidth})` : `minmax(auto, ${maxWidth})`);
    }

    return width ? uncapped(width) : null;
}

/**
 * CSS tracks for all columns, with each capped `fr` column limited to the
 * smaller of its cap and its `fr` share.
 *
 * A plain `minmax(min, cap)` would not do: CSS fills such a track up to its cap
 * before any `fr` column gets a share, so of three `1fr` columns one capped at
 * 50% would take half the grid instead of a third.
 *
 * @param rails The widths around and between the columns.
 */
export function resolveColumnTracks(tracks: readonly ImsGridColumnTrack[], rails: readonly string[]): string[] {
    const shares = tracks.map(parseTrack);
    const taken = [...rails, ...shares.flatMap(({size}) => size ?? [])];

    return shares.map((share) =>
        share.cap && share.weight > 0
            ? `minmax(${share.min ?? 'auto'}, min(${share.cap}, ${flexShare(share, shares, taken)}))`
            : share.css
    );
}

/**
 * The width `target` flexes to, as a CSS length.
 *
 * With no other bounds that is its part of the free width. A column that stops
 * at its cap leaves the others more, and one held at its minimum leaves them
 * less. Which of them do depends on the grid's width, so the expression covers
 * every combination: the true one is the largest over the capped columns, and
 * of those the smallest over the ones with a minimum.
 *
 * Columns sized by their content are not subtracted, as their width is unknown
 * here. The track is still only given width that is free, but beside both such
 * a column and another `fr` one it can take somewhat more than its share.
 */
function flexShare(target: TrackShare, shares: readonly TrackShare[], taken: readonly string[]): string {
    const others = shares.filter((share) => share !== target && share.weight > 0);
    const totalWeight = others.reduce((sum, {weight}) => sum + weight, target.weight);
    const held = subsets(others.filter(({min}) => min && isLength(min)));
    const capped = subsets(others.filter(({cap}) => cap));

    return cssFunction('min', held.map((heldColumns) =>
        cssFunction('max', capped
            .filter((cappedColumns) => !cappedColumns.some((column) => heldColumns.includes(column)))
            .map((cappedColumns) => {
                const stopped = [...heldColumns.map(({min}) => min), ...cappedColumns.map(({cap}) => cap)];
                const free = ['100%', ...taken, ...stopped].join(' - ');
                const weight = [...heldColumns, ...cappedColumns].reduce((left, column) => left - column.weight, totalWeight);
                return `calc((${free}) * ${target.weight} / ${weight})`;
            }))
    ));
}

/** Every subset of the first {@link MAX_COMBINED_COLUMNS} columns, the empty one included. */
function subsets(columns: readonly TrackShare[]): TrackShare[][] {
    return columns.slice(0, MAX_COMBINED_COLUMNS).reduce<TrackShare[][]>(
        (sets, column) => sets.flatMap((set) => [set, [...set, column]]),
        [[]]
    );
}

function cssFunction(name: 'min' | 'max', values: readonly string[]): string {
    return values.length === 1 ? values[0] : `${name}(${values.join(', ')})`;
}

function parseTrack(track: ImsGridColumnTrack): TrackShare {
    const css = track.css.trim();
    const bounds = /^minmax\((.+),\s*([^,()]+)\)$/i.exec(css);
    const min = bounds?.[1].trim() ?? null;
    const max = bounds?.[2].trim() ?? css;

    return {
        ...track,
        weight: isFlexible(max) ? parseFloat(max) : 0,
        min: min && min !== 'auto' ? min : null,
        size: isLength(max) ? max : null
    };
}

function uncapped(css: string): ImsGridColumnTrack {
    return {css, cap: null};
}

/** Whether `value` is an `fr` size. */
function isFlexible(value: string): boolean {
    return /^\d*\.?\d+fr$/i.test(value);
}

function isContentKeyword(value: string): boolean {
    return /^(auto|min-content|max-content)$/i.test(value);
}

/** Whether `value` is a length or percentage, `calc()` and the like included, that CSS math accepts. */
function isLength(value: string): boolean {
    return !isFlexible(value) && !isContentKeyword(value) && !/^(minmax|fit-content)\(/i.test(value);
}
