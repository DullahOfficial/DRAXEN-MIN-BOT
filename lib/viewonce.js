// lib/viewonce.js
// View-once helpers — REHMAN'S implementation (REDXMINI-BOT v8.0,
// "ADVANCED VIEW-ONCE RETRIEVER" by Abdul Rehman Rajpoot), adapted to
// Falcon's framework (proxabdullah cmd + per-number MongoDB config).
// This file is the SINGLE SOURCE OF TRUTH for view-once: the auto-forward
// hook in main.js and the manual .vv / .vv2 commands (plugins/antionce.js)
// use the exact same extraction + download logic, otherwise one of them
// drifts and starts failing on message shapes the other handles fine.
//
// Why the download logic is shaped this way (Rehman's v8.0 notes):
//  • viewOnceMessageV2Extension detection + download
//  • updateMediaMessage reupload before downloadMediaMessage
//    (WA 2024/2025: view-once CDN URLs expire in ~seconds)
//  • downloadContentFromMessage with the correct mediaType key
//  • 3-strategy download cascade: reupload → content → legacy
//  • Baileys' downloadMediaMessage inspects message[getContentType(message)]
//    for mediaKey/url — if the outer key is 'viewOnceMessage' those fields
//    are one level deeper and it returns an EMPTY buffer. So we ALWAYS peel
//    to the FLAT media node (unwrapForDownload) before downloading.

'use strict';

const {
    downloadMediaMessage,
    downloadContentFromMessage,
    normalizeMessageContent,
    jidNormalizedUser
} = require('@whiskeysockets/baileys');

// normalizeMessageContent may not exist in older Baileys versions; fall back gracefully
const _normalise = (typeof normalizeMessageContent === 'function')
    ? normalizeMessageContent
    : (msg) => msg;

const _normaliseJid = (typeof jidNormalizedUser === 'function')
    ? jidNormalizedUser
    : (jid) => String(jid || '').replace(/:\d+(?=@)/, '');

/* ── Config (Rehman) ───────────────────────────────────────────────────────── */
const VV_CONFIG = {
    errorMsg: '❌ *Failed to retrieve the view-once media. Please try again later.*',
    missingMediaKeyMsg: '📵 *WhatsApp did not provide the actual media payload to this device.*\n\n_The quoted message contains only image metadata, without its encryption key. This is not an FFmpeg error. Open the original message on the primary phone / a supported companion, let it finish loading, then quote it again._',
};

// Pulls the real media node out of whatever wrapper WhatsApp used.
// Handles: viewOnceMessage, viewOnceMessageV2, viewOnceMessageV2Extension,
// a plain media message carrying viewOnce:true, and any of those nested
// inside an ephemeralMessage (disappearing-message chats).
function extractViewOnce(quotedMsg) {
    if (!quotedMsg) return null;

    const msg = quotedMsg.message || quotedMsg;
    if (!msg || typeof msg !== 'object') return null;

    const wrappers = ['viewOnceMessage', 'viewOnceMessageV2', 'viewOnceMessageV2Extension'];

    // 1. Explicit view-once wrappers
    for (const wrapper of wrappers) {
        if (msg[wrapper]) {
            const inner = msg[wrapper].message || msg[wrapper];
            for (const key of Object.keys(inner)) {
                if (key.endsWith('Message') && inner[key] && typeof inner[key] === 'object') {
                    return { media: inner[key], type: key.replace('Message', ''), mtype: key };
                }
            }
        }
    }

    // 2. Media message with the viewOnce flag set directly on it
    for (const key of Object.keys(msg)) {
        if (key.endsWith('Message') && msg[key] && typeof msg[key] === 'object' && msg[key].viewOnce === true) {
            return { media: msg[key], type: key.replace('Message', ''), mtype: key };
        }
    }

    // 3. Anything of the above nested inside an ephemeralMessage
    if (msg.ephemeralMessage) {
        const inner = msg.ephemeralMessage.message || msg.ephemeralMessage;

        for (const wrapper of wrappers) {
            if (inner[wrapper]) {
                const deep = inner[wrapper].message || inner[wrapper];
                for (const key of Object.keys(deep)) {
                    if (key.endsWith('Message') && deep[key] && typeof deep[key] === 'object') {
                        return { media: deep[key], type: key.replace('Message', ''), mtype: key };
                    }
                }
            }
        }

        for (const key of Object.keys(inner)) {
            if (key.endsWith('Message') && inner[key] && typeof inner[key] === 'object' && inner[key].viewOnce === true) {
                return { media: inner[key], type: key.replace('Message', ''), mtype: key };
            }
        }
    }

    return null;
}

// Downloads straight off the extracted media node. The node is already the
// flat media message (extractViewOnce peeled the wrappers); only its
// mediaKey needs normalising to a Buffer before downloadContentFromMessage.
async function downloadViewOnce(media, type) {
    const fixed = ensureMediaKeyBuffer(media);
    const stream = await downloadContentFromMessage(fixed, type);
    let buffer = Buffer.from([]);
    for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
    return buffer;
}

// Builds the right sendMessage payload for the media type.
function buildMediaPayload(type, buffer, caption, media = {}) {
    if (type === 'image') {
        return { image: buffer, caption };
    }
    if (type === 'video') {
        return { video: buffer, caption, mimetype: media.mimetype || 'video/mp4' };
    }
    if (type === 'audio') {
        return { audio: buffer, mimetype: media.mimetype || 'audio/mp4', ptt: media.ptt || false };
    }
    return null;
}

// Rebuilds a usable quoted-message object from contextInfo when m.quoted
// isn't populated (common when the quote came through extendedTextMessage).
function quotedFromContext(mek, from, sender) {
    const ctx = mek.message?.extendedTextMessage?.contextInfo;
    if (!ctx || !ctx.quotedMessage) return null;
    return {
        key: {
            remoteJid: from,
            fromMe: false,
            id: ctx.stanzaId,
            participant: ctx.participant || sender
        },
        message: ctx.quotedMessage
    };
}

// ─── REHMAN v8.0 — wrapper peeling, store lookup, detection ─────────────────

/** Peel non-semantic wrappers before inspection.
 *  Handles disappearing chats, forwarded, and the new Nov 2026 LID-scoped wrappers. */
function unwrapWrappers(message) {
    let m = message;
    for (let i = 0; i < 8 && m; i++) {
        if (m.ephemeralMessage?.message)                  { m = m.ephemeralMessage.message; continue; }
        if (m.documentWithCaptionMessage?.message)        { m = m.documentWithCaptionMessage.message; continue; }
        if (m.viewOnceMessageV2Extension?.message)        { m = m.viewOnceMessageV2Extension.message; continue; }
        // Nov 2026: messageContextInfo wrapper (LID routing metadata)
        if (m.messageContextInfo && Object.keys(m).length > 1) {
            const { messageContextInfo: _, ...rest } = m;
            if (Object.keys(rest).length) { m = rest; continue; }
        }
        break;
    }
    return m || {};
}

/**
 * contextInfo carrying the quoted message can live on ANY node.
 * We normalise first (Baileys rc14 normalizeMessageContent handles V2Extension etc.)
 * then fall through every possible message type.
 */
function getContextInfo(message) {
    const normalised = _normalise(message) || message;
    const m = unwrapWrappers(normalised);
    return m.extendedTextMessage?.contextInfo
        || m.imageMessage?.contextInfo
        || m.videoMessage?.contextInfo
        || m.audioMessage?.contextInfo
        || m.documentMessage?.contextInfo
        || m.stickerMessage?.contextInfo
        || m.reactionMessage?.contextInfo
        || m.pollCreationMessage?.contextInfo
        || null;
}

function normalizeCacheJid(jid) {
    if (!jid) return '';
    try {
        return _normaliseJid(jid);
    } catch (_) {
        return String(jid).replace(/:\d+(?=@)/, '');
    }
}

/**
 * A quotedMessage can be a reduced metadata copy. The socket keeps the recent
 * original WAMessage for Baileys retry handling; prefer that full message when
 * the quoted copy has lost its mediaKey/URL fields.
 */
function getCachedQuotedMessage(sock, contextInfo, fallbackChatId) {
    const id = String(contextInfo?.stanzaId || '');
    const messageStore = sock?._msgStore;
    if (!id || !(messageStore instanceof Map)) return null;

    const expectedJids = [...new Set([
        normalizeCacheJid(contextInfo?.remoteJid || ''),
        normalizeCacheJid(fallbackChatId || ''),
    ].filter(Boolean))];

    for (const jid of expectedJids) {
        const chatStore = messageStore.get(jid);
        const found = chatStore instanceof Map ? chatStore.get(id) : null;
        if (found?.message) return found;
    }

    // Fallback for stores whose keys were normalised differently by the fork.
    for (const [storeJid, chatStore] of messageStore) {
        if (!(chatStore instanceof Map)) continue;
        const found = chatStore.get(id);
        if (!found?.message) continue;
        const actualJid = normalizeCacheJid(found.key?.remoteJid || storeJid);
        if (!expectedJids.length || expectedJids.includes(actualJid)) return found;
    }
    return null;
}

function getQuotedMessageContent(sock, contextInfo, fallbackChatId) {
    const cached = getCachedQuotedMessage(sock, contextInfo, fallbackChatId);
    if (cached?.message && detectViewOnce(cached.message)) return cached.message;
    return contextInfo?.quotedMessage || cached?.message || null;
}

function mediaKeyByteLength(mediaKey) {
    if (!mediaKey) return 0;
    if (Buffer.isBuffer(mediaKey) || mediaKey instanceof Uint8Array) return mediaKey.length;
    if (typeof mediaKey === 'string') {
        try { return Buffer.from(mediaKey, 'base64').length; } catch { return 0; }
    }
    if (Array.isArray(mediaKey)) return mediaKey.length;
    if (typeof mediaKey === 'object') {
        if (Array.isArray(mediaKey.data)) return mediaKey.data.length;
        const numericKeys = Object.keys(mediaKey).filter(key => /^\d+$/.test(key));
        return numericKeys.length;
    }
    return 0;
}

function hasUsableMediaKey(mediaNode) {
    // Baileys media HKDF requires the original non-empty encryption key.
    // Never call updateMediaMessage on a metadata-only stub: some fork builds
    // dereference mediaKey.length and throw a misleading null.length error.
    return mediaKeyByteLength(mediaNode?.mediaKey) >= 16;
}

function getDownloadFailureText(mediaNode) {
    return hasUsableMediaKey(mediaNode) ? VV_CONFIG.errorMsg : VV_CONFIG.missingMediaKeyMsg;
}

function detectViewOnce(quotedMsg) {
    if (!quotedMsg) return null;
    // normalizeMessageContent (Baileys rc14) peels viewOnceMessageV2Extension and
    // other wrapper types into the canonical flat form before we inspect.
    const normalised = _normalise(quotedMsg) || quotedMsg;
    const q = unwrapWrappers(normalised);

    // Build the inner message object — wrap it so downloadMediaMessage can find it
    function extractMedia(inner, wrapperKey) {
        if (!inner) return null;
        if (inner.imageMessage) {
            const wrapped = { [wrapperKey]: { message: inner } };
            return { mtype: 'image', msgObj: inner.imageMessage, inner: wrapped };
        }
        if (inner.videoMessage) {
            const wrapped = { [wrapperKey]: { message: inner } };
            return { mtype: 'video', msgObj: inner.videoMessage, inner: wrapped };
        }
        if (inner.audioMessage) {
            const wrapped = { [wrapperKey]: { message: inner } };
            // Distinguish voice note from audio for correct mimetype
            const mtype = inner.audioMessage.ptt ? 'ptt' : 'audio';
            return { mtype, msgObj: inner.audioMessage, inner: wrapped };
        }
        return null;
    }

    // Check all three view-once wrapper types (WA keeps adding new ones)
    const r1 = extractMedia(q.viewOnceMessage?.message,          'viewOnceMessage');
    if (r1) return r1;
    const r2 = extractMedia(q.viewOnceMessageV2?.message,        'viewOnceMessageV2');
    if (r2) return r2;
    const r3 = extractMedia(q.viewOnceMessageV2Extension?.message,'viewOnceMessageV2Extension');
    if (r3) return r3;

    // Fallback: flat viewOnce flag (older messages)
    if (q.imageMessage?.viewOnce)
        return { mtype: 'image', msgObj: q.imageMessage, inner: q };
    if (q.videoMessage?.viewOnce)
        return { mtype: 'video', msgObj: q.videoMessage, inner: q };
    if (q.audioMessage?.viewOnce) {
        const mtype = q.audioMessage.ptt ? 'ptt' : 'audio';
        return { mtype, msgObj: q.audioMessage, inner: q };
    }

    return null;
}

/* ── Nov 2026: view_once_unavailable stub detection ───────────────────────── */
/**
 * RedxBaileys (Nov 2026 fix) emits a CIPHERTEXT stub with
 * messageStubParameters containing 'view_once_unavailable' when WA sends
 * a view-once to a non-Android companion.
 * Detect this so we can give a clear error instead of a confusing ❌.
 */
function isViewOnceUnavailableStub(msg) {
    if (!msg) return false;
    // Shape 1: RedxBaileys Nov 2026 — messageStubParameters contains 'view_once_unavailable'
    const params = msg.messageStubParameters || [];
    if (params.includes('view_once_unavailable')) return true;
    // Shape 2: Baileys #2019 — key.isViewOnce = true AND no message payload
    // This is the stub WA sends to non-Android companions (Chrome/Ubuntu browser string).
    // updateMediaMessage (Strategy 0 in robustDownload) forces WA to resend real media.
    if (msg.key?.isViewOnce === true && (!msg.message || !Object.keys(msg.message).length)) return true;
    return false;
}

// ─── REHMAN v8.0 — download core ────────────────────────────────────────────

const NOOP_LOGGER = { info() {}, debug() {}, warn() {}, error() {}, child() { return NOOP_LOGGER; } };

// Ensure a media node's mediaKey is a Buffer (Baileys HKDF needs bytes, not
// a base64 string or a plain object). Returns the node unchanged when the
// key is already a Buffer.
function ensureMediaKeyBuffer(node) {
    if (!node || typeof node !== 'object') return node;
    const k = node.mediaKey;
    if (!k) return node;
    if (Buffer.isBuffer(k)) return node;
    try {
        if (typeof k === 'string') return { ...node, mediaKey: Buffer.from(k, 'base64') };
        if (Array.isArray(k)) return { ...node, mediaKey: Buffer.from(k) };
        if (k instanceof Uint8Array) return { ...node, mediaKey: Buffer.from(k) };
        if (Array.isArray(k.data)) return { ...node, mediaKey: Buffer.from(k.data) };
        const numericKeys = Object.keys(k).filter(key => /^\d+$/.test(key));
        if (numericKeys.length) {
            const bytes = numericKeys.sort((a, b) => a - b).map(key => k[key]);
            return { ...node, mediaKey: Buffer.from(bytes) };
        }
    } catch (_) {}
    return node;
}

function normaliseInnerMediaKeys(inner) {
    // Recursively fix mediaKey on any imageMessage/videoMessage/audioMessage inside `inner`
    if (!inner || typeof inner !== 'object') return inner;
    const clone = { ...inner };
    for (const key of ['imageMessage', 'videoMessage', 'audioMessage']) {
        if (clone[key]) clone[key] = ensureMediaKeyBuffer(clone[key]);
    }
    // Also recurse into wrapper nodes
    for (const wk of ['viewOnceMessage', 'viewOnceMessageV2', 'viewOnceMessageV2Extension', 'ephemeralMessage', 'documentWithCaptionMessage']) {
        if (clone[wk]?.message) {
            clone[wk] = { ...clone[wk], message: normaliseInnerMediaKeys(clone[wk].message) };
        }
    }
    return clone;
}

/**
 * Peel view-once / ephemeral wrappers so downloadMediaMessage receives
 * the flat { imageMessage|videoMessage|audioMessage } node.
 *
 * Baileys' downloadMediaMessage inspects message[getContentType(message)]
 * for the mediaKey / url fields — if the outer key is 'viewOnceMessage'
 * those fields are one level deeper and it returns an empty buffer.
 */
function unwrapForDownload(inner) {
    let m = inner;
    for (let i = 0; i < 6 && m; i++) {
        if (m.viewOnceMessageV2Extension?.message) { m = m.viewOnceMessageV2Extension.message; continue; }
        if (m.viewOnceMessageV2?.message)          { m = m.viewOnceMessageV2.message; continue; }
        if (m.viewOnceMessage?.message)             { m = m.viewOnceMessage.message; continue; }
        if (m.ephemeralMessage?.message)            { m = m.ephemeralMessage.message; continue; }
        if (m.documentWithCaptionMessage?.message)  { m = m.documentWithCaptionMessage.message; continue; }
        break;
    }
    return m || inner;
}

/**
 * 3-strategy download cascade (Rehman v8.0):
 *   Strategy 0 — reupload: updateMediaMessage refreshes the CDN URL
 *                (WA 2024/2025: view-once URLs expire in ~seconds),
 *                then downloadMediaMessage on the FLAT node.
 *   Strategy 1 — content: downloadContentFromMessage on the flat media
 *                node with the correct mediaType key.
 *   Strategy 2 — legacy: quoted.download() if present, else the
 *                jpegThumbnail as a last resort.
 * Returns { ok: true, buffer } or { ok: false, thumbnail, type } or null.
 */
async function robustDownload(conn, quotedKey, innerMessage) {
    if (!innerMessage) return null;

    // Must use the QUOTED message's key — not the .vv command key.
    // updateMediaMessage fetches a fresh CDN URL for the media identified by key.id;
    // passing the wrong key downloads the wrong (or no) media.
    const flatInner = unwrapForDownload(innerMessage);
    const fixedInner = normaliseInnerMediaKeys(flatInner);
    const fakeMsg = { key: quotedKey, message: fixedInner };

    // Strategy 0 — reupload + downloadMediaMessage (flat node).
    let messageForDownload = fakeMsg;
    if (typeof conn.updateMediaMessage === 'function') {
        try {
            const refreshed = await conn.updateMediaMessage(fakeMsg);
            if (refreshed?.message) messageForDownload = refreshed;
        } catch (_) {}
    }
    for (const host of ['mmg.whatsapp.net', 'media.whatsapp.net', undefined]) {
        try {
            const opts = {
                logger: conn.logger ?? NOOP_LOGGER,
                reuploadRequest: async (m) => {
                    if (typeof conn.updateMediaMessage === 'function') {
                        return conn.updateMediaMessage(m).catch(() => m);
                    }
                    return m;
                }
            };
            if (host) opts.host = host;
            const buf = await downloadMediaMessage(messageForDownload, 'buffer', {}, opts);
            if (buf?.length > 0) return { ok: true, buffer: buf };
        } catch (_) {}
    }

    // Strategy 1 — content stream off the flat media node.
    const ex = unwrapViewOnce(innerMessage);
    if (ex?.content) {
        try {
            const mediaType = ex.type.replace('Message', '');
            const fixed = ensureMediaKeyBuffer(ex.content);
            const stream = await downloadContentFromMessage(fixed, mediaType);
            const chunks = [];
            for await (const chunk of stream) chunks.push(chunk);
            const buf = Buffer.concat(chunks);
            if (buf.length > 0) return { ok: true, buffer: buf };
        } catch (_) {}
    }

    // Strategy 2 — legacy: thumbnail as a last resort.
    if (ex?.content?.jpegThumbnail?.length) {
        const thumb = Buffer.isBuffer(ex.content.jpegThumbnail)
            ? ex.content.jpegThumbnail
            : Buffer.from(ex.content.jpegThumbnail);
        if (thumb.length > 0) return { ok: false, thumbnail: thumb, type: ex.type };
    }

    return null;
}

// ─── GHOSTXD .vv/.vv2 SYSTEM (ported 2026-11-17, now on Rehman's core) ─────
// Why this exists: new WhatsApp strips mediaKey + URL from QUOTED view-once
// messages, so the old extract → download flow fails on them even though the
// media is still fetchable. Three mechanisms fix it:
//   (1) MESSAGE STORE — every incoming message is kept (cap 200/chat) so .vv
//       can look up the ORIGINAL full message by stanzaId; the original still
//       has mediaKey + URL even when the quote is stripped.
//   (2) ARRIVAL CACHE — when a full view-once arrives, its media is downloaded
//       immediately (while the key/URL is still present) into global._vvCache.
//   (3) MULTI-METHOD DOWNLOAD — robustDownload (above), every step bounded
//       by a 20s timeout so a dead download can't hang.
// Falcon's existing .vv/.vv2 commands (plugins/antionce.js) and the auto
// forward hook in main.js are UNTOUCHED — they now call these helpers first.

// Unwraps a view-once through ANY combination/depth of wrappers.
function unwrapViewOnce(message) {
    if (!message) return null;
    let cur = message;
    let depth = 0;
    while (depth++ < 10) {
        const next =
            cur.ephemeralMessage?.message ??
            cur.viewOnceMessage?.message ??
            cur.viewOnceMessageV2?.message ??
            cur.viewOnceMessageV2Extension?.message ??
            cur.viewOnceMessageV2Lid?.message;
        if (!next) break;
        cur = next;
    }
    const type = ['imageMessage', 'videoMessage', 'audioMessage'].find(t => cur[t]);
    if (!type) return null;
    const content = cur[type];
    const wasWrapped = cur !== message;
    if (!wasWrapped && content?.viewOnce !== true) return null;
    return { type, content };
}

// ─── _vvCache (cap 300 entries AND 80MB total bytes) ───────────────────────
// The old cap counted ENTRIES only — one view-once video can be 10-50MB, so
// 300 entries could hold gigabytes of raw buffers in RAM (native memory the
// JS heap cap does not limit). Now the cache is bounded by BYTES too: the
// oldest entries are evicted first, and a single item over 25MB is never
// cached (a .vv on it can still re-download via the store path).
// Tighter caps for Heroku 512MB dynos: fewer entries + lower byte ceiling.
// A view-once image is ~200KB–2MB; video up to 16MB. 100 entries / 30MB
// covers normal usage while keeping RAM well under control.
const VVCACHE_MAX_ENTRIES = 100;
const VVCACHE_MAX_BYTES = 30 * 1024 * 1024;   // 30 MB total
const VVCACHE_MAX_SINGLE = 15 * 1024 * 1024;  // 15 MB per item
function cacheEntryBytes(data) {
    return (data?.buffer?.length || 0) + (data?.thumbnail?.length || 0);
}
function cacheTotalBytes(c) {
    let total = 0;
    for (const v of c.values()) total += cacheEntryBytes(v);
    return total;
}
function getCache() {
    if (!global._vvCache) global._vvCache = new Map();
    return global._vvCache;
}
function getCached(id) { return getCache().get(id) ?? null; }
function setCached(id, data) {
    const c = getCache();
    if (cacheEntryBytes(data) > VVCACHE_MAX_SINGLE) return;
    c.set(id, data);
    while (c.size > VVCACHE_MAX_ENTRIES || cacheTotalBytes(c) > VVCACHE_MAX_BYTES) {
        const firstKey = c.keys().next().value;
        if (firstKey === undefined) break;
        c.delete(firstKey);
        if (c.size === 0) break;
    }
}

// ─── _msgStore (cap 200/chat) ───────────────────────────────────────────────
function getMsgStore() {
    if (!global._msgStore) global._msgStore = new Map();
    return global._msgStore;
}
const MSGSTORE_PER_CHAT_CAP = 200;
// Total cap across ALL chats: the per-chat cap alone is unbounded when the
// bot sits in hundreds of chats (200 x chats). Evict oldest-first globally.
const MSGSTORE_TOTAL_CAP = 2000; // was 5000 — 2000 is plenty for anti-delete
// Byte cap (2026-11-20, falconxd-20 R15): stored messages carry
// jpegThumbnail Buffers, which live in native memory (arrayBuffers) OUTSIDE
// the JS heap cap. 5000 media messages x thumbnails alone was ~150MB and
// the [MEM] log proved arrayBuffers (156MB) — not the JS heap (133MB) —
// was the runaway allocator. Bound the store by BYTES too. .vv re-downloads
// via mediaKey, so evicting old entries does not break recent recovery.
const MSGSTORE_MAX_BYTES = 15 * 1024 * 1024; // was 30MB → 15MB
let _msgStoreBytes = 0;
function sumBufferBytes(obj, depth = 0) {
    if (!obj || typeof obj !== 'object' || depth > 6) return 0;
    if (Buffer.isBuffer(obj) || obj instanceof Uint8Array) return obj.length;
    let total = 0;
    for (const v of Object.values(obj)) total += sumBufferBytes(v, depth + 1);
    return total;
}
function msgApproxBytes(msg) {
    return 2048 + sumBufferBytes(msg);
}
// Store sizes for the [MEM] diagnostic (main.js): how much of the native
// Buffer memory the two caches hold.
function getStoreStats() {
    const c = getCache();
    let msgTotal = 0;
    for (const ch of getMsgStore().values()) msgTotal += ch.size;
    return {
        vvEntries: c.size,
        vvBytes: cacheTotalBytes(c),
        msgTotal,
        msgBytes: Math.max(0, _msgStoreBytes),
    };
}
// Empties both RAM stores at once (called by the memory guard in
// main.js, lib/memguard.js — ported from ghostxd-m). The downloaded
// view-once Buffers and the stored messages are the two big native-memory
// holders in this process; dropping them frees that memory immediately.
// .vv falls back to the re-download path for anything evicted, so recovery
// keeps working for fresh media.
function clearStores() {
    const c = getCache();
    const vv = c.size;
    c.clear();
    const store = getMsgStore();
    let msg = 0;
    for (const ch of store.values()) msg += ch.size;
    store.clear();
    _msgStoreBytes = 0;
    return { vv, msg };
}
function storeIncomingMessage(msg) {
    try {
        if (!msg?.key?.id || !msg.message) return;
        const jid = msg.key.remoteJid || '';
        if (!jid) return;
        const store = getMsgStore();
        let chat = store.get(jid);
        if (!chat) { chat = new Map(); store.set(jid, chat); }
        const old = chat.get(msg.key.id);
        if (old) _msgStoreBytes -= msgApproxBytes(old);
        chat.set(msg.key.id, msg);
        _msgStoreBytes += msgApproxBytes(msg);
        if (chat.size > MSGSTORE_PER_CHAT_CAP) {
            const firstKey = chat.keys().next().value;
            const first = chat.get(firstKey);
            if (first) _msgStoreBytes -= msgApproxBytes(first);
            chat.delete(firstKey);
        }
        let total = 0;
        for (const ch of store.values()) total += ch.size;
        if (total > MSGSTORE_TOTAL_CAP || _msgStoreBytes > MSGSTORE_MAX_BYTES) {
            for (const [storeJid, ch] of store) {
                while (ch.size > 0 && (total > MSGSTORE_TOTAL_CAP || _msgStoreBytes > MSGSTORE_MAX_BYTES)) {
                    const firstKey = ch.keys().next().value;
                    const first = ch.get(firstKey);
                    if (first) _msgStoreBytes -= msgApproxBytes(first);
                    ch.delete(firstKey);
                    total--;
                }
                if (ch.size === 0) store.delete(storeJid);
                if (total <= MSGSTORE_TOTAL_CAP && _msgStoreBytes <= MSGSTORE_MAX_BYTES) break;
            }
        }
        if (_msgStoreBytes < 0) _msgStoreBytes = 0;
    } catch (_) {}
}

// Looks the ORIGINAL message up in the store by its stanzaId.
// JID-normalised (Rehman): store keys can carry device suffixes
// (":42@s.whatsapp.net") that the quote's chat JID doesn't.
function getCachedOriginal(conn, quotedId, chatJid) {
    if (!quotedId) return null;
    const store = conn?._msgStore || global._msgStore;
    if (!(store instanceof Map)) return null;
    const jids = [...new Set([normalizeCacheJid(chatJid), ''].filter(Boolean))];
    for (const jid of jids) {
        const chat = store.get(jid);
        const found = chat instanceof Map ? chat.get(quotedId) : null;
        if (found?.message) return found;
    }
    for (const [storeJid, chat] of store) {
        if (!(chat instanceof Map)) continue;
        const found = chat.get(quotedId);
        if (!found?.message) continue;
        const actualJid = normalizeCacheJid(found.key?.remoteJid || storeJid);
        if (!jids.length || jids.includes(actualJid)) return found;
    }
    return null;
}

// Fails fast instead of hanging forever on a dead download.
async function withTimeout(promise, ms, label) {
    let timer;
    try {
        return await Promise.race([
            promise,
            new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(label + ' timed out after ' + (ms / 1000) + 's')), ms); })
        ]);
    } finally {
        clearTimeout(timer);
    }
}

// Downloads with every available method, first success wins.
// Now a thin wrapper over Rehman's robustDownload (flat node + reupload
// + content stream + thumbnail), so .vv/.vv2 and the arrival cache share
// one download path.
async function tryDownload(conn, msgObj) {
    if (!msgObj?.message) return null;

    // Legacy first: the quoted message's own download() when present.
    if (msgObj.download && typeof msgObj.download === 'function') {
        try {
            const buf = await msgObj.download();
            if (buf?.length > 0) return { ok: true, buffer: buf };
        } catch (_) {}
    }

    return robustDownload(conn, msgObj.key, msgObj.message);
}

// Auto-cache: call from messages.upsert for every incoming message. When a
// full view-once arrives, download it NOW (while the key/URL is present).
async function cacheViewOnceIfPresent(conn, msg) {
    try {
        const id = msg.key?.id;
        if (!id) return;
        if (getCached(id)) return;

        const extracted = unwrapViewOnce(msg.message ?? {});
        if (!extracted) return;

        // VVCACHE_PRECHECK: setCached() already refuses items over
        // VVCACHE_MAX_SINGLE, but only AFTER the whole file was downloaded into
        // RAM. WhatsApp declares the size up front, so skip oversize media before
        // downloading. Serving is unchanged (.vv has its own download cascade).
        // An unknown/absent size is never skipped.
        try {
            const lim = require('./limits');
            if (lim.flag('VVCACHE_PRECHECK')) {
                const raw = extracted.content && extracted.content.fileLength;
                const declared = raw === undefined || raw === null ? NaN : Number(typeof raw === 'object' && raw.toString ? raw.toString() : raw);
                if (Number.isFinite(declared) && declared > VVCACHE_MAX_SINGLE) return;
            }
        } catch (_) { /* precheck is an optimisation only — on any doubt, download as before */ }

        const result = await tryDownload(conn, { key: msg.key, message: msg.message });
        if (!result) return;

        if (result.ok && result.buffer?.length) {
            setCached(id, {
                buffer: result.buffer,
                type: extracted.type,
                mimetype: extracted.content?.mimetype,
                ptt: extracted.content?.ptt === true,
            });
        } else if (result.thumbnail?.length) {
            setCached(id, { thumbnail: result.thumbnail, type: extracted.type });
        }
    } catch (_) {}
}

module.exports = {
    extractViewOnce, downloadViewOnce, buildMediaPayload, quotedFromContext,
    unwrapViewOnce, getCached, setCached, getMsgStore, storeIncomingMessage,
    getCachedOriginal, hasUsableMediaKey, withTimeout, tryDownload,
    cacheViewOnceIfPresent, getStoreStats, clearStores,
    // Rehman v8.0 core (added 2026-11-17 — Meer: "Raat ko Rahman wala lagaya tha")
    unwrapWrappers, getContextInfo, normalizeCacheJid,
    getCachedQuotedMessage, getQuotedMessageContent,
    mediaKeyByteLength, getDownloadFailureText, detectViewOnce,
    isViewOnceUnavailableStub, ensureMediaKeyBuffer,
    normaliseInnerMediaKeys, unwrapForDownload, robustDownload,
    VV_CONFIG
};
