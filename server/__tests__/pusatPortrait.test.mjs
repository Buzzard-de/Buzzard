import { createRequire } from "node:module";
import { readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { getAgent } = require("../lib/buzzardNative/core/identityRegistry.js");
const { roster } = require("../lib/pusat/council.js");
const { memberAssetRegistry } = require("../lib/voice/memberAssets.js");
const { presentSpeaker } = require("../lib/voice/meshAvatar.js");
const body = require("../lib/buzzardNative/engines/digitalBodySession.js");

describe("Pusat portrait", () => {
  it("uses the owner photograph and keeps the mesh blocked", () => {
    const png = readFileSync("public/council/pusat.png");
    expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    expect(statSync("public/council/pusat-reference.png").size).toBeGreaterThan(1000);
    const agent = getAgent("pusat");
    expect(agent.avatar_profile).toMatchObject({
      status: "PORTRAIT",
      file: "public/council/pusat.png",
      reference: "public/council/pusat-reference.png",
      source: "owner_photograph",
      is3d: false,
    });
    expect(roster().find((member) => member.id === "pusat").avatar).toBe("/council/pusat.png");
    const row = memberAssetRegistry().find((item) => item.agentId === "pusat");
    expect(row).toMatchObject({
      avatarAsset: "BLOCKED_ASSET",
      portrait: "/council/pusat.png",
      previewMesh: true,
      photoreal: false,
      digitalHuman: false,
      realCharacter: false,
      ownVoice: false,
    });
    const face = presentSpeaker({ agentId: "pusat", wav: null, state: "idle" });
    expect(face).toMatchObject({ portrait: "/council/pusat.png", photoreal: false, digitalHuman: false, previewMesh: true, is3d: false });
    const session = body.openSession({ actorId: "pusat", profileKey: "pusat", lang: "tr" });
    expect(session).toMatchObject({ ok: true, agentId: "pusat", avatar: "/council/pusat.png", audio: false, rendered: false });
    body.clearSessions();
  });
});
