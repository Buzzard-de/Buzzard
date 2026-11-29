/**
 * Pusat's office keeps the two photographs and adds a constructed 3D room.
 * The stills are not a scan. Movement uses the room clips, not the pictures.
 */
const fs = require("fs");
const path = require("path");

const DIR = "public/council/pusat-office";

const VIEWS = Object.freeze([
  { id: "desk", label: "Komuta masası", file: "desk.png", source: "desk" },
  { id: "command", label: "Kurmay duvarı", file: "command.png", source: "sheet" },
  { id: "entrance", label: "Genel Görünüm (Girişten)", file: "entrance.png", source: "sheet" },
  { id: "right", label: "Sağ Yan Görünüm", file: "right.png", source: "sheet" },
  { id: "left", label: "Sol Yan Görünüm", file: "left.png", source: "sheet" },
  { id: "lounge", label: "Dinlenme ve Görüşme Alanı", file: "lounge.png", source: "sheet" },
  { id: "library", label: "Kütüphane ve Arşiv", file: "library.png", source: "sheet" },
  { id: "meeting", label: "Toplantı ve Sunum Alanı", file: "meeting.png", source: "sheet" },
  { id: "plan", label: "Üstten Plan (Yerleşim)", file: "plan.png", source: "sheet" },
]);

function present(rel) {
  const disk = path.join(process.cwd(), rel);
  return fs.existsSync(disk) && fs.statSync(disk).isFile() && fs.statSync(disk).size > 1000;
}

function pusatOffice() {
  const sources = [
    { id: "sheet", file: `${DIR}/sheet.png` },
    { id: "desk", file: `${DIR}/desk.png` },
  ].map((row) => ({ ...row, present: present(row.file) }));
  const views = VIEWS.map((view) => {
    const file = `${DIR}/${view.file}`;
    return {
      id: view.id,
      label: view.label,
      source: view.source,
      file,
      url: `/${file.replace(/^public\//, "")}`,
      present: present(file),
    };
  });
  const geometry = `${DIR}/room.glb`;
  return {
    agentId: "pusat",
    kind: "constructed_room",
    scannedRoom: false,
    walkable: present(geometry),
    photoreal: false,
    primary: "/council/pusat-office/desk.png",
    sheet: "/council/pusat-office/sheet.png",
    sources,
    views,
    geometry: {
      file: geometry,
      url: "/council/pusat-office/room.glb",
      present: present(geometry),
      scannedRoom: false,
      facingYaw: Math.PI,
    },
  };
}

module.exports = { pusatOffice, VIEWS };
