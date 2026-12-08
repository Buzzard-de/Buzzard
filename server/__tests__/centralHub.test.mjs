import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createWorkforce } = require("../lib/workforce");
const { createHub, reviewHub, ARMIES } = require("../lib/comms/centralHub");
const { createLaneBook, tokenFor } = require("../lib/comms/laneIdentity");
const { sampleClip } = require("../lib/avatar/faceRig");

const root = path.resolve(import.meta.dirname, "../..");
const protectedFiles = [
  "lib/categories/translations/catalog-locale.json",
  "docs/software-completion/C-01-human-label-review.json",
  "data/vat-rate-status.json",
  "data/models/avatars/pusat.glb",
];

function hash(relative) {
  return createHash("sha256").update(readFileSync(path.join(root, relative))).digest("hex");
}

const before = Object.fromEntries(protectedFiles.map((file) => [file, hash(file)]));
const human = { id: "human_operator", kind: "human" };

describe("central communication hub", () => {
  it("keeps delivery, processing, and blocked bridges apart", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "buzzard-hub-"));
    const store = path.join(dir, "hub.json");
    const hub = createHub({ storePath: store, safeCap: 4, root });
    expect(hub.ok).toBe(true);
    for (const army of ARMIES) {
      expect(hub.accept({
        idempotencyKey: `status:${army}`,
        from: army,
        to: "hub",
        kind: "status",
        body: { notify: army === "security" },
      }).code).toBe("ACCEPTED");
    }
    const first = hub.runAdmitted(4);
    expect(first.peak).toBe(4);
    expect(first.results).toHaveLength(4);
    expect(hub.snapshot().accepted).toBe(8);
    const second = hub.runAdmitted(4);
    const third = hub.runAdmitted(4);
    expect(second.ok && third.ok).toBe(true);
    expect(hub.snapshot().processed).toBe(12);
    expect(hub.snapshot().peak).toBe(4);
    expect(hub.accept({ idempotencyKey: "status:product", from: "product", to: "hub", kind: "status" }).code).toBe("DUPLICATE");
    expect(hub.store.messages.filter((message) => message.idempotencyKey === "status:product")).toHaveLength(1);

    const remote = hub.accept({ idempotencyKey: "chatgpt:1", from: "chatgpt", to: "cursor", kind: "task" });
    expect(remote).toMatchObject({ ok: false, code: "BLOCKED_EXTERNAL_DEPENDENCY" });
    expect(remote.message.state).toBe("BLOCKED");
    expect(hub.accept({ idempotencyKey: "wa:1", from: "whatsapp", to: "customer", kind: "send" }).code).toBe("WHATSAPP_SEND_DENIED");
    expect(hub.accept({ idempotencyKey: "wa:2", from: "whatsapp", to: "hub", kind: "inbound-record", body: { text: "durum" } }).code).toBe("ACCEPTED");
    const cross = hub.accept({ idempotencyKey: "cross:1", from: "product", to: "supplier", kind: "status" });
    expect(cross.message.state).toBe("AWAITING_HUMAN");
    expect(hub.decide({ id: "product_profile", kind: "agent" }, { messageId: cross.message.id, decision: "ONAYLANDI", note: "no" }).code).toBe("HUMAN_ACTOR_REQUIRED");
    expect(hub.decide(human, { messageId: cross.message.id, decision: "RED", note: "ayri ordu" }).code).toBe("HUMAN_REJECTED");
    expect(hub.accept({ idempotencyKey: "pay:1", from: "suleyman", to: "finance", kind: "payment" }).message.state).toBe("AWAITING_HUMAN");
    expect(hub.accept({ idempotencyKey: "copy:1", from: "film", to: "pusat", kind: "status" }).code).toBe("WORKFLOW_SEPARATE");
    expect(hub.accept({ idempotencyKey: "lock:1", from: "translation", to: "hub", kind: "approved-edit" }).code).toBe("APPROVED_TEXT_LOCKED");
    expect(hub.remember({ scope: "customer.private", key: "person", value: { email: "a@b.c" } }).code).toBe("CUSTOMER_PRIVATE_BLOCKED");

    const film = hub.accept({
      idempotencyKey: "film:1",
      from: "cursor",
      to: "film",
      kind: "film-draft",
      body: { kind: "brand", title: "Buzzard", cast: ["pusat", "amelia", "adrian", "mira", "leon"] },
    });
    expect(hub.deliver(film.message.id).code).toBe("DELIVERED");
    const produced = hub.process(film.message.id);
    expect(produced.message.deliveredAt).toBeTruthy();
    expect(produced.message.processedAt).toBeTruthy();
    expect(produced.message.output).toMatchObject({ code: "FILM_DRAFT", rendered: false, spend: false, orchestrator: "workforce", separateFromDigitalHuman: true });
    expect(produced.message.output.blocked).toEqual(["amelia", "adrian", "mira", "leon"]);
    expect(produced.message.output.assets.find((asset) => asset.id === "pusat").copied).toBe(false);

    const broken = hub.accept({ idempotencyKey: "bad:1", from: "cursor", to: "hub", kind: "unknown" });
    for (let attempt = 0; attempt < 3; attempt += 1) {
      expect(hub.deliver(broken.message.id).code).toBe("DELIVERED");
      hub.process(broken.message.id);
    }
    expect(hub.store.messages.find((message) => message.id === broken.message.id).state).toBe("EXPERT_QUEUE");

    const reloaded = createHub({ storePath: store, safeCap: 4, root });
    expect(reloaded.store.messages.length).toBe(hub.store.messages.length);
    const shot = hub.snapshot();
    expect(shot).toMatchObject({ whatsappSent: 0, chatgptConnected: false, cursorLive: false, filmRendered: false, paid: false });
    expect(shot.notifications[0]).toMatchObject({ channel: "whatsapp", sent: false, code: "WHATSAPP_SEND_DENIED" });
    expect(shot.bridges.whatsapp.webAutomation).toBe(false);
    expect(shot.bridges.chatgpt.backgroundSession).toBe(false);
    expect(shot.bridges.cursor.remoteQuota).toBe("UNVERIFIED");
    expect(reviewHub(shot)).toMatchObject({ qa: "PASS", security: "ESAT_PASS" });
  });

  it("rejects a bad lane token and keeps an unsent WhatsApp notice", () => {
    const hub = createHub({ identities: { secret: "hub-local-test", book: createLaneBook() }, safeCap: 4, root });
    const bad = hub.accept({ idempotencyKey: "id:1", from: "cursor", to: "hub", kind: "status", token: "nope" });
    expect(bad).toMatchObject({ ok: false, code: "IDENTITY_MISMATCH", networkConnected: false });
    expect(hub.accept({ idempotencyKey: "id:1", from: "cursor", to: "hub", kind: "status", token: "again" }).code).toBe("DUPLICATE");
    const held = hub.holdOutbound({ idempotencyKey: "wa:hold", body: { text: "rapor" } });
    expect(held).toMatchObject({ code: "HELD_UNSENT", sent: false });
    expect(hub.retryOutbound(held.row.id)).toMatchObject({ code: "WHATSAPP_SEND_DENIED", sent: false, held: true });
    expect(hub.store.outbox).toHaveLength(1);
    const signed = { idempotencyKey: "id:2", from: "pusat", to: "hub", kind: "status", body: {} };
    signed.token = tokenFor("hub-local-test", signed);
    expect(hub.accept(signed).code).toBe("ACCEPTED");
    expect(hub.accept(signed).code).toBe("DUPLICATE");
  });

  it("assigns idle department agents and releases them", () => {
    const workforce = createWorkforce({ maxConcurrent: 6 });
    const hub = createHub({ safeCap: 4, workforce, root });
    for (const army of ["product", "supplier", "price", "stock", "order"]) {
      hub.accept({ idempotencyKey: `agent:${army}`, from: army, to: "hub", kind: "status", body: {} });
    }
    const wave = hub.runAdmitted(4);
    expect(wave.peak).toBe(4);
    expect(wave.results.map((item) => item.message.agentId)).toEqual(["product_profile", "supplier_profile", "price_profile", "stock_profile"]);
    expect(workforce.factory.busyCount()).toBe(0);
    expect(hub.store.messages.find((message) => message.from === "order").state).toBe("ACCEPTED");
    hub.runAdmitted(4);
    expect(hub.store.messages.every((message) => message.state === "PROCESSED")).toBe(true);
    expect(workforce.factory.busyCount()).toBe(0);
  });

  it("reads Pusat clips without writing the model", () => {
    const file = path.join(root, "data/models/avatars/pusat.glb");
    const walk = sampleClip(file, "walk");
    const sit = sampleClip(file, "sit");
    const fingers = sampleClip(file, "fingers");
    expect(walk).toMatchObject({ code: "CLIP_SAMPLED", fileWritten: false, photoreal: false });
    expect(walk.channels.some((channel) => channel.path === "translation" && channel.moved)).toBe(true);
    expect(sit.channels.some((channel) => channel.path === "rotation" && channel.moved)).toBe(true);
    expect(fingers.channels.filter((channel) => channel.path === "rotation").length).toBe(10);
    for (const relative of protectedFiles) expect(hash(relative)).toBe(before[relative]);
  });
});
