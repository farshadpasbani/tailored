import { describe, it, expect } from "vitest";
import { parseSpelledCardinal, powerOfTenFloors, scaledDigitValues, tokenizeSpelledCardinals } from "./spelled.js";

describe("parseSpelledCardinal", () => {
  const value = (phrase: string) => parseSpelledCardinal(phrase);

  it("reads a unit and a ten", () => {
    expect(value("four")).toBe(4);
    expect(value("nineteen")).toBe(19);
    expect(value("ninety")).toBe(90);
  });
  it("reads a hyphenated compound", () => {
    expect(value("fifty-six")).toBe(56);
  });
  it("multiplies into hundreds rather than adding them", () => {
    expect(value("nine hundred")).toBe(900);
    expect(value("two hundred and fifty-six")).toBe(256);
  });
  it("banks a hundred before a larger scale", () => {
    // The trap: 256,000, not 200,000 + 56,000.
    expect(value("two hundred and fifty-six thousand")).toBe(256_000);
  });
  it("reads the larger scales", () => {
    expect(value("ten billion")).toBe(10_000_000_000);
    expect(value("three million")).toBe(3_000_000);
  });
  it("treats a leading article as the multiplier one", () => {
    expect(value("a hundred and sixty")).toBe(160);
    expect(value("an eighty")).toBe(80);
  });
  it("halves a scale behind 'half a'", () => {
    expect(value("half a million")).toBe(500_000);
  });
  it("says nothing for a phrase that states no number", () => {
    expect(value("engineering")).toBeUndefined();
    expect(value("")).toBeUndefined();
  });
});

describe("tokenizeSpelledCardinals", () => {
  it("finds the phrase and its exact span", () => {
    const text = "a suite of nine hundred tests";
    expect(tokenizeSpelledCardinals(text)).toEqual([
      { raw: "nine hundred", index: 11, end: 23, value: 900 },
    ]);
  });
  it("does not match the prefix of a longer number word", () => {
    // Shortest-first alternation would match "ten" inside "thirteen".
    expect(tokenizeSpelledCardinals("thirteen packs").map((o) => o.raw)).toEqual(["thirteen"]);
  });
  it("finds nothing in prose that states no number", () => {
    expect(tokenizeSpelledCardinals("an evaluation harness for agents")).toEqual([]);
  });
});

describe("powerOfTenFloors", () => {
  it("gives the power-of-ten round-downs", () => {
    expect(powerOfTenFloors(169)).toEqual([160, 100]);
  });
  it("gives nothing below ten", () => {
    expect(powerOfTenFloors(9)).toEqual([]);
  });
});

describe("phrases that are not cardinals", () => {
  it("does not read the tail of a spoken decimal as a cardinal", () => {
    // "nought point six eight" is 0.68; reading "six eight" as 14 invented a figure.
    expect(tokenizeSpelledCardinals("the floor is nought point six eight, measured")).toEqual([]);
  });
  it("does not compose two adjacent unit words", () => {
    expect(parseSpelledCardinal("six eight")).toBeUndefined();
    expect(parseSpelledCardinal("twenty thirty")).toBeUndefined();
  });
  it("still composes a ten and a unit, and a unit after a scale", () => {
    expect(parseSpelledCardinal("twenty-five")).toBe(25);
    expect(parseSpelledCardinal("one hundred and six")).toBe(106);
  });
});

describe("scaledDigitValues", () => {
  it("expands a magnitude written as a word", () => {
    expect(scaledDigitValues("over 10 billion transactions")).toEqual([10_000_000_000]);
  });
  it("expands a magnitude glued as a bare letter", () => {
    expect(scaledDigitValues("over $200B in annualized spend")).toEqual([200_000_000_000]);
  });
  it("does not mistake a unit for a magnitude", () => {
    // "200ms" is 200 milliseconds, not 200 million.
    expect(scaledDigitValues("reduced latency 200ms")).toEqual([]);
  });
});
