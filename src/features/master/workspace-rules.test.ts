import { describe, expect, it } from "vitest";
import { isValidSlug, slugify } from "./workspace-rules";
describe("workspace slug", () => {
  it("is generated from the company name without accents or symbols", () => {
    expect(slugify("  Padaria São João & Cia. ")).toBe("padaria-sao-joao-cia");
  });
  it("accepts only lowercase words joined by single hyphens", () => {
    expect(isValidSlug("padaria-sao-joao")).toBe(true);
    expect(isValidSlug("Padaria")).toBe(false);
    expect(isValidSlug("padaria--sao")).toBe(false);
    expect(isValidSlug("-padaria")).toBe(false);
    expect(isValidSlug("a")).toBe(false);
  });
});
