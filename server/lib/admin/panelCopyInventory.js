/**
 * Read-only count of admin panel modules and remaining German literals.
 * It does not rewrite panel copy.
 */
const fs = require("fs");
const path = require("path");

const PANEL_DIR = path.join(__dirname, "..", "..", "..", "components", "admin");
const GERMAN = /[äöüÄÖÜß]/;

function inventory() {
  const files = fs.readdirSync(PANEL_DIR).filter((name) => name.endsWith(".tsx"));
  const germanLiteralFiles = files.filter((name) => GERMAN.test(fs.readFileSync(path.join(PANEL_DIR, name), "utf8")));
  return {
    panelCount: files.length,
    germanLiteralFiles,
    germanLiteralCount: germanLiteralFiles.length,
    localized: files.filter((name) => !germanLiteralFiles.includes(name)),
  };
}

module.exports = { inventory };
