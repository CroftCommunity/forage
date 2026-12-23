const ARRIVAL_TYPES = ['navigate', 'reload', 'back_forward', 'prerender'];
const navigationEntry = (win) => {
    try {
        return win.performance.getEntriesByType('navigation')[0];
    }
    catch {
        return undefined;
    }
};
/** How this page was reached, for `tally.arrive`. */
export function browserArrival(win, options = {}) {
    const type = navigationEntry(win)?.type;
    const scope = options.scope ?? `${win.location.origin}/`;
    const referrer = win.document.referrer;
    return {
        type: type !== undefined && ARRIVAL_TYPES.includes(type) ? type : 'navigate',
        fromSameSite: referrer.startsWith(scope) && !(options.except ?? []).some((other) => referrer.startsWith(other)),
    };
}
/**
 * Count this page view now, and again each time the page is restored from the back/forward
 * cache: a restored page runs no script, so nothing else would count it or the move to it.
 */
export function watchPage(tally, name, win, options = {}) {
    tally.arrive(name, browserArrival(win, options));
    win.addEventListener('pageshow', (event) => {
        // A restore is a back or forward step: the page is counted, a move is not.
        if (event.persisted === true)
            tally.arrive(name, { type: 'back_forward', fromSameSite: false });
    });
}
/** Largest contentful paint is final at first hide, or this long after load. */
const LCP_SETTLE_MS = 10_000;
/**
 * Record the common timings an app declares: `time_load`, `time_fcp`, `time_lcp`. A name
 * the app's registry does not declare is not recorded (the tally checks), a browser that
 * lacks an entry records nothing for it, and a page that starts in the background records
 * nothing at all: its paint waits for the visitor, not for the app.
 */
export function commonTimings(tally, win) {
    if (win.document.visibilityState !== 'visible')
        return;
    const afterLoad = (run) => {
        // The browser stamps the end of the load event only once its handlers have returned.
        const soon = () => void win.setTimeout(run, 0);
        if (win.document.readyState === 'complete')
            soon();
        else
            win.addEventListener('load', soon);
    };
    const observe = (type, seen) => {
        if (win.PerformanceObserver === undefined)
            return null;
        try {
            const observer = new win.PerformanceObserver((list) => seen(list.getEntries(), observer));
            observer.observe({ type, buffered: true });
            return observer;
        }
        catch {
            return null;
        }
    };
    afterLoad(() => {
        const end = navigationEntry(win)?.loadEventEnd ?? 0;
        if (end > 0)
            tally.time('time_load', end);
    });
    // A page put in the background before it painted paints when the visitor comes back:
    // that wait is theirs, so it is not recorded.
    let wasHidden = false;
    observe('paint', (entries, observer) => {
        const first = entries.find((entry) => entry.name === 'first-contentful-paint');
        if (first?.startTime === undefined)
            return;
        observer.disconnect();
        if (!wasHidden)
            tally.time('time_fcp', first.startTime);
    });
    let largest = null;
    let settled = false;
    const note = (entries) => {
        largest = entries.at(-1)?.startTime ?? largest;
    };
    // Once settled the observer is disconnected, so nothing arrives here afterwards.
    const lcp = observe('largest-contentful-paint', note);
    const settle = () => {
        if (settled || lcp === null)
            return;
        settled = true;
        note(lcp.takeRecords());
        lcp.disconnect();
        if (largest !== null)
            tally.time('time_lcp', largest);
    };
    win.document.addEventListener('visibilitychange', () => {
        if (win.document.visibilityState !== 'hidden')
            return;
        wasHidden = true;
        settle();
    });
    afterLoad(() => void win.setTimeout(settle, LCP_SETTLE_MS));
}
