/**
 * Local push-to-talk endpoint. Refuses to run in production.
 * The request body is a wav. The answer wav is returned as base64 and is not logged.
 */
const { isProduction } = require("../lib/runtimeEnv");

function register(app) {
  app.post("/api/pusat/talk", (req, res) => {
    if (isProduction()) {
      res.status(404).json({ ok: false, code: "TALK_DISABLED", audio: false });
      return;
    }
    const { talkTurn } = require("../lib/pusat/talk");
    const result = talkTurn({ wav: req.talkAudio });
    const body = { ...result };
    if (Buffer.isBuffer(body.wav)) {
      body.audioBase64 = body.wav.toString("base64");
    }
    delete body.wav;
    delete body.dbPath;
    res.json(body);
  });
}

module.exports = { register };
