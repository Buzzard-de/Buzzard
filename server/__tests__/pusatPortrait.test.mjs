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
  it("stands the owner photographs on Pusat's body and does not call it a scan", () => {
    const png = readFileSync("public/council/pusat.png");
    expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    expect(statSync("public/council/pusat-reference.png").size).toBeGreaterThan(1000);
    expect(statSync("public/council/pusat-body.png").size).toBeGreaterThan(1000);
    const agent = getAgent("pusat");
    expect(agent.avatar_profile).toMatchObject({
      status: "PHOTOGRAPH",
      file: "public/council/pusat.png",
      reference: "public/council/pusat-reference.png",
      body: "data/models/avatars/pusat.gltf",
      figure: "public/council/pusat-body.png",
      source: "owner_photograph",
      kind: "photograph",
      is3d: true,
      scannedBody: false,
      photoreal: false,
    });
    expect(roster().find((member) => member.id === "pusat").avatar).toBe("/council/pusat-body.png");
    const row = memberAssetRegistry().find((item) => item.agentId === "pusat");
    expect(row).toMatchObject({
      avatarAsset: "PARTIAL",
      portrait: "/council/pusat.png",
      figure: "/council/pusat-body.png",
      photograph: true,
      previewMesh: false,
      photoreal: false,
      digitalHuman: false,
      realCharacter: false,
      ownVoice: false,
    });
    const others = memberAssetRegistry().filter((item) => item.agentId !== "pusat");
    expect(others.every((item) => item.avatarAsset === "BLOCKED_ASSET" && item.photograph === false)).toBe(true);
    const face = presentSpeaker({ agentId: "pusat", wav: null, state: "idle" });
    expect(face).toMatchObject({
      portrait: "/council/pusat.png",
      figure: "/council/pusat-body.png",
      photograph: true,
      photoreal: false,
      digitalHuman: false,
      scannedBody: false,
      previewMesh: false,
      is3d: true,
      views: ["pusat-front.png", "pusat-back.png", "pusat-side.png", "pusat-face.png"],
      sources: ["public/council/pusat-reference.png", "public/council/pusat.png"],
    });
    const session = body.openSession({ actorId: "pusat", profileKey: "pusat", lang: "tr" });
    expect(session).toMatchObject({
      ok: true,
      agentId: "pusat",
      avatar: "/council/pusat-body.png",
      portrait: "/council/pusat.png",
      body: "data/models/avatars/pusat.gltf",
      audio: false,
      rendered: false,
    });
    body.clearSessions();
  });
});
