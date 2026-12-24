import type { TallyRegistry } from './contract.js';
import { type Sharing } from './sharing.js';
import type { Tally } from './tally.js';
/** Class names the host adds to the panel's own (`tally-…`), to give its parts the host's look. */
export interface PanelClasses {
    readonly section: string;
    readonly button: string;
    /** For the one button that stands out: "Turn sharing off", while sharing is on. */
    readonly primaryButton: string;
    readonly note: string;
}
export interface PanelOptions<R extends TallyRegistry> {
    readonly tally: Tally<R>;
    readonly sharing: Sharing;
    readonly registry: R;
    /** Where a report goes, in the app's words: the receiver's host, or that there is none. */
    readonly destination: string;
    /** One sentence, true of this build, about the requests it makes. */
    readonly requestNote: string;
    /**
     * Whether a report leaves the device (`destinationFor(…).delivers`). False for a build with
     * no receiver, whose reports are only written to the console: the panel then says "logged"
     * wherever it would say a count or a report was "sent". Default true.
     */
    readonly delivers?: boolean;
    /** One sentence of the app's, shown directly under the list of counters. */
    readonly countersNote?: string;
    /** The level of the panel's section headings. Default 2; their parts are one below. */
    readonly headingLevel?: 2 | 3 | 4;
    readonly classes?: Partial<PanelClasses>;
    /** Defaults to the page's own document. */
    readonly document?: Document;
}
export interface Panel {
    readonly element: HTMLElement;
    /** Draw again from what is stored now (after the app's own first send, say). */
    readonly redraw: () => void;
}
export declare function renderPanel<R extends TallyRegistry>(options: PanelOptions<R>): Panel;
