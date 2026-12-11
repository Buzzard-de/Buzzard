"use strict";

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const MODULES = [
  ["runner.js", path.resolve(__dirname, "runner.js")],
  ["watchdog.js", path.resolve(__dirname, "watchdog.js")],
  ["cli.js", path.resolve(__dirname, "cli.js")],
  ["rollback.js", path.resolve(__dirname, "rollback.js")],
  ["keepWorking.js", path.resolve(__dirname, "../keepWorking.js")],
];

function sha256(bytes) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

function readModules(files) {
  return files.map(([file, filePath]) => {
    const bytes = fs.readFileSync(filePath);
    return { file, sha256: sha256(bytes), bytes: bytes.length };
  });
}

function versionOf(modules) {
  return sha256(Buffer.from(modules.map((item) => item.sha256).join(""))).slice(0, 16);
}

const LOADED = Object.freeze({
  version: versionOf(readModules(MODULES)),
  modules: Object.freeze(readModules(MODULES)),
  loadedAt: new Date().toISOString(),
});

function loadedBuild() {
  return LOADED;
}

function diskBuild() {
  const modules = readModules(MODULES);
  return { version: versionOf(modules), modules, readAt: new Date().toISOString() };
}

function memoryMatchesDisk() {
  const disk = diskBuild();
  return disk.version === LOADED.version;
}

module.exports = { loadedBuild, diskBuild, memoryMatchesDisk, sha256 };
