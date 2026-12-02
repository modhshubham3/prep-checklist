// A token that lets ONE notification button mark ONE question, for a day. The service worker cannot read localStorage,
// so cron signs { id, exp } with CRON_SECRET and puts it into the push; /api/mark checks it. A leaked token can only
// mark that one question haan / thoda / naa.
const crypto = require("crypto");

const sig = (id, exp) => crypto.createHmac("sha256", process.env.CRON_SECRET || "").update("mark:" + id + ":" + exp).digest("hex").slice(0, 32);

function mint(id, ms) {
  const exp = Date.now() + (ms || 24 * 3600 * 1000);
  return { id, exp, sig: sig(id, exp) };
}

function check(id, exp, given) {
  if (!process.env.CRON_SECRET || typeof given !== "string" || !(exp > Date.now())) return false;
  const want = Buffer.from(sig(id, exp)), have = Buffer.from(given);
  return want.length === have.length && crypto.timingSafeEqual(want, have);
}

module.exports = { mint, check };
