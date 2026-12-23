// Where a build's reports go, and the words an app's usage page uses to say so. With no
// receiver address a report is written by the app's own writer (its console) and nothing
// leaves the device. What the page says must be true of the build it is in, so the label
// and the note come from the same value the transport does.
import { consoleTransport, httpTransport } from './transport.js';
export const NO_RECEIVER_LABEL = 'the console: no receiver is configured';
/**
 * @param endpoint The receiver's report address (as `readTallyEndpoint` returns it), or '' for none.
 * @param write Where a report is written when there is no receiver.
 */
export function destinationFor(endpoint, write) {
    if (endpoint === '') {
        return { transport: consoleTransport(write), label: NO_RECEIVER_LABEL, requestNote: 'Here no request is made at all.', delivers: false };
    }
    const { host } = new URL(endpoint);
    return {
        transport: httpTransport({ endpoint }),
        label: host,
        requestNote: `Here a report is one request to ${host}, and nothing else is sent with it.`,
        delivers: true,
    };
}
