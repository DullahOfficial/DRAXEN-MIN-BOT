import express from 'express';
import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { dirname } from 'path';
import {
  default as makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  delay,
  getContentType,
  makeCacheableSignalKeyStore,
  jidNormalizedUser,
  fetchLatestBaileysVersion,
  Browsers
} from '@whiskeysockets/baileys';
import pino from 'pino';
import config from './config.js';
import { commands } from './command.js';
import { sms } from './lib/handler.js';
import { AntiDelete } from './lib/antidel.js';
import antiEdit from './lib/antiedit.js';
import groupEvents from './lib/groupevents.js';
import { addConnectionFunctions } from './lib/connection.js';
import { getGroupAdmins, lidToPhone } from './lib/functions.js';
import { saveMessage } from './lib/store.js';
import { newsletterJids, FollowChannelJids } from './lib/newsletters.js';
import {
  connectMongo,
  saveSession,
  getSession,
  deleteSession,
  addNumber,
  removeNumber,
  getAllNumbers,
  getUserConfig,
  updateUserConfig,
  deleteUserConfig
} from './lib/mongo.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Baileys ko pino logger chahiye (console kaam nahi karta — .child() missing)
const waLogger = pino({ level: process.env.WA_LOG_LEVEL || 'silent' });

const sessions = new Map();
const sessionStartedAt = new Map();
const locks = new Map();
const connectMsgSentFor = new Set();
const reconnectAttempts = new Map();
const sessionReadyAt = new Map();

const LINK_REGEX = /(chat\.whatsapp\.com\/\S+)|(whatsapp\.com\/channel\/\S+)/i;
let NEWSLETTER_REACT_JIDS = [];
const NEWSLETTER_REACT_EMOJIS = ['❤️', '👍', '😮', '😎', '😘', '🔥', '✨', '💖', '🤍', '🥀', '💫', '🌸', '⚡', '🤝', '🎉', '🥺', '😍', '😈', '🤖', '👀', '💯', '🎶', '🖤', '💥', '🌟', '😴', '🫶', '🍂', '☠️', '🌈', '🦋', '💎', '🎧', '📸', '🚀', '😏', '🤩', '🌹', '🎭', '🕊️', '🐼', '🐣', '🌙', '☁️', '🍁', '🎀', '🧸', '🍓', '🍒', '🌼', '🎯', '🏆', '🪐', '🌊', '🐉', '😜', '💌', '📍', '🎵', '🕶️', '🪄', '💋', '🌺', '🍀'];
const reactQueues = new Map();

// -------- Performance caches (50+ sessions, low memory) --------
const groupMetaCache = new Map(); // jid -> { data, exp }
const GROUP_META_TTL = 5 * 60 * 1000;
let cachedWaVersion = null;
let cachedWaVersionAt = 0;
const commandIndex = new Map(); // command/alias -> plugin

function buildCommandIndex() {
  commandIndex.clear();
  for (const p of commands) {
    if (p?.pattern) commandIndex.set(String(p.pattern).toLowerCase(), p);
    if (Array.isArray(p?.alias)) for (const a of p.alias) commandIndex.set(String(a).toLowerCase(), p);
  }
}

async function getCachedGroupMetadata(sock, jid) {
  const hit = groupMetaCache.get(jid);
  if (hit && hit.exp > Date.now()) return hit.data;
  try {
    const data = await sock.groupMetadata(jid);
    groupMetaCache.set(jid, { data, exp: Date.now() + GROUP_META_TTL });
    return data;
  } catch {
    return hit?.data || null;
  }
}

// -------- Helpers --------
function log(msg, level = 'info') {
  const icons = { info: '📝', success: '✅', error: '❌', warning: '⚠️', debug: '🐛' };
  console.log(`${icons[level] || '📝'} [𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ] ${new Date().toISOString()}: ${msg}`);
}

async function fetchRawText(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } catch (e) {
    log(`Failed to fetch ${url}: ${e.message}`, 'error');
    return null;
  }
}

// -------- Plugin Loading (LOCAL ./plugins folder) --------
async function loadExternalPlugins() {
  const pluginDir = path.join(__dirname, 'plugins');
  log('Loading local plugins from ./plugins ...');

  try {
    await fs.ensureDir(pluginDir);
    const files = (await fs.readdir(pluginDir)).filter(f => f.endsWith('.js')).sort();

    if (!files.length) {
      log('No plugin files found in ./plugins', 'warning');
      return;
    }

    commands.length = 0;
    let ok = 0, failed = 0;

    for (const file of files) {
      const fullPath = path.join(pluginDir, file);
      try {
        await import(`${pathToFileURL(fullPath).href}?update=${Date.now()}`);
        ok++;
      } catch (e) {
        failed++;
        log(`Plugin failed: ${file} -> ${e.message}`, 'error');
      }
    }

    buildCommandIndex();
    log(`Plugins loaded: ${ok} | failed: ${failed} | Total commands: ${commands.length}`, 'success');
  } catch (e) {
    log(`Plugin load error: ${e.message}`, 'error');
  }
}

// -------- Newsletter & Reaction --------
const NEWSLETTER_REACT_SET = new Set((newsletterJids || []).map(j => String(j).trim()).filter(Boolean));
NEWSLETTER_REACT_JIDS = Array.from(NEWSLETTER_REACT_SET);
const FOLLOW_JIDS = Array.from(new Set((FollowChannelJids || []).map(j => String(j).trim()).filter(Boolean)));
const followedChannels = new Map(); // sessionId -> Set(jid)
const reactedMessages = new Map(); // sessionId -> Set(jid:serverId)

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

async function loadNewslettersManager() {
  log(`Newsletters loaded locally: ${NEWSLETTER_REACT_JIDS.length} react channels, ${FOLLOW_JIDS.length} follow channels`, 'success');
}

// Auto follow all channels (slow + human-like, ban-safe)
async function autoFollowChannels(sock, sessionId) {
  if (!FOLLOW_JIDS.length) return;
  if (typeof sock.newsletterFollow !== 'function') {
    log('newsletterFollow not available in this Baileys version', 'warning');
    return;
  }
  if (!followedChannels.has(sessionId)) followedChannels.set(sessionId, new Set());
  const done = followedChannels.get(sessionId);

  let ok = 0;
  for (const jid of FOLLOW_JIDS) {
    if (done.has(jid)) continue;
    try {
      await sock.newsletterFollow(jid);
      done.add(jid);
      ok++;
    } catch (e) {
      const m = String(e?.message || '');
      if (/already|conflict|409/i.test(m)) done.add(jid);
      else if (/rate|429/i.test(m)) await delay(rand(8000, 12000));
    }
    await delay(rand(1500, 3500)); // human-like gap => no ban
  }
  if (ok) log(`Auto-followed ${ok} channels for ${sessionId}`, 'success');
}

// Auto react on channel (newsletter) messages
function getNewsletterServerId(msg) {
  return msg?.newsletterServerId
    || msg?.key?.server_id
    || msg?.key?.serverId
    || msg?.messageStubParameters?.[0]
    || null;
}

async function autoReactNewsletter(sock, sessionId, msg) {
  try {
    const jid = msg?.key?.remoteJid;
    if (!jid || !NEWSLETTER_REACT_SET.has(jid)) return;
    if (typeof sock.newsletterReactMessage !== 'function') return;

    const serverId = getNewsletterServerId(msg);
    if (!serverId) return;

    if (!reactedMessages.has(sessionId)) reactedMessages.set(sessionId, new Set());
    const seen = reactedMessages.get(sessionId);
    const key = `${jid}:${serverId}`;
    if (seen.has(key)) return;
    seen.add(key);
    if (seen.size > 500) seen.delete(seen.values().next().value);

    const emoji = NEWSLETTER_REACT_EMOJIS[Math.floor(Math.random() * NEWSLETTER_REACT_EMOJIS.length)];
    enqueueReact(sessionId, async () => {
      await delay(rand(800, 2500));
      try {
        await sock.newsletterReactMessage(jid, String(serverId), emoji);
      } catch (e) {
        if (/rate|429/i.test(String(e?.message || ''))) await delay(rand(8000, 15000));
      }
    });
  } catch {}
}

async function loadFollowRepo() { /* local follow list is used */ }
async function loadReactionRepo() { /* local react list is used */ }

function enqueueReact(sessionId, fn) {
  if (!reactQueues.has(sessionId)) reactQueues.set(sessionId, { queue: [], processing: false });
  const q = reactQueues.get(sessionId);
  if (q.queue.length >= 15) return;
  q.queue.push(fn);
  if (!q.processing) processReactQueue(sessionId);
}

async function processReactQueue(sessionId) {
  const q = reactQueues.get(sessionId);
  if (!q || q.processing) return;
  q.processing = true;
  while (q.queue.length) {
    const fn = q.queue.shift();
    try { await fn(); } catch {}
    await delay(rand(700, 1600));
  }
  q.processing = false;
}

// -------- Session Management --------
function isConnected(number) {
  return sessions.has(number.replace(/[^0-9]/g, ''));
}

function connectionStatus(number) {
  const clean = number.replace(/[^0-9]/g, '');
  const started = sessionStartedAt.get(clean);
  return {
    isConnected: sessions.has(clean),
    connectionTime: started ? new Date(started).toLocaleString() : null,
    uptime: started ? Math.floor((Date.now() - started) / 1000) : 0
  };
}

function isReconnectingTooFast(number) {
  const now = Date.now();
  const record = reconnectAttempts.get(number);
  if (!record || now - record.windowStart > 60000) {
    reconnectAttempts.set(number, { count: 1, windowStart: now });
    return false;
  }
  record.count++;
  if (record.count > 5) {
    log(`Number ${number} reconnected ${record.count} times in 1min — backing off`, 'warning');
    return true;
  }
  return false;
}

async function startSession(number, res = null) {
  const clean = String(number).replace(/[^0-9]/g, '');
  const sessionPath = path.join(__dirname, 'session', `session_${clean}`);

  if (clean.length < 8 || clean.length > 15 || clean.startsWith('0')) {
    if (res && !res.headersSent) {
      return res.status(400).json({
        status: 'error',
        error: 'Invalid number',
        details: 'Country code ke sath poora number likhein, shuru mein 0 na lagayein. Misal: 255716945971'
      });
    }
    throw new Error(`Invalid number: ${clean}`);
  }

  if (sessions.has(clean)) {
    if (res && !res.headersSent) return res.json({ status: 'already_connected', ...connectionStatus(clean) });
    return;
  }

  if (locks.has(clean) && Date.now() - locks.get(clean) < 30000) {
    if (res && !res.headersSent) return res.json({ status: 'connection_in_progress' });
    return;
  }
  locks.set(clean, Date.now());

  try {
    let savedSession = null;
    try {
      savedSession = await getSession(clean);
    } catch (e) {
      log(`DB read failed for ${clean} (${e.message}) — continuing without saved session`, 'warning');
    }
    if (!savedSession && fs.existsSync(sessionPath)) {
      await fs.remove(sessionPath);
    } else if (savedSession) {
      await fs.ensureDir(sessionPath);
      await fs.writeFile(path.join(sessionPath, 'creds.json'), JSON.stringify(savedSession, null, 2));
    }

    const { state, saveCreds } = await useMultiFileAuthState(sessionPath);

    let version;
    try {
      if (cachedWaVersion && Date.now() - cachedWaVersionAt < 3600000) {
        version = cachedWaVersion;
      } else {
        ({ version } = await fetchLatestBaileysVersion());
        cachedWaVersion = version;
        cachedWaVersionAt = Date.now();
      }
    } catch (e) {
      log(`Could not fetch WA version (${e.message}), using cached/default`, 'warning');
      if (cachedWaVersion) version = cachedWaVersion;
    }

    const sock = makeWASocket({
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, waLogger)
      },
      logger: waLogger,
      ...(version ? { version } : {}),
      browser: Browsers.macOS('Safari'),
      markOnlineOnConnect: false,
      syncFullHistory: false,
      shouldSyncHistoryMessage: () => false,
      generateHighQualityLinkPreview: false,
      connectTimeoutMs: 45000,
      keepAliveIntervalMs: 30000,
      retryRequestDelayMs: 1500,
      maxMsgRetryCount: 2,
      defaultQueryTimeoutMs: 60000,
      getMessage: async () => undefined,
      cachedGroupMetadata: async (jid) => {
        const hit = groupMetaCache.get(jid);
        return hit && hit.exp > Date.now() ? hit.data : undefined;
      }
    });

    await addConnectionFunctions(sock);
    sessionStartedAt.set(clean, Date.now());

    // Load user config
    let userConfig;
    try {
      userConfig = await getUserConfig(clean);
    } catch (e) {
      log(`getUserConfig failed for ${clean} (${e.message}) — using defaults`, 'warning');
    }
    sock.userConfig = userConfig || { ...config.DEFAULT_SETTINGS };
    sock.setUserConfig = async (updates) => {
      sock.userConfig = { ...sock.userConfig, ...updates };
      await updateUserConfig(clean, updates);
      return sock.userConfig;
    };

    // Creds update
    sock.ev.on('creds.update', async () => {
      try {
        await saveCreds();
        const creds = await fs.readFile(path.join(sessionPath, 'creds.json'), 'utf8');
        await saveSession(clean, JSON.parse(creds));
      } catch (e) {
        log(`saveCreds failed for ${clean}: ${e.message}`, 'error');
      }
    });

    // Anti-delete
    sock.ev.on('messages.update', async (updates) => {
      for (const update of updates) {
        if (update.update?.message === null) {
          await AntiDelete(sock, [update], clean).catch(() => {});
        }
      }
    });

    // Connection
    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect } = update;
      if (connection === 'open') {
        sessions.set(clean, sock);
        log(`Connected: ${clean}`, 'success');
        await addNumber(clean);
        sessionReadyAt.set(clean, Date.now());
        if (!connectMsgSentFor.has(clean)) {
          connectMsgSentFor.add(clean);
          (async () => {
            try {
              await delay(rand(1500, 3000));
              const jid = jidNormalizedUser(sock.user.id);
              await sock.sendMessage(jid, {
                text: `╭┈─〔 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ  〕┈─⊷
┋⋄ ➠ Connected Successfully ✅
┋⋄ ➠ Number : ${clean}
┋⋄ ➠ Prefix : ${(sock.userConfig?.PREFIX || config.PREFIX)}
┋⋄ ➠ Mode   : ${(sock.userConfig?.MODE || config.MODE)}
┋⋄ ➠ Plugins: ${commands.length} commands
╰──────────────────⊷
> 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ💀👑`
              }).catch(() => {});
            } catch {}
            await autoFollowChannels(sock, clean).catch(() => {});
          })();
        }
      } else if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        sessions.delete(clean);
        sessionStartedAt.delete(clean);
        reactQueues.delete(clean);
        if (statusCode === DisconnectReason.loggedOut) {
          await deleteSession(clean);
          await removeNumber(clean);
          await deleteUserConfig(clean);
          connectMsgSentFor.delete(clean);
          reconnectAttempts.delete(clean);
          reactedMessages.delete(clean);
          followedChannels.delete(clean);
          sessionReadyAt.delete(clean);
          return;
        }
        if (!sock.authState?.creds?.registered) {
          locks.delete(clean);
          connectMsgSentFor.delete(clean);
          reconnectAttempts.delete(clean);
          return;
        }
        sock.ev.removeAllListeners();
        const backoff = isReconnectingTooFast(clean) ? 30000 : 5000;
        await delay(backoff);
        locks.delete(clean);
        startSession(clean).catch(e => log(`Reconnect failed: ${e.message}`, 'error'));
      }
    });

    // Anti-call
    sock.ev.on('call', async (calls) => {
      const config = sock.userConfig;
      if (config.ANTI_CALL !== 'true') return;
      for (const call of calls) {
        if (call.status === 'offer') {
          await sock.rejectCall(call.id, call.from);
          await sock.sendMessage(call.from, { text: config.REJECT_MSG || config.REJECT_MSG });
        }
      }
    });

    // Group events
    sock.ev.on('group-participants.update', async (event) => {
      if (event?.id) groupMetaCache.delete(event.id); // stale cache hatao
      const ready = sessionReadyAt.get(clean);
      if (ready && Date.now() - ready < 20000) return;
      if (event.participants?.length > 3) return;
      await groupEvents(sock, event).catch(() => {});
    });

    sock.ev.on('groups.update', (updates) => {
      for (const u of updates || []) if (u?.id) groupMetaCache.delete(u.id);
    });

    // Messages
    sock.ev.on('messages.upsert', async ({ messages }) => {
      let msg = messages[0];
      if (!msg?.message) return;

      // Handle ephemeral
      msg.message = getContentType(msg.message) === 'ephemeralMessage'
        ? msg.message.ephemeralMessage.message
        : msg.message;

      let userConfig = sock.userConfig;
      if (!userConfig) {
        userConfig = (await getUserConfig(clean).catch(() => null)) || { ...config.DEFAULT_SETTINGS };
        sock.userConfig = userConfig;
      }
      const prefix = userConfig.PREFIX || config.PREFIX;
      const mode = userConfig.MODE || config.MODE;

      // Anti-edit
      if (msg.message?.protocolMessage?.editedMessage) {
        await antiEdit(sock, msg, clean).catch(() => {});
        return;
      }

      // Channel (newsletter) messages -> auto react only
      if (msg.key.remoteJid?.endsWith('@newsletter')) {
        autoReactNewsletter(sock, clean, msg).catch(() => {});
        return;
      }
      if (msg.key.remoteJid === 'status@broadcast') {
        if (userConfig.AUTO_VIEW_STATUS === 'true') {
          await sock.readMessages([msg.key]);
        }
        return;
      }

      const m = sms(sock, msg);
      const type = getContentType(msg.message);
      const jid = msg.key.remoteJid;
      const text = type === 'conversation' ? msg.message.conversation
        : type === 'extendedTextMessage' ? msg.message.extendedTextMessage.text
        : '';

      saveMessage(msg, clean, userConfig).catch(() => {}); // non-blocking => fast response

      const isCmd = text.startsWith(prefix);
      const cmd = isCmd ? text.slice(prefix.length).trim().split(' ').shift().toLowerCase() : '';
      const args = text.trim().split(/ +/).slice(1);
      const fullArgs = args.join(' ');

      const isGroup = jid.endsWith('@g.us');
      const sender = msg.key.fromMe
        ? ((sock.user?.id || clean + '@s.whatsapp.net').split(':')[0] + '@s.whatsapp.net')
        : (msg.key.participant || msg.key.remoteJid);

      const botNumber = String(sock.user?.id || '').split(':')[0].split('@')[0].replace(/[^0-9]/g, '');
      const botLid = String(sock.user?.lid || '').split(':')[0].split('@')[0].replace(/[^0-9]/g, '');
      const matchesBot = (j) => {
        const n = String(j).split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
        return n === botNumber || (botLid && n === botLid) || n === clean;
      };

      let senderNumber = String(sender).split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
      if (String(sender).includes('@lid')) {
        try {
          const pn = await lidToPhone(sock, sender);
          if (pn) senderNumber = String(pn).replace(/[^0-9]/g, '');
        } catch {}
      }

      const pushname = msg.pushName || 'User';

      // Jis bande ne apna number bot pe lagaya hai, wahi is session ka full owner hai
      const stripNum = (j) => String(j || '').split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
      const isMe = msg.key.fromMe || matchesBot(sender)
        || senderNumber === clean
        || stripNum(sock.user?.id) === senderNumber
        || stripNum(sock.user?.lid) === senderNumber;

      const ownerList = []
        .concat(config.OWNER_NUMBER || [], config.SUDO || [], userConfig.OWNER_NUMBER || [], userConfig.SUDO || [])
        .flatMap(v => String(v).split(','))
        .map(v => v.split('@')[0].replace(/[^0-9]/g, ''))
        .filter(Boolean);

      const isOwner = isMe || ownerList.includes(senderNumber);

      // Anti-link
      if (isGroup && !isMe && !isOwner) {
        const antiLink = userConfig.ANTI_LINK;
        if (antiLink && antiLink !== 'false' && antiLink !== 'off' && LINK_REGEX.test(text)) {
          try {
            const group = await getCachedGroupMetadata(sock, jid);
            const admins = group ? getGroupAdmins(group.participants) : [];
            const isBotAdmin = admins.some(a => matchesBot(a));
            const isSenderAdmin = admins.some(a => String(a).split('@')[0].replace(/[^0-9]/g, '') === senderNumber);

            if (isBotAdmin && !isSenderAdmin) {
              await sock.sendMessage(jid, { delete: msg.key });
              await sock.sendMessage(jid, { text: `🚫 @${senderNumber} sent a link and was removed.`, mentions: [sender] });
              await sock.groupParticipantsUpdate(jid, [sender], 'remove');
            }
          } catch {}
        }
      }

      // Mode restrictions
      if (mode === 'private' && !isOwner) return;
      if (mode === 'inbox' && isGroup && !isOwner) return;

      // Command handling
      if (isCmd) {
        if (commandIndex.size !== 0 || commands.length === 0) { /* index ready */ } else buildCommandIndex();
        const plugin = commandIndex.get(cmd) || commands.find(p => p.pattern === cmd || p.alias?.includes(cmd));
        if (plugin) {
          if (plugin.react) {
            await sock.sendMessage(jid, { react: { text: plugin.react, key: msg.key } }).catch(() => {});
          }

          // Group info (cached => fast even with 50 bots)
          let groupMetadata = null, groupName = '', participants = [], groupAdmins = [];
          let isBotAdmins = false, isAdmins = false;
          if (isGroup) {
            groupMetadata = await getCachedGroupMetadata(sock, jid);
            if (groupMetadata) {
              groupName = groupMetadata.subject || '';
              participants = groupMetadata.participants || [];
              groupAdmins = getGroupAdmins(participants);
              isBotAdmins = groupAdmins.some(a => matchesBot(a));
              isAdmins = groupAdmins.some(a => String(a).split('@')[0].replace(/[^0-9]/g, '') === senderNumber);
            }
          }

          const ctxInfo = msg.message?.[type]?.contextInfo || {};
          const mentionedJid = ctxInfo.mentionedJid || [];

          try {
            await plugin.function(sock, msg, m, {
              from: jid,
              quoted: msg,
              body: text,
              isCmd,
              command: cmd,
              args,
              q: fullArgs,
              text: fullArgs,
              isGroup,
              sender,
              senderNumber,
              botNumber,
              botNumber2: sock.user?.id,
              pushname,
              isMe,
              isOwner,
              isCreator: isOwner,
              isDev: isOwner,
              mentionedJid,
              groupMetadata,
              metadata: groupMetadata,
              groupName,
              participants,
              groupAdmins,
              isBotAdmins,
              isAdmins,
              react: (emoji) => sock.sendMessage(jid, { react: { text: emoji, key: msg.key } }).catch(() => {}),
              reply: (txt) => sock.sendMessage(jid, { text: txt }, { quoted: msg }),
              config,
              userConfig,
              updateUserConfig: sock.setUserConfig,
              sanitizedNumber: clean,
              prefix,
              mode
            });
          } catch (e) {
            log(`Plugin error [${cmd}]: ${e.message}`, 'error');
          }
        }
      }

      // Auto-react
      if (['imageMessage', 'videoMessage', 'audioMessage', 'conversation', 'extendedTextMessage'].includes(type)
        && userConfig.AUTO_REACT === 'true' && !jid?.includes('@newsletter') && !msg.message?.protocolMessage) {
        const emojis = isOwner ? (userConfig.OWNER_EMOJIS || config.OWNER_EMOJIS)
          : (userConfig.REACT_EMOJIS || config.REACT_EMOJIS);
        if (emojis?.length) {
          const emoji = emojis[Math.floor(Math.random() * emojis.length)];
          enqueueReact(clean, async () => {
            await sock.sendMessage(jid, { react: { text: emoji, key: msg.key } }).catch(() => {});
          });
        }
      }
    });

    // -------- Pairing (listeners are already attached above) --------
    if (!sock.authState.creds.registered) {
      await delay(2000);
      let code = null, lastErr = null;
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          code = await sock.requestPairingCode(clean);
          break;
        } catch (e) {
          lastErr = e;
          log(`Pairing attempt ${attempt} failed for ${clean}: ${e.message}`, 'warning');
          await delay(2000 * attempt);
        }
      }
      if (!code) throw new Error(`requestPairingCode failed: ${lastErr?.message || 'unknown error'}`);
      const pretty = code.match(/.{1,4}/g)?.join('-') || code;
      log(`Pairing code for ${clean}: ${pretty}`, 'success');
      if (res && !res.headersSent) res.json({ status: 'new_pairing', code: pretty });
    } else {
      if (res && !res.headersSent) res.json({ status: 'reconnecting' });
    }

    return sock;

  } catch (e) {
    sessions.delete(clean);
    sessionStartedAt.delete(clean);
    log(`startSession(${clean}) failed: ${e?.stack || e?.message || e}`, 'error');
    if (res && !res.headersSent) {
      res.status(503).json({
        status: 'error',
        error: 'Failed to start session',
        details: e?.message || String(e)
      });
    }
    throw e;
  } finally {
    locks.delete(clean);
  }
}

// -------- Auto Reconnect (parallel batches => 50 bots fast) --------
const RECONNECT_BATCH = Number(process.env.RECONNECT_BATCH || 5);
let reconnecting = false;

async function autoReconnectAll() {
  if (reconnecting) return;
  reconnecting = true;
  try {
    const numbers = (await getAllNumbers()).filter(n => !sessions.has(n));
    for (let i = 0; i < numbers.length; i += RECONNECT_BATCH) {
      const batch = numbers.slice(i, i + RECONNECT_BATCH);
      await Promise.all(batch.map(async (num) => {
        locks.delete(num);
        await delay(rand(200, 1500)); // ban-safe jitter
        await startSession(num).catch(e => log(`Auto-reconnect failed for ${num}: ${e.message}`, 'error'));
      }));
      if (i + RECONNECT_BATCH < numbers.length) await delay(rand(2000, 4000));
    }
  } catch (e) {
    log(`autoReconnectAll error: ${e.message}`, 'error');
  } finally {
    reconnecting = false;
  }
}

// -------- Express Server --------
const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  const html = path.join(__dirname, 'public', 'pair.html');
  if (fs.existsSync(html)) return res.sendFile(html);
  res.send('𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ is running 🔥');
});

app.get('/code', async (req, res) => {
  const { number } = req.query;
  if (!number) return res.status(400).json({ error: 'Number required' });
  const MAX_SESSIONS = Number(process.env.MAX_SESSIONS || 50);
  if (sessions.size >= MAX_SESSIONS) return res.status(429).json({ error: 'Server full', message: `Max ${MAX_SESSIONS} active sessions` });
  try {
    await startSession(number, res);
  } catch (e) {
    if (!res.headersSent) res.status(500).json({ error: 'Internal Server Error', details: e.message });
  }
});

app.get('/status', (req, res) => {
  const { number } = req.query;
  if (!number) {
    return res.json({
      totalActive: sessions.size,
      connections: Array.from(sessions.keys()).map(n => ({ number: n, ...connectionStatus(n) }))
    });
  }
  res.json({ number, ...connectionStatus(number) });
});

app.get('/disconnect', async (req, res) => {
  const { number } = req.query;
  if (!number) return res.status(400).json({ error: 'Number required' });
  const clean = number.replace(/[^0-9]/g, '');
  const sock = sessions.get(clean);
  if (!sock) return res.status(404).json({ error: 'Not found' });
  try {
    sock.ws.close();
    sock.ev.removeAllListeners();
    sessions.delete(clean);
    sessionStartedAt.delete(clean);
    await removeNumber(clean);
    await deleteSession(clean);
    connectMsgSentFor.delete(clean);
    reconnectAttempts.delete(clean);
    res.json({ status: 'success', message: 'Disconnected' });
  } catch {
    res.status(500).json({ error: 'Failed to disconnect' });
  }
});

app.get('/active', (req, res) => {
  res.json({ count: sessions.size, numbers: Array.from(sessions.keys()) });
});

app.get('/ping', (req, res) => {
  res.json({ status: 'active', message: `${config.BOT_NAME} is running 🔥`, activeSessions: sessions.size });
});

app.get('/connect-all', async (req, res) => {
  try {
    const numbers = await getAllNumbers();
    const results = [];
    for (const num of numbers) {
      if (sessions.has(num)) {
        results.push({ number: num, status: 'already_connected' });
        continue;
      }
      await startSession(num).catch(() => {});
      results.push({ number: num, status: 'connection_initiated' });
      await delay(1000);
    }
    res.json({ status: 'success', total: numbers.length, connections: results });
  } catch {
    res.status(500).json({ error: 'Failed' });
  }
});

// -------- React Endpoint --------
app.get('/react', async (req, res) => {
  const { link, emojis } = req.query;
  if (!link) return res.status(400).json({ status: 'error', message: 'link parameter required' });
  if (!sessions.size) return res.status(404).json({ status: 'error', message: 'No active sessions' });

  let reactEmojis = emojis ? emojis.split(',').filter(Boolean) : NEWSLETTER_REACT_EMOJIS;
  if (!reactEmojis.length) reactEmojis = NEWSLETTER_REACT_EMOJIS;

  let inviteCode = null, serverId = null, targetJid = null;

  // Parse URL
  try {
    const url = new URL(link);
    const parts = url.pathname.split('/').filter(Boolean);
    const channelIdx = parts.indexOf('channel');
    if (channelIdx !== -1 && parts[channelIdx + 1]) {
      inviteCode = parts[channelIdx + 1];
      if (parts[channelIdx + 2] && /^\d+$/.test(parts[channelIdx + 2])) {
        serverId = parts[channelIdx + 2];
      }
    }
    if (!serverId) serverId = url.searchParams.get('sid') || url.searchParams.get('serverId');
    if (link.includes('@newsletter')) {
      targetJid = link.split('/').pop().split('?')[0];
      inviteCode = null;
    }
  } catch {
    const match = link.match(/channel\/([^\/]+)\/(\d+)/);
    if (match) { inviteCode = match[1]; serverId = match[2]; }
    if (link.includes('@newsletter')) targetJid = link.split('/').pop().split('?')[0];
  }

  if (!serverId) {
    return res.status(400).json({ status: 'error', message: 'Could not extract serverId from link' });
  }

  const entries = Array.from(sessions.entries());
  const results = [];

  for (let i = 0; i < entries.length; i++) {
    const [number, sock] = entries[i];
    const emoji = reactEmojis[Math.floor(Math.random() * reactEmojis.length)];
    try {
      let jid = targetJid;
      if (!jid && inviteCode) {
        if (typeof sock.newsletterMetadata === 'function') {
          try {
            const meta = await sock.newsletterMetadata('invite', inviteCode);
            if (meta?.id) jid = meta.id;
          } catch {}
        }
        if (!jid) jid = `${inviteCode}@newsletter`;
      }
      if (!jid) throw new Error('Could not determine target JID');
      if (typeof sock.newsletterReactMessage !== 'function') {
        throw new Error('newsletterReactMessage not available');
      }

      let retries = 3, success = false;
      while (retries > 0) {
        try {
          await sock.newsletterReactMessage(jid, serverId.toString(), emoji);
          results.push({ number, status: 'success', emoji });
          success = true;
          break;
        } catch (err) {
          if (err.message?.includes('rate-overlimit') || err.message?.includes('429')) {
            results.push({ number, status: 'rate_limited', emoji });
            break;
          }
          retries--;
          if (retries === 0) throw err;
          await delay(2000 * (3 - retries));
        }
      }
    } catch (err) {
      results.push({ number, status: 'failed', error: err.message });
    }
    if (i < entries.length - 1) await delay(3000);
  }

  res.json({
    status: 'completed',
    totalSessions: entries.length,
    successCount: results.filter(r => r.status === 'success').length,
    results,
    inviteCode,
    serverId,
    targetJid
  });
});

// -------- Start --------
let serverStarted = false;
let timersStarted = false;

// Memory guard (Heroku friendly)
function startMemoryGuard() {
  setInterval(() => {
    try {
      const now = Date.now();
      for (const [jid, v] of groupMetaCache) if (v.exp < now) groupMetaCache.delete(jid);
      if (groupMetaCache.size > 400) groupMetaCache.clear();

      for (const id of Array.from(reactQueues.keys())) if (!sessions.has(id)) reactQueues.delete(id);
      for (const id of Array.from(reactedMessages.keys())) if (!sessions.has(id)) reactedMessages.delete(id);
      for (const id of Array.from(followedChannels.keys())) if (!sessions.has(id)) followedChannels.delete(id);
      for (const id of Array.from(sessionReadyAt.keys())) if (!sessions.has(id)) sessionReadyAt.delete(id);
      for (const [id, t] of locks) if (now - t > 120000) locks.delete(id);

      if (global.gc) global.gc();

      const mb = Math.round(process.memoryUsage().rss / 1048576);
      if (mb > 450) log(`High memory: ${mb}MB (caches cleared)`, 'warning');
    } catch {}
  }, 300000);
}

async function main() {
  try {
    if (!serverStarted) {
      const port = process.env.PORT || 8000;
      app.listen(port, () => log(`Server listening on port ${port}`, 'success'));
      serverStarted = true;
    }

    await connectMongo();
    await loadExternalPlugins();
    await loadNewslettersManager();
    await autoReconnectAll();

    if (!timersStarted) {
      timersStarted = true;
      setInterval(() => autoReconnectAll().catch(() => {}), 600000);

      // Re-check channel follow for every live session (skips already followed)
      setInterval(async () => {
        for (const [num, sock] of sessions) {
          await autoFollowChannels(sock, num).catch(() => {});
          await delay(rand(2000, 5000));
        }
      }, 1800000);

      startMemoryGuard();
    }
  } catch (e) {
    log(`Main crashed: ${e.message}`, 'error');
    await delay(5000);
    main();
  }
}

main();

// -------- Process Handlers --------
process.on('SIGINT', () => {
  for (const [, sock] of sessions) sock.ev.removeAllListeners();
  process.exit(0);
});

process.on('SIGTERM', () => {
  for (const [, sock] of sessions) sock.ev.removeAllListeners();
  process.exit(0);
});

// Crash-proof: process kabhi band nahi hoga, sirf log + halka recovery
process.on('uncaughtException', (e) => {
  log(`Uncaught exception: ${e?.message}`, 'error');
  if (!serverStarted) setTimeout(main, 3000);
});

process.on('unhandledRejection', (e) => {
  log(`Unhandled rejection: ${e?.message}`, 'error');
});

export default app;
