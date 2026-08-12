// Spelled-out cardinals, so a number written in words is the same claim as the
// same number written in digits.
//
// WHY THIS EXISTS. The numeric tokeniser reads digits. A house style that says
// "spell numbers out in prose" therefore routes every prose figure around it:
// "900 tests" fails an untraced check at exit 1 while "nine hundred tests"
// passes at exit 0. The two spellings are one claim and must reach one verdict.
//
// Scope is deliberately cardinals only. Ordinals ("third"), fractions other than
// the "half a <scale>" idiom, and spelled years are not numeric claims in the
// sense trace means, and admitting them would flag ordinary prose.

const UNITS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19,
};
const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90,
};
const SCALES: Record<string, number> = {
  hundred: 100, thousand: 1_000, million: 1_000_000, billion: 1_000_000_000,
};

const NUMBER_WORDS = [...Object.keys(UNITS), ...Object.keys(TENS), ...Object.keys(SCALES)];

/**
 * A run of number words joined by spaces or hyphens, optionally carrying "and"
 * ("two hundred and fifty-six"). A leading "a"/"an" is the multiplier one when
 * it sits in front of a scale word ("a hundred and sixty"), and "half a" halves
 * the scale ("half a million").
 *
 * Longest-first alternation matters: with "ten" ahead of "thirteen" the engine
 * would match the prefix and leave "teen" behind.
 */
const WORD_ALTERNATION = [...NUMBER_WORDS].sort((a, b) => b.length - a.length).join("|");
const SPELLED_PHRASE = new RegExp(
  `\\b(?:(?:half\\s+)?(?:a|an)\\s+)?(?:${WORD_ALTERNATION})\\b`
  + `(?:[-\\s]+(?:and[-\\s]+)?\\b(?:${WORD_ALTERNATION})\\b)*`,
  "gi",
);

/**
 * The integer a spelled cardinal phrase states, or undefined when the phrase
 * says no number. "Hundred" multiplies what is already in hand; a larger scale
 * banks it, so "two hundred and fifty-six thousand" is 256,000 rather than
 * 200,000 + 56,000.
 */
export function parseSpelledCardinal(phrase: string): number | undefined {
  const words = phrase.toLowerCase().split(/[-\s]+/).filter((w) => w && w !== "and");
  let total = 0, current = 0, seen = false, half = false;
  // English composes a cardinal in one direction: a ten may take a unit
  // ("fifty-six"), and a scale resets what may follow it ("one hundred and
  // six"). Two units in a row compose nothing - "six eight" is the tail of a
  // spoken decimal ("nought point six eight") or two list items, never 14.
  let last: "unit" | "tens" | "scale" | "none" = "none";
  for (const word of words) {
    if (word === "half") { half = true; continue; }
    if (word === "a" || word === "an") continue;
    if (word in UNITS) {
      if (last === "unit") return undefined;
      current += UNITS[word];
      last = "unit";
    } else if (word in TENS) {
      if (last === "unit" || last === "tens") return undefined;
      current += TENS[word];
      last = "tens";
    } else if (word === "hundred") {
      current = (current || 1) * 100;
      last = "scale";
    } else if (word in SCALES) {
      total += (current || 1) * SCALES[word];
      current = 0;
      last = "scale";
    } else return undefined;
    seen = true;
  }
  if (!seen) return undefined;
  total += current;
  return half ? Math.floor(total / 2) : total;
}

/**
 * The digits after "point" are a decimal fraction, not a cardinal: "nought point
 * six eight" is 0.68. The whole run is skipped rather than half-read.
 */
const DECIMAL_TAIL = /\bpoint\s*$/i;

export interface SpelledOccurrence { raw: string; index: number; end: number; value: number }

/** Every spelled cardinal in `text`, with the exact span it occupies. */
export function tokenizeSpelledCardinals(text: string): SpelledOccurrence[] {
  const occurrences: SpelledOccurrence[] = [];
  for (const match of text.matchAll(SPELLED_PHRASE)) {
    const raw = match[0];
    if (DECIMAL_TAIL.test(text.slice(Math.max(0, match.index - 8), match.index))) continue;
    const value = parseSpelledCardinal(raw);
    if (value === undefined) continue;
    occurrences.push({ raw, index: match.index, end: match.index + raw.length, value });
  }
  return occurrences;
}

/**
 * Magnitudes a source may write beside its digits, as a word ("10 billion") or
 * as a glued letter ("$200B"). The numeric tokeniser expands the glued k/m/bn it
 * knows and leaves the rest, so a source stating two hundred billion as "$200B"
 * reports 200. A backstop that cannot see the stated figure fails an honest
 * document, so it expands every form here.
 */
const MAGNITUDES: Record<string, number> = {
  ...SCALES, k: 1_000, m: 1_000_000, b: 1_000_000_000, bn: 1_000_000_000,
};
const DIGITS_WITH_MAGNITUDE = new RegExp(
  `\\b(\\d[\\d,]*(?:\\.\\d+)?)\\s*(${Object.keys(MAGNITUDES).sort((a, b) => b.length - a.length).join("|")})\\b`,
  "gi");

export function scaledDigitValues(text: string): number[] {
  const values: number[] = [];
  for (const match of text.matchAll(DIGITS_WITH_MAGNITUDE)) {
    const magnitude = Number(match[1].replace(/,/g, ""));
    const scale = MAGNITUDES[match[2].toLowerCase()];
    if (Number.isFinite(magnitude) && scale) values.push(magnitude * scale);
  }
  return values;
}

/**
 * The power-of-ten round-downs of `value` (169 -> 160, 100). An understated
 * claim traces to the real figure it rounds down from; no qualifier can make a
 * bigger number smaller, so inflation cannot pass through here.
 */
export function powerOfTenFloors(value: number): number[] {
  const floors: number[] = [];
  for (let p = 10; p <= value; p *= 10) floors.push(Math.floor(value / p) * p);
  return floors;
}
