import { createRequire } from "node:module";
import { readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { pusatOffice } = require("../lib/pusat/office.js");
const { getAgent } = require("../lib/buzzardNative/core/identityRegistry.js");
const { roster } = require("../lib/pusat/council.js");
const body = require("../lib/buzzardNative/engines/digitalBodySession.js");

describe("Pusat office", () => {
  it("uses both photographs as the office and its views", () => {
    const sheet = readFileSync("public/council/pusat-office/sheet.png");
    const desk = readFileSync("public/council/pusat-office/desk.png");
    expect(sheet.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    expect(desk.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    expect(sheet.length).toBeGreaterThan(1000);
    expect(desk.length).toBeGreaterThan(1000);

    const office = pusatOffice();
    expect(office).toMatchObject({
      agentId: "pusat",
      kind: "constructed_room",
      scannedRoom: false,
      walkable: true,
      photoreal: false,
      primary: "/council/pusat-office/desk.png",
      sheet: "/council/pusat-office/sheet.png",
    });
    expect(office.sources.map((row) => row.id)).toEqual(["sheet", "desk"]);
    expect(office.sources.every((row) => row.present === true)).toBe(true);
    expect(office.views.map((view) => view.id)).toEqual([
      "desk",
      "command",
      "entrance",
      "right",
      "left",
      "lounge",
      "library",
      "meeting",
      "plan",
    ]);
    expect(office.views.map((view) => view.label)).toEqual([
      "Komuta masası",
      "Kurmay duvarı",
      "Genel Görünüm (Girişten)",
      "Sağ Yan Görünüm",
      "Sol Yan Görünüm",
      "Dinlenme ve Görüşme Alanı",
      "Kütüphane ve Arşiv",
      "Toplantı ve Sunum Alanı",
      "Üstten Plan (Yerleşim)",
    ]);
    expect(office.views.every((view) => view.present === true && statSync(view.file).size > 1000)).toBe(true);
    expect(office.views.filter((view) => view.source === "sheet")).toHaveLength(8);
    expect(office.views.filter((view) => view.source === "desk")).toHaveLength(1);

    expect(office.geometry).toMatchObject({
      file: "public/council/pusat-office/room.glb",
      url: "/council/pusat-office/room.glb",
      present: true,
      scannedRoom: false,
    });
    expect(statSync(office.geometry.file).size).toBeGreaterThan(1000);
    expect(getAgent("pusat").office_profile).toMatchObject({
      status: "CONSTRUCTED",
      sheet: "public/council/pusat-office/sheet.png",
      desk: "public/council/pusat-office/desk.png",
      room: "public/council/pusat-office/room.glb",
      source: "owner_photograph",
      kind: "constructed_room",
      scannedRoom: false,
      walkable: true,
    });
    expect(roster().find((member) => member.id === "pusat").office).toBe("/council/pusat-office/desk.png");
    expect(roster().filter((member) => member.id !== "pusat").every((member) => member.office === null)).toBe(true);

    const session = body.openSession({ actorId: "pusat", profileKey: "pusat", lang: "tr" });
    expect(session).toMatchObject({
      ok: true,
      office: "/council/pusat-office/desk.png",
      officeSheet: "/council/pusat-office/sheet.png",
      room: "public/council/pusat-office/room.glb",
      audio: false,
      rendered: false,
    });
    expect(session.roomScene.ok).toBe(true);
    expect(session.roomScene.scannedRoom).toBe(false);
    body.clearSessions();
  });
});
