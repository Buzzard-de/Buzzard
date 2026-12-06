import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { acceptLocalMessage, listLocalMailboxQueue, clearMailboxState } = require("../lib/customer/mailboxGate.js");
const { detectLocale } = require("../lib/customer/banuDesk.js");

afterEach(() => clearMailboxState());

describe("local customer mailbox", () => {
  it("drafts a Turkish shipment question and does not send it", () => {
    const message = acceptLocalMessage({
      from: "buyer@example.test",
      subject: "Kargo",
      body: "Kargom nerede?",
      orderId: "ord_mail1",
      ownedOrderIds: ["ord_mail1"],
      disclosePii: true,
    });
    expect(detectLocale("Kargom nerede?")).toBe("tr");
    expect(message.ok).toBe(true);
    expect(message.intent).toBe("tracking");
    expect(message.locale).toBe("tr");
    expect(message.sent).toBe(false);
    expect(message.autoSendAuthorized).toBe(false);
    expect(message.orderAssociated).toBe(true);
    expect(message.template).toContain("Gonderi");
    expect(message.networkAttempted).toBe(false);
    const again = acceptLocalMessage({
      from: "buyer@example.test",
      subject: "Kargo",
      body: "Kargom nerede?",
    });
    expect(again.duplicateOperation).toBe(true);
    expect(again.sent).toBe(false);
    expect(listLocalMailboxQueue()).toHaveLength(1);
  });

  it("holds an Arabic return and a German refund for a person", () => {
    const arabic = acceptLocalMessage({ subject: "إرجاع", body: "أريد إرجاع الطلب" });
    expect(arabic.locale).toBe("ar");
    expect(arabic.intent).toBe("return_status");
    expect(arabic.responseState).toBe("waiting_human");
    expect(arabic.sent).toBe(false);
    const german = acceptLocalMessage({ subject: "Erstattung", body: "Bitte Erstattung" });
    expect(german.locale).toBe("de");
    expect(german.intent).toBe("refund_status");
    expect(german.escalated).toBe(true);
    expect(german.sent).toBe(false);
    expect(acceptLocalMessage({ subject: "", body: "   " }).code).toBe("EMPTY_INPUT");
  });
});
