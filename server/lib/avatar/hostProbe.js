"use strict";

const fs = require("fs");

const PERSONAS = Object.freeze([
  { id: "amelia", role: "ambassador" },
  { id: "adrian", role: "ambassador" },
  { id: "mira", role: "influencer" },
  { id: "leon", role: "influencer" },
]);

function readText(file) {
  try {
    return fs.readFileSync(file, "utf8").trim();
  } catch {
    return null;
  }
}

function exists(file) {
  try {
    return fs.existsSync(file);
  } catch {
    return false;
  }
}

function pciDevices() {
  const root = "/sys/bus/pci/devices";
  if (!exists(root)) return [];
  return fs.readdirSync(root).map((name) => ({
    slot: name,
    vendor: readText(`${root}/${name}/vendor`),
    device: readText(`${root}/${name}/device`),
    class: readText(`${root}/${name}/class`),
  }));
}

function inspectHost() {
  const cpuinfo = readText("/proc/cpuinfo") || "";
  const model = (cpuinfo.match(/^model name\s*:\s*(.+)$/m) || [])[1] || null;
  const vendor = (cpuinfo.match(/^vendor_id\s*:\s*(.+)$/m) || [])[1] || null;
  const flags = ((cpuinfo.match(/^flags\s*:\s*(.+)$/m) || [])[1] || "").split(/\s+/).filter(Boolean);
  const mem = Number((readText("/proc/meminfo") || "").match(/MemTotal:\s+(\d+)/)?.[1] || 0);
  const devices = pciDevices();
  const display = devices.find((item) => item.class === "0x030000" || item.class === "0x030200") || null;
  const hostBridge = devices.find((item) => item.class === "0x060000") || null;
  const virtio = devices.some((item) => item.vendor === "0x1af4");
  const gpuPresent = Boolean(display) || exists("/dev/nvidia0") || exists("/dev/dri/renderD128");
  const facts = {
    hypervisor: flags.includes("hypervisor") ? "kvm" : "bare-metal-or-unknown",
    cpuModel: model,
    cpuVendor: vendor,
    cpus: Number(readText("/sys/devices/system/cpu/online")?.split("-").pop()) + 1 || 0,
    memoryKiB: mem,
    vector: flags.filter((flag) => /^(avx|amx|sse)/.test(flag)),
    dmiReadable: readText("/sys/class/dmi/id/board_name") != null,
    boardVendor: readText("/sys/class/dmi/id/board_vendor"),
    boardName: readText("/sys/class/dmi/id/board_name"),
    biosVersion: readText("/sys/class/dmi/id/bios_version"),
    hostBridge,
    virtio,
    gpuPresent,
    hardwareEncoder: gpuPresent,
    vramBytes: null,
    cameraPresent: exists("/dev/video0"),
    microphonePresent: exists("/dev/snd/pcmC0D0c"),
    playbackPresent: exists("/dev/snd/pcmC0D0p"),
    cpufreq: exists("/sys/devices/system/cpu/cpu0/cpufreq/scaling_governor"),
    thermal: exists("/sys/class/thermal"),
    powerSupply: exists("/sys/class/power_supply"),
  };
  if (!Number.isFinite(facts.cpus) || facts.cpus < 1) facts.cpus = (cpuinfo.match(/^processor\s*:/gm) || []).length;
  return facts;
}

function classify(facts) {
  const liveMedia = facts.cameraPresent === true && facts.microphonePresent === true && facts.hardwareEncoder === true;
  return {
    liveVoice: facts.microphonePresent && facts.playbackPresent ? "SINIRLI" : "UYGUN DEĞİL",
    webrtc: liveMedia ? "SINIRLI" : "UYGUN DEĞİL",
    avatarView: facts.cpus >= 2 ? "SINIRLI" : "UYGUN DEĞİL",
    lipSync: facts.cpus >= 1 ? "SINIRLI" : "UYGUN DEĞİL",
    faceHead: facts.cpus >= 1 ? "SINIRLI" : "UYGUN DEĞİL",
    p720: liveMedia ? "SINIRLI" : "UYGUN DEĞİL",
    p1080: liveMedia && facts.gpuPresent ? "SINIRLI" : "UYGUN DEĞİL",
    multiAvatar: facts.cpus >= 4 ? "SINIRLI" : "UYGUN DEĞİL",
    localVision: facts.gpuPresent ? "SINIRLI" : "UYGUN DEĞİL",
  };
}

function boardVerdict(facts) {
  return {
    code: "INSUFFICIENT_EVIDENCE",
    replaceBoard: false,
    dmiReadable: facts.dmiReadable === true,
    hostBridge: facts.hostBridge ? `${facts.hostBridge.vendor}:${facts.hostBridge.device}` : null,
    gpuPresent: facts.gpuPresent === true,
    reason: "DMI, BIOS, RAM slots, and power limits were not readable. No measurement shows that the motherboard itself is the failing part.",
  };
}

module.exports = { PERSONAS, inspectHost, classify, boardVerdict };
