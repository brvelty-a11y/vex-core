import { describe, it, expect } from "vitest";
import { isAuthorizedInitialEmail, isEmailLinkSession } from "./bootstrap-rules";
describe("first Master authorization", () => {
  it("accepts only the configured e-mail, ignoring case and spaces", () => {
    expect(isAuthorizedInitialEmail(" Owner@Vex.com ", "owner@vex.com")).toBe(true);
  });
  it("rejects a different e-mail", () => {
    expect(isAuthorizedInitialEmail("other@vex.com", "owner@vex.com")).toBe(false);
  });
  it("authorizes nobody while no e-mail is configured", () => {
    expect(isAuthorizedInitialEmail("owner@vex.com", undefined)).toBe(false);
    expect(isAuthorizedInitialEmail("", "  ")).toBe(false);
  });
  it("completes first access only from a session opened by the e-mailed link", () => {
    expect(isEmailLinkSession([{ method: "recovery", timestamp: 1 }])).toBe(true);
    expect(isEmailLinkSession([{ method: "password", timestamp: 1 }])).toBe(false);
    expect(isEmailLinkSession(undefined)).toBe(false);
  });
});
