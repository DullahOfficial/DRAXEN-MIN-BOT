// lib/stylish.js – Reusable stylish message template
// The header bot name and the "powered by" footer come from the
// PER-NUMBER bot identity (lib/botIdentity.js) — the name the owner of
// THIS number set with .setbotname. AsyncLocalStorage carries the current
// number through the message handler, so every stylishMessage() call
// (all 251 of them across the plugins) shows that number's own name
// automatically; a caller only passes botName/customFooter when it wants
// to override it for one message. A number that never set a name shows
// the original 𝗗𝗥𝗔𝗫𝗘𝗡-𝗠𝗜𝗡𝗜 defaults — never another user's name.
//
// Box design (Meer's, 2026-11-14 — replaces the v2.2 ┉┉ box):
//   ╭─⧼ `NAME` ⧽─┈≽        header, NAME = per-number bot name in
//   *│✾├─⋄* ...            small-caps font (same as the menu boxes)
//   *│✾└─⋄* ...            last item uses └, the rest use ├
//   ╰──────────┈⊷          bottom
//   > 𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ ...      footer (per-number, after the box — unchanged)
// Text (title, labels, values, time) is rendered in Meer's small-caps
// style via stylize() — with two protections added 2026-11-14 at the
// owner's request:
//   • DIGITS never change: phone numbers keep their real 0-9 digits,
//     so WhatsApp mentions (@9230…), tap-to-call and copy-paste keep
//     working — fancy 𝟵𝟮𝟯 digits broke all of that.
//   • URLs never change, in ANY form — https://…, www.… and bare
//     domains like falconmd.cyou/pair all pass through plain, so
//     they stay clickable. (The old code only spared https:// URLs.)
const { getBotNameSync, getBotFooterSync, DEFAULT_FOOTER } = require('./botIdentity');

const BOT_NAME = '𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜';
const BOX_BOTTOM = '╰──────────┈⊷';

// ─── SMALL CAPS: Meer's text style ─────────────────
// Converts plain text to small caps (a→ᴀ, b→ʙ, ...) so the bot's
// message text renders in the small-caps style Meer chose. 's' and 'x'
// have no small-caps form, so they stay as-is. Characters already
// stylised (or outside a-z/A-Z) pass through unchanged — and DIGITS
// pass through unchanged too, on purpose: a stylised number is not a
// real number any more, and @mentions of it silently stop working.
const SMALL_CAPS_MAP = {
    'a': 'ᴀ', 'b': 'ʙ', 'c': 'ᴄ', 'd': 'ᴅ', 'e': 'ᴇ', 'f': 'ғ', 'g': 'ɢ', 'h': 'ʜ', 'i': 'ɪ', 'j': 'ᴊ', 'k': 'ᴋ', 'l': 'ʟ', 'm': 'ᴍ', 'n': 'ɴ', 'o': 'ᴏ', 'p': 'ᴘ', 'q': 'ǫ', 'r': 'ʀ', 's': 's', 't': 'ᴛ', 'u': 'ᴜ', 'v': 'ᴠ', 'w': 'ᴡ', 'x': 'x', 'y': 'ʏ', 'z': 'ᴢ',
    'A': 'ᴀ', 'B': 'ʙ', 'C': 'ᴄ', 'D': 'ᴅ', 'E': 'ᴇ', 'F': 'ғ', 'G': 'ɢ', 'H': 'ʜ', 'I': 'ɪ', 'J': 'ᴊ', 'K': 'ᴋ', 'L': 'ʟ', 'M': 'ᴍ', 'N': 'ɴ', 'O': 'ᴏ', 'P': 'ᴘ', 'Q': 'ǫ', 'R': 'ʀ', 'S': 's', 'T': 'ᴛ', 'U': 'ᴜ', 'V': 'ᴠ', 'W': 'ᴡ', 'X': 'x', 'Y': 'ʏ', 'Z': 'ᴢ',
};

function stylize(text) {
    if (text == null) return '';
    return String(text).split('').map(ch => SMALL_CAPS_MAP[ch] || ch).join('');
}

// Matches anything that must stay 100% plain: full URLs, www. links,
// email addresses, and bare domains (with or without a path) such as
// falconmd.cyou/pair — a stylised link is not a link any more.
const PLAIN_TOKEN = /(https?:\/\/\S+|www\.\S+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|[\w-]+(?:\.[\w-]+)+(?:\/\S*)?)/g;
const PLAIN_FULL = /^(?:https?:\/\/\S+|www\.\S+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|[\w-]+(?:\.[\w-]+)+(?:\/\S*)?)$/;

// Stylise text, but leave URLs, emails, bare domains and all digits
// untouched so they stay clickable / mentionable / copyable.
function stylizeValue(text) {
    const s = String(text ?? '');
    return s.split(PLAIN_TOKEN).map(part =>
        PLAIN_FULL.test(part) ? part : stylize(part)
    ).join('');
}

// ─── PLAIN ASCII: undo mathematical styling ────────
// Mathematical alphanumeric characters (bold, sans-serif bold, …)
// have no small-caps form, so they would pass through stylize()
// unchanged and the header name would render in the wrong font.
// Normalise them to plain ASCII first, so the header name ALWAYS
// renders in Meer's small-caps font — e.g. the unset-name fallback
// '𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜' becomes '𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜', then '𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜'.
// Iterates by code point (Array.from), not UTF-16 unit, because these
// characters live outside the BMP and split('') would break them.
function toPlainAscii(text) {
    return Array.from(String(text ?? '')).map(ch => {
        const cp = ch.codePointAt(0);
        const inRange = (lo, hi, base) => (cp >= lo && cp <= hi)
            ? String.fromCharCode(cp - lo + base) : null;
        return (
            // Bold
            inRange(0x1D400, 0x1D419, 65) || inRange(0x1D41A, 0x1D433, 97) ||
            // Italic
            inRange(0x1D434, 0x1D44D, 65) || inRange(0x1D44E, 0x1D467, 97) ||
            // Bold Italic
            inRange(0x1D468, 0x1D481, 65) || inRange(0x1D482, 0x1D49B, 97) ||
            // Sans-Serif
            inRange(0x1D5A0, 0x1D5B9, 65) || inRange(0x1D5BA, 0x1D5D3, 97) ||
            // Sans-Serif Bold
            inRange(0x1D5D4, 0x1D5ED, 65) || inRange(0x1D5EE, 0x1D607, 97) ||
            // Sans-Serif Italic
            inRange(0x1D608, 0x1D621, 65) || inRange(0x1D622, 0x1D63B, 97) ||
            // Sans-Serif Bold Italic (the unset-name fallback '𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜')
            inRange(0x1D63C, 0x1D655, 65) || inRange(0x1D656, 0x1D66F, 97) ||
            // Monospace
            inRange(0x1D670, 0x1D689, 65) || inRange(0x1D68A, 0x1D6A3, 97) ||
            // Bold digits / Sans-Serif Bold digits
            inRange(0x1D7CE, 0x1D7D7, 48) || inRange(0x1D7EC, 0x1D7F5, 48) ||
            ch
        );
    }).join('');
}

// ─── FOOTER: everything on ONE line ─────────────────
const FOOTER_TEXT = `> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*`;

function stylishMessage(title, fields, customFooter = null, botName = null) {
    // Header name: per-number bot name, in Meer's small-caps font.
    const name = stylize(toPlainAscii(botName || getBotNameSync()));

    // Body items: title first, then one item per field. Last item
    // uses └, every earlier item uses ├ — same as the menu boxes.
    const items = [`*${stylizeValue(title)}*`];
    for (const field of fields) {
        const label = field.label || '';
        const value = field.value || '';
        items.push(`*${stylizeValue(label)}:* ${stylizeValue(value)}`);
    }

    const lines = [`╭─⧼ \`${name}\` ⧽─┈≽`];
    items.forEach((item, i) => {
        const branch = i === items.length - 1 ? '└' : '├';
        lines.push(`*│✾${branch}─⋄* ${item}`);
    });
    lines.push(BOX_BOTTOM);
    // A caller passing the stock footer string gets the DYNAMIC footer:
    // the old per-file XD_FOOTER constants all carry that same literal,
    // so a renamed bot shows its new name everywhere. A genuinely
    // different custom footer still wins.
    const footer = (!customFooter || customFooter === DEFAULT_FOOTER) ? getBotFooterSync() : customFooter;
    lines.push(footer);

    return lines.join('\n');
}

module.exports = { stylishMessage, stylize, stylizeValue, toPlainAscii, BOT_NAME, SMALL_CAPS_MAP };
