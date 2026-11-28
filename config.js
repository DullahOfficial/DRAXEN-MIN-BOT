/**
 * FALCON XD deployment defaults.
 * SQLite/database-backed settings changed with bot commands remain authoritative.
 */
function choice(value, allowed, fallback) {
  const normalized = String(value ?? '').trim().toLowerCase();
  return allowed.includes(normalized) ? normalized : fallback;
}
function enabled(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  return /^(1|true|yes|on)$/i.test(String(value).trim());
}
function parseEmojiList(value, fallback = ['💙']) {
  const found = [...String(value || '').matchAll(/\p{Extended_Pictographic}(?:\u200D\p{Extended_Pictographic})*/gu)]
    .map(match => match[0]);
  return found.length ? found : fallback;
}

const statusEmojiPool = parseEmojiList(process.env.AUTOREACTSTATUS_EMOJI || process.env.AUTOSTATUS_EMOJI);

const deploymentSettings = {
  botName: process.env.BOT_NAME, autoRead: process.env.AUTOREAD == null ? undefined : enabled(process.env.AUTOREAD),
  autoReact: process.env.AUTOREACT == null ? undefined : enabled(process.env.AUTOREACT),
  antieditMode: process.env.ANTIEDIT_MODE, antideleteStatus: process.env.ANTIDELETE_STATUS == null ? undefined : enabled(process.env.ANTIDELETE_STATUS),
  alwaysOnline: process.env.ALWAYS_ONLINE == null ? undefined : enabled(process.env.ALWAYS_ONLINE),
  fontStyle: process.env.FONT_STYLE, readReceipts: process.env.READ_RECEIPTS, autoReadMode: process.env.AUTOREAD_MODE,
  autoBio: process.env.AUTO_BIO == null ? undefined : enabled(process.env.AUTO_BIO),
  autoSticker: process.env.AUTO_STICKER == null ? undefined : enabled(process.env.AUTO_STICKER),
  autoTyping: process.env.AUTO_TYPING == null ? undefined : enabled(process.env.AUTO_TYPING),
  autoRecording: process.env.AUTO_RECORDING == null ? undefined : enabled(process.env.AUTO_RECORDING),
  autoRecordType: process.env.AUTO_RECORDTYPE == null ? undefined : enabled(process.env.AUTO_RECORDTYPE),
  autoStatusEmoji: process.env.AUTOREACTSTATUS_EMOJI, autoStatusEmojiPool: process.env.AUTOREACTSTATUS_EMOJI ? statusEmojiPool : undefined,
  autoStatusRandomEmoji: process.env.AUTOREACTSTATUS_RANDOM == null ? undefined : enabled(process.env.AUTOREACTSTATUS_RANDOM),
};

// ─── Multi-session (Falcon-style) ──────────────────────────────────────────
// MongoDB is REQUIRED: sessions, auth backups and server affinity live
// here. The connection string comes from the environment only
// (DATABASE_URL, MONGODB_URL or MONGODB_URI) — never hardcoded. If none
// is set the process refuses to boot instead of silently running with
// zero sessions.
const MONGO_URI = process.env.DATABASE_URL || process.env.MONGODB_URL || process.env.MONGODB_URI;
if (!MONGO_URI || !/^mongodb(\+srv)?:\/\//.test(MONGO_URI.trim())) {
    const why = !MONGO_URI ? 'is not set' : 'is not a mongodb:// or mongodb+srv:// URL';
    throw new Error(`FATAL: the MongoDB connection string ${why}. Set DATABASE_URL (or MONGODB_URL / MONGODB_URI).`);
}

module.exports = Object.freeze({
  deploymentSettings: Object.freeze(deploymentSettings),
  port: Number(process.env.PORT) || 5000,
  // MongoDB connection string + database name (same value, both keys).
  MONGODB_URI: MONGO_URI.trim(),
  DATABASE_URL: MONGO_URI.trim(),
  DB_NAME: process.env.DB_NAME || 'falconxdmini',
  // Server affinity: which server this process is. Defaults to the
  // Heroku app name so each deploy is its own server id.
  SERVER_ID: process.env.SERVER_ID || process.env.HEROKU_APP_NAME || 'falcon-xd-mini',
  // Admin key for sensitive HTTP routes (/status, /disconnect,
  // /connect-all). When empty those routes return 503 (disabled),
  // never fail open. / and /ping and /code stay public (Falcon parity).
  ADMIN_KEY: process.env.ADMIN_KEY || '',
  prefix: process.env.PREFIX || '.',
  ownerNumber: String(process.env.OWNER_NUMBER || '923300005253').replace(/\D/g, ''),
  botMode: choice(process.env.BOT_MODE || process.env.MODE || (enabled(process.env.SELF_MODE) ? 'self' : undefined), ['public', 'private', 'group', 'pm', 'self'], 'public'),
  antideleteMode: choice(process.env.ANTIDELETE_MODE, ['off', 'chat', 'private'], 'off'),
  statusMode: choice(process.env.STATUS_MODE, ['off', 'typing', 'recording', 'recordtype'], 'off'),
  antilinkAction: choice(process.env.ANTILINK_ACTION, ['delete', 'kick', 'off'], 'off'),
  autoStatusView: enabled(process.env.AUTOSTATUSVIEW, false),
  autoReactStatus: enabled(process.env.AUTOREACTSTATUS, false),
  autoReactStatusEmoji: statusEmojiPool[0],
  autoReactStatusEmojiPool: statusEmojiPool,
  autoReactStatusRandomEmoji: enabled(process.env.AUTOREACTSTATUS_RANDOM, statusEmojiPool.length > 1),
  timezone: process.env.TIMEZONE || 'Asia/Karachi',
  // Meer's WhatsApp channel (channel JID lives in lib/system.js NEWSLETTER_JIDS).
  CHANNEL_LINK: 'https://whatsapp.com/channel/0029VbAkAEhCRs1g8MmyEJ2K',
});
