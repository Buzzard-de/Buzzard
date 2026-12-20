/** Approved public contact source. Do not invent extra mailboxes or numbers. */
const CONTACT_EMAIL = process.env.CONTACT_EMAIL || process.env.NEXT_PUBLIC_CONTACT_EMAIL || "info@buzzard24.de";
const CONTACT_PHONE_TEL = process.env.CONTACT_PHONE || process.env.NEXT_PUBLIC_CONTACT_PHONE || "+4915126219394";
const CONTACT_PHONE_DISPLAY =
  process.env.CONTACT_PHONE_DISPLAY || process.env.NEXT_PUBLIC_CONTACT_PHONE_DISPLAY || "+49 151 26219394";

function getPublicContact() {
  return {
    email: CONTACT_EMAIL,
    phoneTel: CONTACT_PHONE_TEL,
    phoneDisplay: CONTACT_PHONE_DISPLAY,
    source: "lib/site/contact.ts + server/lib/siteContact.js",
    verifiedMailbox: false,
    verifiedPhoneReachability: false,
  };
}

module.exports = {
  CONTACT_EMAIL,
  CONTACT_PHONE_TEL,
  CONTACT_PHONE_DISPLAY,
  getPublicContact,
};
