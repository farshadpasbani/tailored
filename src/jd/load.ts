import { readFileSync } from "node:fs";
import yaml from "js-yaml";
import { JdSchema, type Jd } from "./schema.js";
export type ParseResult = { ok: true; data: Jd } | { ok: false; errors: string[] };
export function parseJd(raw: unknown): ParseResult {
  const r = JdSchema.safeParse(raw);
  if (r.success) return { ok: true, data: r.data };
  return { ok: false, errors: r.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`) };
}
export function loadJd(path: string): ParseResult {
  let raw: unknown;
  try { raw = yaml.load(readFileSync(path, "utf8")); }
  catch (e) { return { ok: false, errors: [`could not read/parse YAML at ${path}: ${(e as Error).message}`] }; }
  return parseJd(raw);
}

/** Explicit compatibility aliases: legacy keyword JDs are ATS inputs, not verified fit records. */
export const parseLegacyJd = parseJd;
export const loadLegacyJd = loadJd;

const MAX_LITERAL_WORDS = 5;

/**
 * Warn when a requirement is written as prose rather than as an ATS literal.
 *
 * WHY. Both readers of these lists — the ats gate and legacy-fit — match a term
 * as a WHOLE PHRASE against the document or the canon. That is right for what
 * they are: a screener greps "Kubernetes", not a sentence. Feed the same field a
 * requirement lifted verbatim from an advert ("building end to end across
 * frontend, backend, infrastructure and prompt iteration") and it can never
 * match anything, because no canon and no CV contains that exact string.
 *
 * The gate then reports the only thing it can see, a miss, and legacy-fit turns
 * a pile of misses into SKIP. On 2026-08-12 that produced SKIP on four of five
 * roles whose canon coverage was in fact excellent; rewriting the same five
 * files as literals moved four of them to APPLY at 100%. The gate was right and
 * the input was malformed, but nothing said so — the failure presented as "this
 * candidate is wrong for this role", which is indistinguishable from a real
 * verdict and is the reading a drafter will act on.
 *
 * Advisory by design. A long literal is occasionally legitimate ("continuous
 * integration and continuous delivery"), so this prints and does not fail.
 */
export function jdShapeWarnings(jd: Jd): string[] {
  const suspect = (term: string) =>
    term.trim().split(/\s+/).length > MAX_LITERAL_WORDS || term.includes(",");
  return (["mustHave", "niceToHave"] as const).flatMap((field) =>
    (jd[field] ?? [])
      .filter(suspect)
      .map((term) =>
        `${field} entry reads as prose, not an ATS literal: ${JSON.stringify(term)}`
        + " — matching is whole-phrase, so an entry this long cannot match any canon or CV"
        + " and will be reported as a miss. Split it into the short terms a screener would grep.",
      ),
  );
}
