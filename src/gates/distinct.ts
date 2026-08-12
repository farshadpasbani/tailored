// The distinct gate: the anti-template check. A cover note read once is voice;
// the same sentences read across two applications are a stamp. Two detectors:
// shared runs of SHINGLE_WORDS+ words against any single prior (verbatim reuse),
// and signature phrases of SIGNATURE_WORDS+ words recurring across two or more
// priors (the pet phrase that fingerprints a batch). The letterhead (<header>)
// and <head> are excluded by design, and factual sections that legitimately
// repeat (education, certifications) can be excluded by name.

import { readFileSync, realpathSync } from "node:fs";
import { canonCorpus } from "../canon/corpus.js";
import { loadCanon } from "../canon/load.js";
import type { Canon } from "../canon/schema.js";
import { GateInputError, type Gate, type PackGate } from "./gate.js";
import { THRESHOLDS } from "../policy/thresholds.js";
import { htmlToText } from "./text.js";

const SHINGLE_WORDS = 8;
const SIGNATURE_WORDS = 4;

/**
 * The commonest English words. A signature run built only from these is grammar,
 * not a fingerprint.
 *
 * WHY THIS EXISTS. The signature detector flags 4-word runs recurring across two
 * or more priors. That is the right shape for a pet phrase, but at corpus scale
 * it also catches the joints of the language: a 2026-08-12 batch of six covers
 * lost roughly seven re-voicing rounds to runs like "and it is the", "i would
 * like to" and "the next few years", each recurring across six to sixteen
 * priors for the unremarkable reason that they are how English connects clauses.
 * Every re-voicing minted fresh joints, so the loop did not converge; it moved.
 *
 * The failure grows with the corpus. At a hundred priors the generic 4-grams are
 * effectively all taken, and a zero ceiling starts demanding not fresher writing
 * but stranger writing. That is a worse letter, and the gate exists to make
 * letters better.
 *
 * Scope is deliberately narrow. This exempts SIGNATURE runs only, never the 8+
 * word shared runs: eight consecutive common words repeated verbatim from one
 * prior is not a coincidence of grammar, and the anti-template rule must keep
 * its teeth there. One content word anywhere in the run is enough to keep it
 * flagged, because a fingerprint needs something to fingerprint.
 */
const COMMON_WORDS = new Set([
  "a", "about", "after", "again", "all", "also", "always", "am", "an", "and", "another", "any",
  "anything", "are", "around", "as", "at", "away", "back", "be", "because", "been", "before",
  "being", "best", "better", "between", "both", "but", "by", "came", "can", "come", "could",
  "day", "days", "did", "do", "does", "doing", "done", "down", "each", "either", "else", "end",
  "enough", "even", "ever", "every", "few", "find", "first", "for", "found", "from", "get",
  "give", "given", "go", "going", "good", "got", "had", "half", "has", "have", "having", "he",
  "her", "here", "hers", "him", "his", "how", "i", "if", "in", "into", "is", "it", "its", "just",
  "keep", "kept", "kind", "know", "known", "last", "least", "left", "less", "let", "like",
  "little", "long", "look", "made", "make", "makes", "making", "many", "may", "me", "might",
  "mine", "more", "most", "much", "must", "my", "need", "needs", "never", "new", "next", "no",
  "not", "nothing", "now", "of", "off", "on", "once", "one", "only", "open", "or", "other",
  "others", "our", "out", "over", "own", "part", "put", "rather", "really", "right", "said",
  "same", "say", "see", "seen", "set", "several", "shall", "she", "should", "since", "so",
  "some", "something", "still", "such", "take", "taken", "than", "that", "the", "their",
  "them", "then", "there", "these", "they", "thing", "things", "think", "this", "those",
  "though", "three", "through", "time", "times", "to", "together", "too", "took", "two",
  "under", "until", "up", "upon", "us", "use", "used", "very", "want", "wanted", "was", "way",
  "ways", "we", "well", "went", "were", "what", "when", "where", "whether", "which", "while",
  "who", "whom", "whose", "why", "will", "with", "within", "without", "work", "would", "year",
  "years", "yet", "you", "your", "yours",
]);

/** True when every token of a run is a common English word, so the run fingerprints nothing. */
export function isGenericEnglish(text: string): boolean {
  const tokens = text.split(" ").filter(Boolean);
  return tokens.length > 0 && tokens.every((token) => COMMON_WORDS.has(token));
}

export interface PriorDoc { name: string; html: string; }
export interface SharedRun { text: string; sources: string[]; }
export interface DistinctResult { shared: SharedRun[]; signatures: SharedRun[]; ok: boolean; }
export interface DistinctOptions {
  maxShared?: number;
  maxSignatures?: number;
  ignoreSections?: string[];
  /**
   * Plain text of the candidate's canon. A signature run found verbatim in it is a
   * canonical fact (a job title, a project name, an approved number) that legitimately
   * recurs in every document built from that canon, not a voice tic; such runs are
   * exempt. Only wholly-canon runs are exempt: a run that welds canon text to
   * non-canon glue stays flagged.
   */
  canonText?: string;
  /**
   * How many of the most recent priors the SIGNATURE detector may consider.
   * Undefined means all of them, which is the historical behaviour.
   *
   * WHY A WINDOW. The two detectors answer different questions. A shared 8+ word
   * run is verbatim reuse and is never acceptable, however old the prior, so it
   * always reads the whole corpus. A signature phrase asks something narrower:
   * does this batch of letters read as stamped out? That is a question about the
   * recent past. A phrase last used in a letter posted months ago cannot make
   * today's letter feel templated to anyone, because no reader holds both.
   *
   * Measured on this corpus at 105 covers: 1,671 four-word runs recur across two
   * or more letters, and only eight per cent of them are generic English. The
   * rest recur because the candidate's projects, employers and receipts recur,
   * which is what honesty looks like over a hundred letters. A zero ceiling
   * against the whole history therefore tightens without bound as the corpus
   * grows, and eventually forbids saying true things in the plainest way.
   * Bounding the lookback keeps the anti-template intent and drops the ratchet.
   */
  signatureWindow?: number;
}

/**
 * Priors ordered oldest-first by the first ISO date appearing in their path, the
 * common convention of dating a pack folder by the day it was opened. A prior
 * whose path carries no such date sorts oldest, so an unconventional name can
 * only widen the comparison, never narrow it.
 */
export function orderByRecency(priors: PriorDoc[]): PriorDoc[] {
  const dateOf = (name: string) => name.match(/(\d{4}-\d{2}-\d{2})/)?.[1] ?? "";
  return [...priors].sort((a, b) => dateOf(a.name).localeCompare(dateOf(b.name)));
}

function stripHeader(html: string): string {
  return html
    .replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, " ")
    .replace(/<header\b[\s\S]*?<\/header>/gi, " ");
}

function stripSections(html: string, names: string[]): string {
  if (names.length === 0) return html;
  const wanted = names.map((n) => n.toLowerCase());
  return html.replace(/<section\b[^>]*>[\s\S]*?<\/section>/gi, (block) => {
    const h2 = block.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
    const heading = h2 ? htmlToText(h2[1]).toLowerCase() : "";
    return wanted.some((n) => heading.includes(n)) ? " " : block;
  });
}

function normalizeTokens(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
}

/**
 * The document's prose, one token stream per <p>/<li>. Headings, title lines,
 * links, and meta rows are house-style structure, identical across documents by
 * design, so they are not scanned; and a run never merges across an element
 * boundary. A document with no <p>/<li> at all falls back to one whole-body stream.
 */
function proseStreams(html: string, ignoreSections: string[]): string[][] {
  const scoped = stripSections(stripHeader(html), ignoreSections);
  const streams: string[][] = [];
  for (const m of scoped.matchAll(/<(p|li)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const tokens = normalizeTokens(htmlToText(m[2]));
    if (tokens.length > 0) streams.push(tokens);
  }
  if (streams.length === 0) {
    const tokens = normalizeTokens(htmlToText(scoped));
    if (tokens.length > 0) streams.push(tokens);
  }
  return streams;
}

function shingleMap(tokens: string[], width: number, name: string, into: Map<string, Set<string>>): void {
  for (let i = 0; i + width <= tokens.length; i++) {
    const key = tokens.slice(i, i + width).join(" ");
    const sources = into.get(key) ?? new Set<string>();
    sources.add(name);
    into.set(key, sources);
  }
}

/** Scan tokens for windows matching a shingle map, merging overlapping windows into maximal runs. */
function matchRuns(tokens: string[], width: number, lookup: (key: string) => Set<string> | undefined): SharedRun[] {
  const runs: SharedRun[] = [];
  let runStart = -1;
  let runEnd = -1; // exclusive token index
  let runSources = new Set<string>();

  const flush = () => {
    if (runStart >= 0) {
      runs.push({ text: tokens.slice(runStart, runEnd).join(" "), sources: [...runSources].sort() });
      runStart = -1;
      runSources = new Set<string>();
    }
  };

  for (let i = 0; i + width <= tokens.length; i++) {
    const sources = lookup(tokens.slice(i, i + width).join(" "));
    if (!sources) continue;
    if (runStart >= 0 && i <= runEnd) {
      // Overlaps or abuts the current run: extend it.
      runEnd = i + width;
    } else {
      flush();
      runStart = i;
      runEnd = i + width;
    }
    for (const s of sources) runSources.add(s);
  }
  flush();
  return runs;
}

/**
 * Compare a new document against prior ones. `shared`: maximal runs of 8+ words found
 * verbatim in any prior. `signatures`: runs of 4+ words recurring in two or more priors,
 * the pet phrases that fingerprint a batch even when no single sentence repeats.
 */
export function checkDistinct(newHtml: string, priors: PriorDoc[], opts: DistinctOptions): DistinctResult {
  const ignore = opts.ignoreSections ?? [];
  const maxShared = opts.maxShared ?? 0;
  const maxSignatures = opts.maxSignatures ?? 0;

  // Verbatim reuse is judged against every prior; the batch-fingerprint question
  // is judged against the recent ones. See DistinctOptions.signatureWindow.
  const signaturePriors = opts.signatureWindow === undefined
    ? priors
    : orderByRecency(priors).slice(-Math.max(0, opts.signatureWindow));

  const priorShingles = new Map<string, Set<string>>();
  const priorSignatures = new Map<string, Set<string>>();
  for (const prior of priors) {
    for (const toks of proseStreams(prior.html, ignore)) shingleMap(toks, SHINGLE_WORDS, prior.name, priorShingles);
  }
  for (const prior of signaturePriors) {
    for (const toks of proseStreams(prior.html, ignore)) shingleMap(toks, SIGNATURE_WORDS, prior.name, priorSignatures);
  }

  // Same normalisation as the documents, so a canon phrase matches its rendered form.
  const canonNorm = opts.canonText ? " " + normalizeTokens(opts.canonText).join(" ") + " " : null;
  const isCanonFact = (run: SharedRun) => canonNorm !== null && canonNorm.includes(` ${run.text} `);

  const shared: SharedRun[] = [];
  const signatures: SharedRun[] = [];
  for (const tokens of proseStreams(newHtml, ignore)) {
    shared.push(...matchRuns(tokens, SHINGLE_WORDS, (key) => priorShingles.get(key)));
    signatures.push(...matchRuns(tokens, SIGNATURE_WORDS, (key) => {
      const sources = priorSignatures.get(key);
      return sources && sources.size >= 2 ? sources : undefined;
    }).filter((run) => !isCanonFact(run) && !isGenericEnglish(run.text)));
  }

  return { shared, signatures, ok: shared.length <= maxShared && signatures.length <= maxSignatures };
}

/**
 * The exemption corpus: the one canon projection, plus the three rendered strings the
 * projection deliberately withholds - link labels and URLs, and an entry's location. Those
 * stay a distinct concern rather than folding into canon/corpus.ts because exemption is not
 * evidence: here a canon phrase only proves "this recurrence is a fact, not a voice tic",
 * whereas in the trace corpus a digit inside a URL would pass as proof that a claim is
 * grounded. Widening this corpus can only silence a false flag; widening that one would
 * launder an unproven number.
 */
export function distinctExemptionText(canon: Canon): string {
  return [
    canonCorpus(canon),
    ...(canon.identity.links ?? []).map(link => `${link.label} ${link.url}`),
    ...canon.projects.flatMap(project => (project.links ?? []).map(link => `${link.label} ${link.url}`)),
    // One line per job, in rendered order, because this corpus is searched for CONTIGUOUS
    // runs: an entry header reads "Engineer, Meridian Labs, Bristol - 2022 to Present", and a
    // recurring run that spans title into org into location is a canon fact, not a voice tic.
    // The projection cannot supply this - it withholds location - so do not "tidy" the
    // apparent duplication away; distinct.test.ts pins the adjacency.
    ...canon.experience.map(entry => `${entry.title} ${entry.org} ${entry.location ?? ""} ${entry.start} ${entry.end}`),
  ].join("\n");
}

function loadExemptionText(canonPath: string): string {
  const canon = loadCanon(canonPath);
  if (!canon.ok) throw new GateInputError(`invalid canon\n  ${canon.errors.join("\n  ")}`);
  return distinctExemptionText(canon.data);
}

export const distinctnessGate: PackGate = {
  id: "distinctness",
  severity: "advisory",
  run: async input => {
    // Both lanes ask the same question of the same corpus; before card 3 the pack lane
    // exempted less than the command did, so a receipt could flag a canonical fact the
    // terminal had already ruled a fact.
    const canonText = distinctExemptionText(input.canon);
    const results = input.artifacts.map(artifact => checkDistinct(artifact.html, input.priors, {
      maxShared: input.thresholds.maximumSharedRuns,
      maxSignatures: input.thresholds.maximumSignaturePhrases,
      canonText,
    }));
    return {
      id: "distinctness",
      ok: results.every(result => result.ok),
      messages: results.flatMap((result, index) => [
        ...result.shared.map(run => `artifact ${input.artifacts[index].id}: shared collision with [${run.sources.join(", ")}]; eligible documents ${input.priors.length}; text ${JSON.stringify(run.text)}`),
        ...result.signatures.map(run => `artifact ${input.artifacts[index].id}: signature collision with [${run.sources.join(", ")}]; eligible documents ${input.priors.length}; text ${JSON.stringify(run.text)}`),
      ]),
    };
  },
  command: {
    name: "distinct",
    description: "fail when a document shares an 8+ word run of prose with prior applications (the anti-template gate)",
    arguments: [
      { name: "<html>", description: "path to the new authored HTML" },
      { name: "<priors...>", description: "paths to prior applications' HTML to compare against" },
    ],
    options: [
      { flags: "--max-shared <n>", description: "tolerated number of shared 8+ word runs", default: String(THRESHOLDS.maximumSharedRuns) },
      { flags: "--max-signatures <n>", description: "tolerated number of signature phrases (4+ words recurring in 2+ priors)", default: String(THRESHOLDS.maximumSignaturePhrases) },
      { flags: "--ignore-section <name>", description: "section heading to exclude (repeatable; factual sections legitimately repeat)", collect: true },
      { flags: "--canon <canon>", description: "canon.yaml; a signature phrase found verbatim in the canon is a fact, not a voice tic, and is exempt" },
      { flags: "--signature-window <n>", description: "consider only the n most recent priors for signature phrases (verbatim 8+ word runs always read the whole corpus)" },
    ],
    run: async (args, options) => {
      const html = args[0] as string;
      const priors = args[1] as string[];
      const maxShared = Number(options.maxShared);
      const maxSignatures = Number(options.maxSignatures);
      if (![maxShared, maxSignatures].every(value => Number.isFinite(value) && value >= 0)) throw new GateInputError("--max-shared and --max-signatures must be non-negative numbers");
      const canonText = options.canon ? loadExemptionText(options.canon as string) : undefined;
      let content: string;
      try { content = readFileSync(html, "utf8"); }
      catch (error) { throw new GateInputError(`cannot read ${html}: ${(error as Error).message}`); }
      // A "../*/cover.html"-style glob naturally includes the document under test;
      // comparing a file against itself would fail every fresh draft, so drop it.
      const selfPath = realpathSync(html);
      const priorDocs = priors
        .filter(path => { try { return realpathSync(path) !== selfPath; } catch { return true; } })
        .map(path => {
          try { return { name: path, html: readFileSync(path, "utf8") }; }
          catch (error) { throw new GateInputError(`cannot read ${path}: ${(error as Error).message}`); }
        });
      if (priorDocs.length < priors.length) console.log("  (skipping the document itself from the prior set)");
      const signatureWindow = options.signatureWindow === undefined ? undefined : Number(options.signatureWindow);
      if (signatureWindow !== undefined && !(Number.isInteger(signatureWindow) && signatureWindow >= 0)) throw new GateInputError("--signature-window must be a non-negative integer");
      const result = checkDistinct(content, priorDocs, { maxShared, maxSignatures, ignoreSections: options.ignoreSection as string[], canonText, signatureWindow });
      return {
        id: "distinctness", ok: result.ok,
        messages: [
          ...result.shared.map(run => `  shared with ${run.sources.join(", ")}: "${run.text}"`),
          ...result.signatures.map(run => `  signature phrase (also in ${run.sources.join(", ")}): "${run.text}"`),
        ],
        summary: result.ok
          ? `distinct - ${html} shares ${result.shared.length} run(s), ${result.signatures.length} signature phrase(s) with ${priorDocs.length} prior document(s)`
          : `distinct: ${result.shared.length} shared run(s) and ${result.signatures.length} signature phrase(s) between ${html} and prior applications (max ${maxShared}/${maxSignatures}); rewrite them for this role, do not raise the ceiling`,
      };
    },
  },
};
