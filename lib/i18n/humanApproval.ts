export type ApprovalAttempt = {
  locale: string;
  key: string;
  origin: "human" | "machine";
  decision: string;
  reviewerId: string;
  autoApproved?: boolean;
};

export type ApprovalDecision = {
  accepted: boolean;
  code: "HUMAN_APPROVED" | "MACHINE_NOT_HUMAN" | "AUTO_PASS_NOT_HUMAN" | "NOT_APPROVED" | "REVIEWER_REQUIRED";
  catalogWrite: false;
};

const LEDGER: ApprovalAttempt[] = [];

export function acceptHumanApproval(input: ApprovalAttempt): ApprovalDecision {
  if (input.origin !== "human") {
    return { accepted: false, code: "MACHINE_NOT_HUMAN", catalogWrite: false };
  }
  if (input.autoApproved === true) {
    return { accepted: false, code: "AUTO_PASS_NOT_HUMAN", catalogWrite: false };
  }
  if (input.decision !== "ONAYLANDI") {
    return { accepted: false, code: "NOT_APPROVED", catalogWrite: false };
  }
  if (!input.reviewerId.trim() || input.reviewerId.startsWith("agent") || input.reviewerId.startsWith("quality_")) {
    return { accepted: false, code: "REVIEWER_REQUIRED", catalogWrite: false };
  }
  return { accepted: true, code: "HUMAN_APPROVED", catalogWrite: false };
}

export function humanApprovalReport(attempts: ApprovalAttempt[] = LEDGER) {
  const accepted = attempts.filter((item) => acceptHumanApproval(item).accepted);
  return {
    humanApproved: accepted.length,
    machineAttempts: attempts.filter((item) => item.origin === "machine").length,
    autoPassAttempts: attempts.filter((item) => item.autoApproved === true).length,
    catalogWrite: false as const,
    machineTranslationAccepted: false as const,
    ledgerSize: LEDGER.length,
  };
}
