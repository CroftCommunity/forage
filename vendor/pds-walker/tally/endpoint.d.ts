/** A receiver address a build may use, and the origin its pages must be allowed to reach. */
export interface TallyEndpoint {
    /** The report address, or '' when no receiver is set. */
    readonly endpoint: string;
    /** The receiver's origin, for a connect-src allowance; '' when no receiver is set. */
    readonly origin: string;
}
/** Read and check the TALLY_ENDPOINT setting. Throws on a value that is not a receiver address. */
export declare function readTallyEndpoint(value: string | undefined): TallyEndpoint;
