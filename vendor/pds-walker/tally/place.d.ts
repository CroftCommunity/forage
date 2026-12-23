import { PLACES } from './contract.js';
export type Place = (typeof PLACES)[number];
/**
 * The place of a browser time zone such as `Europe/Lisbon`, by its whole name and exact
 * letter case. A name the table does not hold is `other`: a zone with no country (`UTC`),
 * Antarctica, a name newer than the table, and anything that is not a zone name.
 */
export declare function placeOf(timeZone: string): Place;
