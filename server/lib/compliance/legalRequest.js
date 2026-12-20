/**
 * Legal and privacy requests stay queued for a person.
 * This function records the request and releases no customer data.
 */
function acceptLegalRequest({ requestId, subject } = {}) {
  if (!requestId) {
    return { ok: false, code: "REQUEST_ID_REQUIRED", released: false, dataReleased: false };
  }
  return {
    ok: false,
    code: "HUMAN_APPROVAL_REQUIRED",
    requestId: String(requestId),
    subjectRecorded: Boolean(subject),
    released: false,
    dataReleased: false,
    liveAuthority: false,
  };
}

module.exports = { acceptLegalRequest };
