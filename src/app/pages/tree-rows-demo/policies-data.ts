export interface DemoSection {
    readonly id: string;
    readonly name: string;
    readonly balance: number;
}

/** The liquid or the non-liquid part of a fund. */
export interface DemoFundPart {
    readonly kind: 'liquid' | 'nonLiquid';
    readonly name: string;
    readonly balance: number;
    readonly sections: readonly DemoSection[];
    /** The amount the user asks for, as typed. */
    requested: string;
}

export interface DemoFund {
    readonly id: string;
    readonly name: string;
    /** Return over the last twelve months, in percent. */
    readonly annualReturn: number;
    readonly balance: number;
    readonly parts: readonly DemoFundPart[];
}

export interface DemoPolicy {
    readonly id: string;
    readonly policyNumber: string;
    readonly customerName: string;
    readonly balance: number;
    readonly funds: readonly DemoFund[];
}

const FUND_NAMES = ['מסלול כללי', 'מסלול מניות', 'מסלול אג״ח', 'מסלול מחקה מדד', 'מסלול הלכה', 'מסלול לבני 50 ומטה'];

const LIQUID_SECTION_NAMES = [
    'מזומנים ופיקדונות',
    'אג״ח ממשלתי',
    'אג״ח קונצרני סחיר',
    'מניות בישראל',
    'מניות בחו״ל',
    'קרנות סל',
    'קרנות נאמנות',
    'אופציות ונגזרים'
];

const NON_LIQUID_SECTION_NAMES = [
    'נדל״ן מניב',
    'הלוואות',
    'אג״ח לא סחיר',
    'קרנות השקעה',
    'קרנות גידור',
    'תשתיות',
    'חוב פרטי',
    'מניות לא סחירות'
];

/**
 * What a sort header compares. Every level is sorted by the same header, so a
 * field one of them calls something else is matched up here.
 */
export function demoPolicySortValue(row: DemoPolicy | DemoFund | DemoSection, field: string): unknown {
    if (field === 'name' && 'customerName' in row) {
        return row.customerName;
    }

    return (row as unknown as Readonly<Record<string, unknown>>)[field];
}

/** Sample data as a server might send it. New objects on every call, since a form may write to them. */
export function createDemoPolicies(): DemoPolicy[] {
    return [
        createPolicy(1, '40-118-2231', 'דנה כהן', 4),
        createPolicy(2, '40-149-2688', 'יוסי לוי', 5),
        createPolicy(3, '40-180-3145', 'מיכל אברהם', 6)
    ];
}

/** Deterministic amounts, so the page reads the same on every load. */
function createPolicy(index: number, policyNumber: string, customerName: string, fundCount: number): DemoPolicy {
    const funds = FUND_NAMES.slice(0, fundCount).map((name, fundIndex): DemoFund => {
        const seed = index * 10 + fundIndex;
        const parts = [
            createPart('liquid', 'נזיל', LIQUID_SECTION_NAMES, seed),
            createPart('nonLiquid', 'לא נזיל', NON_LIQUID_SECTION_NAMES, seed + 3)
        ];

        return {id: `fund-${fundIndex + 1}`, name, annualReturn: ((seed * 37) % 140) / 10 - 2, balance: sumBalances(parts), parts};
    });

    return {id: `policy-${index}`, policyNumber, customerName, balance: sumBalances(funds), funds};
}

/** Four to eight sections. */
function createPart(kind: DemoFundPart['kind'], name: string, sectionNames: readonly string[], seed: number): DemoFundPart {
    const sections = sectionNames.slice(0, 4 + (seed % 5)).map((sectionName, index) => ({
        id: `section-${index + 1}`,
        name: sectionName,
        balance: 1_200 + ((seed * 1_733 + index * 4_219) % 26_000) + (index % 4) * 0.25
    }));

    return {kind, name, balance: sumBalances(sections), sections, requested: ''};
}

function sumBalances(items: readonly {readonly balance: number}[]): number {
    return items.reduce((total, item) => total + item.balance, 0);
}
