import { describe, it, expect } from "vitest";
import { parseJd, jdShapeWarnings } from "./load.js";

describe("parseJd", () => {
  it("accepts a minimal valid jd", () => {
    const r = parseJd({ role: "ML Engineer", mustHave: ["python"] });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.mustHave).toEqual(["python"]);
      expect(r.data.niceToHave).toEqual([]);
      expect(r.data.synonyms).toEqual({});
    }
  });
  it("rejects empty mustHave", () => {
    const r = parseJd({ role: "X", mustHave: [] });
    expect(r.ok).toBe(false);
  });
  it("rejects missing role", () => {
    const r = parseJd({ mustHave: ["python"] });
    expect(r.ok).toBe(false);
  });
  it("keeps synonyms map", () => {
    const r = parseJd({ role: "X", mustHave: ["machine learning"], synonyms: { "machine learning": ["ML"] } });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.synonyms["machine learning"]).toEqual(["ML"]);
  });
});

describe("jdShapeWarnings", () => {
  const jd = (mustHave: string[], niceToHave: string[] = []) => {
    const parsed = parseJd({ role: "R", company: "C", location: "L", mustHave, niceToHave, synonyms: {} });
    if (!parsed.ok) throw new Error(parsed.errors.join("; "));
    return parsed.data;
  };

  it("says nothing about short ATS literals", () => {
    expect(jdShapeWarnings(jd(["Python", "TypeScript", "agent orchestration", "CI/CD"]))).toEqual([]);
  });

  it("warns on a requirement lifted verbatim from an advert", () => {
    // The exact shape that produced SKIP on four of five well-matched roles.
    const warnings = jdShapeWarnings(jd(["building end to end across frontend, backend, infrastructure and prompt iteration"]));
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("reads as prose");
  });

  it("warns on a comma even when the entry is short", () => {
    expect(jdShapeWarnings(jd(["evals, tracing"]))).toHaveLength(1);
  });

  it("checks niceToHave as well as mustHave", () => {
    expect(jdShapeWarnings(jd(["Python"], ["a track record of shipping agents into production environments"]))).toHaveLength(1);
  });
});
