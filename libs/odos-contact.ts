/**
 * How to reach ODOS. One number, one place.
 *
 * The contact drawer carried `+233 20 000 0000` — a placeholder that looked
 * real enough to dial and went nowhere. Anyone who tried it concluded ODOS does
 * not answer its phone.
 *
 * Derived forms rather than three hand-typed strings: `tel:` wants E.164,
 * `wa.me` wants the same digits with no `+`, and the screen wants it grouped the
 * way a Ghanaian reads it. Typing those separately is how one of them ends up a
 * digit short.
 */

/** As printed on the card: a Ghana mobile in local form. */
export const ODOS_PHONE_LOCAL = "0541874005";

/** Ghana's country code, without the plus. */
const COUNTRY_CODE = "233";

/** `0541874005` -> `233541874005`: drop the trunk zero, prepend the country code. */
const international = `${COUNTRY_CODE}${ODOS_PHONE_LOCAL.replace(/^0/, "")}`;

/** `+233 54 187 4005` — grouped for reading, not for dialling. */
export const ODOS_PHONE_DISPLAY = `+${COUNTRY_CODE} ${ODOS_PHONE_LOCAL.slice(1, 3)} ${ODOS_PHONE_LOCAL.slice(3, 6)} ${ODOS_PHONE_LOCAL.slice(6)}`;

/** E.164, which is what `tel:` needs to work from any network. */
export const ODOS_PHONE_TEL = `tel:+${international}`;

/**
 * The same number on WhatsApp.
 *
 * `wa.me` takes digits only — a `+` or a space in there produces a page saying
 * the number is invalid rather than opening a chat.
 */
export const ODOS_WHATSAPP_URL = `https://wa.me/${international}`;
