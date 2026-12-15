/**
 * apoc.text.jaroWinklerDistance, as APOC computes it: Apache commons-text
 * JaroWinklerDistance, i.e. 1 - JaroWinklerSimilarity. Identical strings are
 * 0, strings with nothing in common are 1.
 *
 * commons-text matches the shorter string against the longer one and only
 * adds the common-prefix bonus once the Jaro score reaches 0.7.
 */
export function jaroWinklerSimilarity(left: string, right: string): number {
  if (left === right) return 1;

  const [shorter, longer] =
    left.length > right.length ? [right, left] : [left, right];
  const range = Math.max(Math.floor(longer.length / 2) - 1, 0);
  const longerMatched = new Array<boolean>(longer.length).fill(false);
  const shorterMatchedChars: string[] = [];
  const shorterMatchedIdx: number[] = [];

  for (let i = 0; i < shorter.length; i++) {
    const start = Math.max(i - range, 0);
    const end = Math.min(i + range + 1, longer.length);
    for (let j = start; j < end; j++) {
      if (!longerMatched[j] && shorter[i] === longer[j]) {
        longerMatched[j] = true;
        shorterMatchedChars.push(shorter[i]);
        shorterMatchedIdx.push(i);
        break;
      }
    }
  }

  const matches = shorterMatchedChars.length;
  if (matches === 0) return 0;

  const longerMatchedChars: string[] = [];
  for (let j = 0; j < longer.length; j++) {
    if (longerMatched[j]) longerMatchedChars.push(longer[j]);
  }
  let transpositions = 0;
  for (let i = 0; i < matches; i++) {
    if (shorterMatchedChars[i] !== longerMatchedChars[i]) transpositions++;
  }

  let prefix = 0;
  for (let i = 0; i < Math.min(4, shorter.length); i++) {
    if (left[i] === right[i]) prefix++;
    else break;
  }

  const m = matches;
  const jaro =
    (m / left.length + m / right.length + (m - transpositions / 2) / m) / 3;
  return jaro < 0.7 ? jaro : jaro + 0.1 * prefix * (1 - jaro);
}

export function jaroWinklerDistance(left: unknown, right: unknown): number | null {
  if (left === null || left === undefined || right === null || right === undefined) {
    return null;
  }
  return 1 - jaroWinklerSimilarity(String(left), String(right));
}
