import { canStartAttempt, isValidScore, arePrerequisitesComplete, isCertificateEligible, normalizeIdempotencyKey } from "./utils/learningPolicy";

describe("domain-specific learning policy", () => {
  test("rejects attempts at and beyond the limit", () => {
    expect(canStartAttempt(2, 3)).toBe(true);
    expect(canStartAttempt(3, 3)).toBe(false);
  });

  test("rejects browser or API supplied out-of-range grades", () => {
    expect(isValidScore(-1, 100)).toBe(false);
    expect(isValidScore(101, 100)).toBe(false);
    expect(isValidScore(72.5, 100)).toBe(true);
  });

  test("does not unlock lesson with incomplete prerequisites", () => {
    expect(arePrerequisitesComplete(1)).toBe(false);
    expect(arePrerequisitesComplete(0)).toBe(true);
  });

  test("does not issue certificate before lessons and assessments pass", () => {
    expect(isCertificateEligible(4, 4, 2, 1)).toBe(false);
    expect(isCertificateEligible(4, 4, 2, 2)).toBe(true);
  });

  test("normalizes duplicate request idempotency keys", () => {
    expect(normalizeIdempotencyKey("  capstone-key  ")).toBe("capstone-key");
    expect(normalizeIdempotencyKey("")).toBeNull();
    expect(normalizeIdempotencyKey("x".repeat(200))).toHaveLength(128);
  });
});
