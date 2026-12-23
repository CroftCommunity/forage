/** tally — usage counting that sends totals, never identity. The library's own version clock. */
export const TALLY_VERSION = '0.1.0';
export { LIMITS, TIMING_BUCKETS, REGIONS, PLACES, BROWSERS, ENGINES, SYSTEMS, DEVICES, ONCE_A_DAY, REGISTRY_TYPES, NAME_RE, TICKET_RE, addDays, isoWeekOfDay, parsePeriod, periodOf, expandRegistry, registryProblem, checkEnvelope, checkContents, checkShape, } from './contract.js';
export { timingBucket, regionOf, moveFor } from './kinds.js';
export { placeOf } from './place.js';
export { PLACE_TABLE_RELEASE } from './place-table.js';
export { agentOf } from './agent.js';
export { browserArrival, watchPage, commonTimings } from './browser.js';
export { judgeReport } from './judge.js';
export { actionForStatus, consoleTransport, httpTransport } from './transport.js';
export { NO_RECEIVER_LABEL, destinationFor } from './destination.js';
export { readTallyEndpoint } from './endpoint.js';
export { createTally, webLock, randomTicket } from './tally.js';
export { storagePrefix } from './keys.js';
export { createSharing, sharingSentence, browserPrivacySignal } from './sharing.js';
export { renderPanel } from './panel.js';
export { ONCE_A_DAY_NOTE, RECEIVER_SCOPE } from './words.js';
