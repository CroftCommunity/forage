import { storagePrefix } from './keys.js';
/** `navigator.globalPrivacyControl === true`; false where there is no navigator or no such property. */
export function browserPrivacySignal() {
    const nav = globalThis.navigator;
    return nav?.globalPrivacyControl === true;
}
const asChoice = (value) => (value === 'on' || value === 'off' ? value : null);
export function createSharing(options) {
    const key = `${storagePrefix(options.app, options.storageName)}:sharing`;
    const defaultOn = options.defaultOn ?? true;
    const privacySignal = options.privacySignal ?? browserPrivacySignal;
    // Set only when a choice could not be stored: it then outranks whatever older value
    // storage still holds, for as long as this page lives.
    let unsaved = null;
    const stored = () => {
        try {
            return asChoice(options.storage.getItem(key));
        }
        catch {
            return null;
        }
    };
    const state = () => {
        if (unsaved !== null)
            return { on: unsaved === 'on', because: 'you', saved: false };
        const chosen = stored();
        if (chosen !== null)
            return { on: chosen === 'on', because: 'you', saved: true };
        if (privacySignal())
            return { on: false, because: 'privacy-signal', saved: true };
        return { on: defaultOn, because: 'default', saved: true };
    };
    return {
        state,
        on: () => state().on,
        choose(on) {
            const choice = on ? 'on' : 'off';
            try {
                options.storage.setItem(key, choice);
            }
            catch {
                /* judged by the read-back below */
            }
            // Stored only if it reads back: storage that is full, blocked or quietly ignoring
            // writes must not leave the page believing a choice will outlast it.
            unsaved = stored() === choice ? null : choice;
            return state();
        },
    };
}
const UNSAVED = ' This browser could not save that choice, so it lasts only until you leave this page.';
/** The one sentence every app shows for the state, so they all say the same thing. */
export function sharingSentence(state) {
    const onOff = state.on ? 'on' : 'off';
    if (state.because === 'you')
        return `Sharing is ${onOff} because you turned it ${onOff}.${state.saved ? '' : UNSAVED}`;
    if (state.because === 'privacy-signal') {
        return 'Sharing is off because your browser asks sites not to share your data (Global Privacy Control). You can still turn it on.';
    }
    return `Sharing is ${onOff}. This is the default; you can turn it ${state.on ? 'off' : 'on'}.`;
}
