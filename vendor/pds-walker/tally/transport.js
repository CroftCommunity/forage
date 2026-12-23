const REFUSED_FOR_GOOD = [400, 403, 410, 413];
/**
 * What a status means when it comes from the receiver. Only the statuses the contract lists
 * as verdicts are verdicts; anything else (a redirect, a 404 from a wrong address, a gateway
 * error) keeps the report for a later try.
 */
export function actionForStatus(status) {
    if (status === 200)
        return 'mark-sent';
    return REFUSED_FOR_GOOD.includes(status) ? 'drop-and-show' : 'keep-and-retry';
}
const retry = (reason) => ({ action: 'keep-and-retry', reason });
const names = (value) => Array.isArray(value) ? value.filter((name) => typeof name === 'string') : [];
/** What an accepted reply says was answered for but not added (§ 4, steps 6, 14 and 15). */
function notAdded(reply) {
    const { dropped, discarded } = reply;
    if (discarded === true)
        return { discarded: true };
    const lists = { undeclared: names(dropped?.undeclared), expired: names(dropped?.expired) };
    return lists.undeclared.length + lists.expired.length > 0 ? { dropped: lists } : {};
}
/**
 * A verdict counts only when the reply is the receiver's own JSON and agrees with its status.
 * A captive portal answers 200 or 403 with its own page; that must neither mark a report sent
 * nor destroy it.
 */
function verdict(status, body) {
    const action = actionForStatus(status);
    if (action === 'keep-and-retry')
        return retry(`status ${status}`);
    let reply;
    try {
        reply = JSON.parse(body);
    }
    catch {
        return retry('unreadable reply');
    }
    if (typeof reply !== 'object' || reply === null)
        return retry('unreadable reply');
    const { ok, reason } = reply;
    if (action === 'mark-sent')
        return ok === true ? { action, ...notAdded(reply) } : retry('unreadable reply');
    return ok === false && typeof reason === 'string' ? { action, reason } : retry('unreadable reply');
}
/** Posts one report as the contract describes and reads the receiver's verdict. */
export function httpTransport(options) {
    const send = options.fetch ?? globalThis.fetch;
    const timeoutMs = options.timeoutMs ?? 15_000;
    return async (report) => {
        try {
            const response = await send(options.endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain' },
                body: JSON.stringify(report),
                referrerPolicy: 'no-referrer',
                credentials: 'omit',
                cache: 'no-store',
                signal: AbortSignal.timeout(timeoutMs),
            });
            return verdict(response.status, await response.text());
        }
        catch {
            return retry('no reply');
        }
    };
}
/** Sends nothing: writes the exact report to the console and acknowledges it. */
export function consoleTransport(write = (line, report) => console.info(line, report)) {
    return (report) => {
        write('[tally] report (console transport: nothing leaves this device)', report);
        return Promise.resolve({ action: 'mark-sent' });
    };
}
