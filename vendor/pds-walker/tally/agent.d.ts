import { BROWSERS, DEVICES, ENGINES, SYSTEMS } from './contract.js';
export type Browser = (typeof BROWSERS)[number];
export type Engine = (typeof ENGINES)[number];
export type System = (typeof SYSTEMS)[number];
export type Device = (typeof DEVICES)[number];
export interface AgentInput {
    /** `navigator.userAgent`. */
    readonly userAgent: string;
    /** `navigator.maxTouchPoints`. */
    readonly maxTouchPoints: number;
}
export interface Agent {
    readonly browser: Browser;
    readonly engine: Engine;
    readonly system: System;
    readonly device: Device;
}
/**
 * The four words for one browser. A string no rule knows, an empty one, and a value that is
 * not a string all give `other`, `other`, `other`, `desktop`. A phone asking for the desktop
 * site says it is a desktop and is counted as one.
 */
export declare function agentOf(input: AgentInput): Agent;
