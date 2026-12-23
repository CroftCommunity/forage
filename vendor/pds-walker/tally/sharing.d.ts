import type { StoragePort } from './tally.js';
export type SharingReason = 'you' | 'privacy-signal' | 'default';
export interface SharingState {
    readonly on: boolean;
    /** Which of the three decided it. */
    readonly because: SharingReason;
    /** False when a choice made on this page could not be stored, so it ends with the page. */
    readonly saved: boolean;
}
export interface SharingOptions {
    /** The app's name in its registry; the stored choice is kept under it. */
    readonly app: string;
    readonly storage: StoragePort;
    /** What applies when the visitor has not chosen and the browser sends no signal. Default: on. */
    readonly defaultOn?: boolean;
    /** Whether the browser asks sites not to share data. Default: Global Privacy Control. */
    readonly privacySignal?: () => boolean;
    /** As `createTally`'s `storageName`: this build's choice is kept apart under it. Default: none. */
    readonly storageName?: string;
}
/** Its members are plain functions, safe to hand over on their own (`sharing: sharing.on`). */
export interface Sharing {
    readonly state: () => SharingState;
    /** `state().on`, in the shape `createTally` asks for. */
    readonly on: () => boolean;
    /** Record the visitor's own choice. It is stored as a value; choosing on never removes it. */
    readonly choose: (on: boolean) => SharingState;
}
/** `navigator.globalPrivacyControl === true`; false where there is no navigator or no such property. */
export declare function browserPrivacySignal(): boolean;
export declare function createSharing(options: SharingOptions): Sharing;
/** The one sentence every app shows for the state, so they all say the same thing. */
export declare function sharingSentence(state: SharingState): string;
