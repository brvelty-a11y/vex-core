import { describe, it, expect } from "vitest";
import { accessDestination } from "./access";
describe("VEX access destinations", () => {
  it("Master enters Master without requiring Workspace membership", () => {
    expect(accessDestination({ master: true, workspace: null })).toBe("/master");
  });
  it("a regular user cannot enter Master", () => {
    expect(accessDestination({ master: false, workspace: { id: "a", status: "active" } })).toBe(
      "/workspace",
    );
  });
  it("a user without a membership cannot enter a protected environment", () => {
    expect(accessDestination({ master: false, workspace: null })).toBe("/access-denied");
  });
  it("a suspended Workspace blocks operational access", () => {
    expect(accessDestination({ master: false, workspace: { id: "a", status: "suspended" } })).toBe(
      "/access-denied",
    );
  });
});
