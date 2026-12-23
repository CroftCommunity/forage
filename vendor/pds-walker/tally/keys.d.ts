/**
 * What every stored key and the lock name start with. With no name it is `tally:<app>`,
 * the keys browsers already hold. A name that is not usable throws: a build that meant to
 * keep its counts apart must not fall back to the shared keys in silence.
 */
export declare function storagePrefix(app: string, storageName?: string): string;
