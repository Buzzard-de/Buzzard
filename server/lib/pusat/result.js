/**
 * Shared Pusat result envelope. Live commercial effects stay blocked.
 */
const PUSAT_LIVE = false;
const PUSAT_DRY_RUN = true;

function pusatOk(data, code = "OK") {
  return {
    ok: true,
    code,
    live: PUSAT_LIVE,
    dryRun: PUSAT_DRY_RUN,
    data,
  };
}

function pusatFail(code, error, data) {
  const result = {
    ok: false,
    code,
    live: PUSAT_LIVE,
    dryRun: PUSAT_DRY_RUN,
    error: error || code,
  };
  if (data !== undefined) result.data = data;
  return result;
}

module.exports = { PUSAT_LIVE, PUSAT_DRY_RUN, pusatOk, pusatFail };
