/** The journeys of one part: `part` is '2/3', from the environment's PART; without it, all of them. */
export function partOf(files, part) {
  if (part === undefined) return files;
  const [, i, n] = (part.match(/^([1-9]\d*)\/([1-9]\d*)$/) ?? []).map(Number);
  if (!i || i > n || n > files.length) throw new Error(`PART should be like 2/3, with a journey in every part; it is '${part}'`);
  return files.filter((_, k) => k % n === i - 1);
}
