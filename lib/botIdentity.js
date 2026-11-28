// lib/botIdentity.js — bot identity for 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜 (mini base), PER-NUMBER.
//
// Each connected number keeps its OWN bot name, stored as a bot_settings
// row `botName_<digits>` (set with .setbotname). One number's .setbotname
// NEVER changes another number's name. A number that never set its own
// name shows the server-wide name (bot_settings 'botName', set with
// `.setbotname all <name>`), and a server with no name set shows
// '𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜'.
//
// How the name reaches the ~300 stylishMessage() calls that don't pass a
// name: an AsyncLocalStorage holds the "current bot number" for the
// message being handled (index.js calls enterBotNumber(number) at the top
// of the messages.upsert handler and the group-participants handler),
// and the sync getters below resolve per-number from the SQLite
// bot_settings table (sync better-sqlite3 read, in-memory cached — see
// database.js), so stylishMessage() can call getBotNameSync() /
// getBotFooterSync() inline with no await. Callers that know the number
// (sendWelcomeMessage, .setbotname) pass it explicitly instead.
//
// Persistence: `botName_<number>` rows are ordinary bot_settings rows,
// so the existing mirror (database.js setBotSetting -> mirrorBotSetting
// -> MongoDB 'bot-setting' docs, restored into SQLite on boot) carries
// them across restarts AND re-pairing — a re-pair never wipes
// bot_settings, so a number's own name stays put.
const { AsyncLocalStorage } = require('async_hooks');
const database = require('../database');

const DEFAULT_BOT_NAME = '𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜';
const DEFAULT_OWNER_NAME = '𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜';
const DEFAULT_OWNER_NUMBER = '255716945971';
const DEFAULT_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

// ─── Bot-number context (𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜 pattern) ───
// AsyncLocalStorage: the bot number (digits) of the message being handled.
const botNumberALS = new AsyncLocalStorage();

function digitsOf(n) {
    return String(n || '').replace(/[^0-9]/g, '');
}

// Accept a number string, or a Baileys socket (derive from conn.user.id).
function resolveNumber(input) {
    if (!input) return '';
    if (typeof input === 'object') {
        const id = input.user && input.user.id ? String(input.user.id) : '';
        return digitsOf(id.split(':')[0].split('@')[0]);
    }
    return digitsOf(input);
}

function enterBotNumber(number) {
    botNumberALS.enterWith(digitsOf(number));
}
function runWithBotNumber(number, fn) {
    return botNumberALS.run(digitsOf(number), fn);
}
function getCurrentBotNumber() {
    return botNumberALS.getStore() || '';
}

// Per-number bot-name key in bot_settings: `botName_<digits>`.
function perNumberNameKey(number) {
    const n = digitsOf(number);
    return n ? `botName_${n}` : null;
}

// ─── Sync getters for stylishMessage() defaults ───
// `number` may be a number string, a Baileys socket, or omitted (then
// the AsyncLocalStorage current number is used). Resolution order:
// this number's own name -> server-wide name -> default.
function getBotNameSync(number) {
    const n = resolveNumber(number) || getCurrentBotNumber();
    if (n) {
        try {
            const own = database.getBotSetting(`botName_${n}`);
            if (typeof own === 'string' && own.trim()) return own.trim();
        } catch (_) {}
    }
    try {
        const name = database.getBotSetting('botName');
        if (typeof name === 'string' && name.trim()) return name.trim();
    } catch (_) {}
    return DEFAULT_BOT_NAME;
}

// Sans-serif bold italic (Falcon's toSansBold): A-Z -> 𝘼-𝙕, 0-9 -> 𝟬-𝟵.
// Plain names get styled; already-styled names pass through unchanged.
function toSansBold(text) {
    if (!text || typeof text !== 'string') return '';
    return text.toUpperCase().split('').map(ch => {
        const code = ch.charCodeAt(0);
        if (code >= 65 && code <= 90) return String.fromCodePoint(0x1D63C + (code - 65));
        if (code >= 48 && code <= 57) return String.fromCodePoint(0x1D7EC + (code - 48));
        return ch;
    }).join('');
}

// The "powered by" footer — ALWAYS built from the bot name the owner
// set with .setbotname, so the whole bot follows the name A to Z.
// For the default name the output is byte-identical to DEFAULT_FOOTER.
function buildFooter(name) {
    return `> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ ${toSansBold(name)}*`;
}

function getBotFooterSync(number) {
    return buildFooter(getBotNameSync(number));
}

function getOwnerNameSync() {
    try {
        const names = database.getOwnerNames();
        if (Array.isArray(names) && names[0]) return names[0];
    } catch (_) {}
    return DEFAULT_OWNER_NAME;
}

function getOwnerNumberSync() {
    try {
        const owners = database.getOwners();
        if (Array.isArray(owners) && owners[0]) return owners[0];
    } catch (_) {}
    return DEFAULT_OWNER_NUMBER;
}

// ─── Reference-compatible getters (take an optional config object) ───
function getBotName(userConfig) {
    const name = userConfig && userConfig.BOT_NAME;
    if (typeof name === 'string' && name.trim()) return name.trim();
    return getBotNameSync();
}

function getOwnerName(userConfig) {
    const name = userConfig && userConfig.OWNER_NAME;
    if (typeof name === 'string' && name.trim()) return name.trim();
    return getOwnerNameSync();
}

function getOwnerNumber(userConfig) {
    const num = userConfig && userConfig.OWNER_NUMBER;
    if (typeof num === 'string' && num.trim()) return num.trim().replace(/[^0-9]/g, '');
    return getOwnerNumberSync();
}

// The "powered by" footer — the name after it is the bot name the
// owner set with .setbotname (falls back to the 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜 default).
function getBotFooter(userConfig) {
    return buildFooter(getBotName(userConfig));
}

module.exports = {
    getBotName, getOwnerName, getOwnerNumber, getBotFooter,
    getBotNameSync, getBotFooterSync, getOwnerNameSync, getOwnerNumberSync,
    DEFAULT_BOT_NAME, DEFAULT_FOOTER,
    enterBotNumber, runWithBotNumber, getCurrentBotNumber, resolveNumber, perNumberNameKey,
};
