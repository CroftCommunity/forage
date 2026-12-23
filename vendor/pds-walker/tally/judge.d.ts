import { type TallyRegistry } from './contract.js';
export interface JudgeInput {
    /** The receiver's UTC date, `YYYY-MM-DD`. */
    readonly today: string;
    /** The request's `Origin` header, or null when it has none. */
    readonly origin: string | null;
    /** The request body exactly as it arrived. */
    readonly raw: string;
    /** The pinned registries, keyed by app name. */
    readonly registries: Readonly<Record<string, TallyRegistry>>;
    readonly state: {
        /** Tickets of reports already added. */
        readonly seenTickets: readonly string[];
        /** False when this app's accept switch is off. */
        readonly accept: boolean;
        /** True when this address is over its rate limit. */
        readonly rateLimited: boolean;
    };
}
export type Total = readonly [app: string, period: string, name: string, n: number];
export interface Judgement {
    readonly status: number;
    readonly reply: Readonly<Record<string, unknown>>;
    /** Every amount to add to `(app, period, name)`; empty when nothing is added. */
    readonly totals: readonly Total[];
}
export declare function judgeReport(input: JudgeInput): Judgement;
