import type { Report } from './contract.js';
export type ClientAction = 'mark-sent' | 'drop-and-show' | 'keep-and-retry';
export interface Outcome {
    readonly action: ClientAction;
    /** Why, in the receiver's word for a refusal or the transport's for a retry. */
    readonly reason?: string;
    /** With `mark-sent`: names the receiver answered for but did not add. */
    readonly dropped?: {
        readonly undeclared: readonly string[];
        readonly expired: readonly string[];
    };
    /** With `mark-sent`: the receiver is not collecting for this app and added nothing. */
    readonly discarded?: true;
}
export type Transport = (report: Report) => Promise<Outcome>;
/**
 * What a status means when it comes from the receiver. Only the statuses the contract lists
 * as verdicts are verdicts; anything else (a redirect, a 404 from a wrong address, a gateway
 * error) keeps the report for a later try.
 */
export declare function actionForStatus(status: number): ClientAction;
export interface HttpTransportOptions {
    /** The receiver's report address, e.g. `https://tally.croft.ing/v1/report`. */
    readonly endpoint: string;
    /** Defaults to the global `fetch`. */
    readonly fetch?: typeof fetch;
    /** A request with no answer after this long is abandoned and retried later. */
    readonly timeoutMs?: number;
}
/** Posts one report as the contract describes and reads the receiver's verdict. */
export declare function httpTransport(options: HttpTransportOptions): Transport;
/** Sends nothing: writes the exact report to the console and acknowledges it. */
export declare function consoleTransport(write?: (line: string, report: Report) => void): Transport;
