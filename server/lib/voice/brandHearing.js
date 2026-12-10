/**
 * Local hearing cleanup for the Buzzard name. No microphone, model, or network.
 */

function normalizeBrandHearing(transcript) {
  const original = String(transcript || "");
  const brandPattern = /(^|[^\p{L}\p{N}_])([Bb])(?:[uüUÜ][Zz]ard|u[\s-]+[Zz]ard)/gu;
  const suffixBoundary = /^(?:['’]?(?:nın|nin|nun|nün|ın|in|un|ün|ı|i|u|ü))?(?=$|[^\p{L}\p{N}_])/u;
  const text = original.replace(brandPattern, (match, lead, initial, offset) => {
    const after = original.slice(offset + match.length);
    if (!suffixBoundary.test(after)) return match;
    return `${lead}${initial === "B" ? "Buzzard" : "buzzard"}`;
  });
  return { text, original, normalized: text !== original };
}

module.exports = { normalizeBrandHearing };
