// The one canon-to-text projection. Three gates used to flatten a canon their own way
// (fit's canonToText, trace's canonCorpus, distinct composing the first with extra identity
// fields), so the same fact was evidence to one gate and invisible to another. This module
// is the union of what those readers took, and the only flattening the gate layer has.

import type { Canon } from "./schema.js";

/**
 * Every fact-bearing text field of a canon: what a keyword matcher searches, what a numeric
 * claim traces to, and what an anti-template exemption is measured against. The body below is
 * the field list; what matters here is what it leaves out.
 *
 * Deliberately absent: `facts`, `numbersThatStand`, `talkingPoints`, `positioning`,
 * `protectedTopics`, `ipBoundaries`, `discretion`, `draftingGuidance`, `verifiedFacts`, and
 * `projects[].year` - no previous reader took them. `facts` and `numbersThatStand` are the
 * load-bearing exclusions: they carry approved figures, and admitting them would let the
 * trace gate declare a number grounded because the canon aspires to it somewhere, which is
 * the claim-integrity gate's job, against an evidence file, not a keyword sweep's.
 * Rendered link URLs and per-entry locations are absent for the same reason - a digit inside
 * a URL is not evidence for a claim. The distinct gate adds those two back for its own
 * exemption corpus (see gates/distinct.ts) where nothing is being proved true.
 *
 * One field per line: the line breaks are for reading, not tokenisation - every caller
 * normalises whitespace before matching, so all that matters is that no two fields are
 * glued into one word.
 */
export function canonCorpus(canon: Canon): string {
  const parts: string[] = [
    canon.identity.name, canon.identity.role,
    canon.identity.location ?? "", canon.identity.email ?? "", canon.identity.phone ?? "",
  ];
  if (canon.summary) parts.push(canon.summary);
  for (const skill of canon.skills) parts.push(`${skill.label} ${skill.value}`);
  for (const project of canon.projects) parts.push([project.name, project.tagline, ...project.bullets].filter(Boolean).join(" "));
  for (const job of canon.experience) parts.push([job.title, job.org, job.start, job.end, ...job.bullets].filter(Boolean).join(" "));
  for (const course of canon.education) parts.push([course.qualification, course.institution, course.year, course.result, course.note].filter(Boolean).join(" "));
  parts.push(...canon.certifications, ...canon.publications);
  if (canon.claims?.can) parts.push(...canon.claims.can);
  return parts.filter(Boolean).join("\n");
}

/**
 * Everything the canon states a figure in, INCLUDING the approved-number fields
 * `canonCorpus` deliberately withholds: `facts`, `numbersThatStand`, and the
 * `talkingPoints` prose.
 *
 * WHY A SECOND, WIDER PROJECTION EXISTS. `canonCorpus` is narrow so that saying
 * "this number is grounded" means something: a figure the canon merely aspires
 * to somewhere must not ground a claim, which is claim-integrity's job against
 * an evidence record. That reasoning applies to a lane that PROVES grounding.
 * The spelled-number lane proves nothing of the kind - it is a backstop that
 * asks only whether a figure traces to anything in the pack at all, catching the
 * invented number a digits-only tokeniser never saw. A backstop wants the widest
 * honest net, so it reads the approved figures too.
 *
 * Dates stay out, here as everywhere. A canon edited on 2026-07-10 must not
 * ground a claim of "roughly ten": that is a coincidence, not evidence.
 */
export function canonBackstopCorpus(canon: Canon): string {
  const parts: string[] = [canonCorpus(canon)];
  for (const fact of canon.facts ?? []) {
    parts.push(fact.statement);
    for (const metric of fact.metrics ?? []) parts.push(`${metric.value} ${metric.unit} ${metric.subject}`);
  }
  if (canon.numbersThatStand) parts.push(...canon.numbersThatStand.approved);
  for (const point of Object.values(canon.talkingPoints ?? {})) parts.push(point.line, point.proof);
  return parts.filter(Boolean).join("\n");
}
