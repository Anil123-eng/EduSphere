export function canStartAttempt(attemptCount: number, maxAttempts: number): boolean {
  return Number.isInteger(attemptCount) && attemptCount >= 0 &&
    Number.isInteger(maxAttempts) && maxAttempts > 0 &&
    attemptCount < maxAttempts;
}

export function isValidScore(score: unknown, maxScore: number): score is number {
  return typeof score === "number" && Number.isFinite(score) &&
    score >= 0 && score <= maxScore;
}

export function arePrerequisitesComplete(missingPrerequisiteCount: number): boolean {
  return missingPrerequisiteCount === 0;
}

export function isCertificateEligible(
  totalLessons: number,
  completedLessons: number,
  totalAssessments: number,
  passedAssessments: number,
): boolean {
  return totalLessons > 0 && completedLessons === totalLessons &&
    passedAssessments === totalAssessments;
}

export function normalizeIdempotencyKey(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, 128) : null;
}
