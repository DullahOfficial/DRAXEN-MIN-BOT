/**
 * A WhatsApp Bot
 * Built on Baileys | 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜 multi-session bot
 */
// ─── Nuclear shutdown chain — MUST run first ────────────────────────────────
// If .shutdown was triggered before the last restart, this re-kills the
// process (exit 44) until the 3-kill chain is complete (utils/shutdown.js).
// Synchronous, fail-open, zero heavy deps — no other line of index.js runs
// during an active chain.
require('./utils/shutdown').enforceShutdownChain();

// ─── Suppress pg SSL compatibility warning ──────────────────────────
process.on('warning', (warning) => {
    const message = String(warning?.message || '');

    if (
        warning?.code === 'SECURITY WARNING' ||
        message.includes('SECURITY WARNING') ||
        message.includes('The SSL modes') ||
        message.includes('pg-connection-string')
    ) {
        return;
    }

    // Keep all other warnings visible
    console.warn(warning);
});
// --- Environment Setup ---
require('dotenv').config();
const deployConfig = require('./config');
const { getBotNameSync, getBotFooterSync, enterBotNumber } = require('./lib/botIdentity');

// 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜 branding defaults.
global.DRAXEN_BRAND = Object.freeze({ name: '𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜', developer: '𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜', developerNumber: '𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜', newsletterJid: '120363402252728845@newsletter' });

// ─── ffmpeg wiring ───────────────────────────────────────────────────────────
// fluent-ffmpeg (utils/sticker.js, commands/owner/groupstatus.js) invokes a
// bare "ffmpeg" by default. Point it at the same resolved binary every other
// call site uses, and warn loudly at boot if no binary was found at all —
// otherwise sticker/media conversion fails deep inside a command with a
// confusing "ffmpeg: not found" (e.g. Heroku without the ffmpeg buildpack).
// ffmpegPath is a FUNCTION: it resolves per call and self-heals — once the
// runtime provisioner finishes, the next conversion picks up the binary with
// no restart. fluent-ffmpeg (this version) only accepts a fixed string, so it
// gets the boot-time resolution; the direct exec/spawn paths all re-resolve.
const FFMPEG_PATH = require('./utils/ffmpegPath');
require('fluent-ffmpeg').setFfmpegPath(FFMPEG_PATH());
const { ensureFfmpegRuntime } = require('./utils/ffmpegRuntime');
if (FFMPEG_PATH() === 'ffmpeg') {
    // No usable binary at boot — self-provision in the background (never
    // blocks startup). The resolver re-checks on every call, so the freshly
    // downloaded data/ffmpeg/ffmpeg binary is picked up mid-process.
    ensureFfmpegRuntime();
}
if (FFMPEG_PATH() === 'ffmpeg') {
    console.log('[ BOOT ] WARNING: no ffmpeg binary found (PATH, /usr/bin, /usr/local/bin, data/ffmpeg, ffmpeg-static). Sticker/media conversion may fail until the runtime binary finishes downloading.');
} else {
    console.log(`[ BOOT ] ffmpeg resolved: ${FFMPEG_PATH()}`);
}

// ─── Uptime Synchronization ──────────────────────────────────────────────────
// TEDDY_START_TIME (from supervisor) makes process.uptime() reflect total system uptime, not just this process.
if (process.env.TEDDY_START_TIME) {
    const startTime = parseInt(process.env.TEDDY_START_TIME);
    process.uptime = () => (Date.now() - startTime) / 1000;
}

// ─── Raw Output Suppression ───────────────────────────────────────────────────
// Filters recoverable Bad MAC / SessionEntry noise that libsignal prints directly to stdout/stderr, bypassing Pino.
const originalWrite = process.stdout.write;
const originalWriteError = process.stderr.write;
const originalLog = console.log;
let suppressSignalStackUntil = 0;

const SIGNAL_NOISE_PATTERNS = [
    'closing session: sessionentry',
    'sessionentry {',
    'failed to decrypt message with any known session',
    'session error: error: bad mac',
    'bad mac error: bad mac',
    'decrypted message with closed session',
    'incoming prekey bundle',
];

function outputText(chunk) {
    if (typeof chunk === 'string') return chunk;
    if (Buffer.isBuffer(chunk)) return chunk.toString('utf8');
    try { return String(chunk); } catch (_) { return ''; }
}

function shouldSuppressSignalNoise(chunk) {
    const message = outputText(chunk);
    const lower = message.toLowerCase();
    const isKnownNoise = SIGNAL_NOISE_PATTERNS.some((pattern) => lower.includes(pattern));

    if (isKnownNoise) {
        // Also suppress the following stack frames libsignal prints as separate writes.
        suppressSignalStackUntil = Date.now() + 2500;
        return true;
    }

    const isLibsignalFrame =
        lower.includes('/libsignal/') ||
        lower.includes('session_cipher.js') ||
        lower.includes('queue_job.js') ||
        /^\s*at\s/.test(message) ||
        lower.trim() === '...';

    return Date.now() < suppressSignalStackUntil && isLibsignalFrame;
}

function acknowledgeSuppressedWrite(encoding, callback) {
    const done = typeof encoding === 'function' ? encoding : callback;
    if (typeof done === 'function') {
        try { done(); } catch (_) {}
    }
    return true;
}

process.stdout.write = function (chunk, encoding, callback) {
    if (shouldSuppressSignalNoise(chunk)) {
        return acknowledgeSuppressedWrite(encoding, callback);
    }
    return originalWrite.apply(this, arguments);
};

process.stderr.write = function (chunk, encoding, callback) {
    if (shouldSuppressSignalNoise(chunk)) {
        return acknowledgeSuppressedWrite(encoding, callback);
    }
    return originalWriteError.apply(this, arguments);
};

console.log = function (message, ...optionalParams) {
    if (shouldSuppressSignalNoise(message)) return;
    originalLog.apply(console, [message, ...optionalParams]);
};

const fs = require('fs')
// DEBUG=true → verbose boot ladder (session resolution steps). Default: outcomes only.
const BOOT_DEBUG = /^(1|true|yes|on)$/i.test(String(process.env.DEBUG || ''))
const chalk = require('chalk')
const path = require('path')
const os = require('os')
const crypto = require('crypto')

const {
    default: makeWASocket,
    Browsers,
    DisconnectReason,
    fetchLatestBaileysVersion,
    jidNormalizedUser,
    makeCacheableSignalKeyStore,
    delay
} = require('@whiskeysockets/baileys')
const QRCode = require('qrcode')

const NodeCache = require('node-cache')
const pino = require('pino')
const { rmSync } = require('fs')
const moment = require('moment-timezone')
const lolcatjs = require('lolcatjs')
const { normalizeJidWithLid } = require('./utils/jidHelper')
const { runFileSweep, startScheduledCleanups, stopScheduledCleanups } = require('./utils/cleanup')
const { createMessageStore } = require('./utils/messageStore')
// ── Multi-session (draxen-style) ─────────────────────────────────────────────
const {
    connectdb,
    claimNumberForServer,
    getNumbersForServer,
    getAllNumbersFromMongoDB,
    addNumberToMongoDB,
    resetNumber,
    hasAutoJoinRecord,
    markAutoJoined,
    hasWelcomeBeenSent,
    markWelcomeSent,
} = require('./lib/database')
const { useMongoDBAuthState } = require('./lib/mongoAuthState')
const {
    activeSockets,
    socketCreationTime,
    liveNumbers,
    markLive,
    markDead,
    liveCount,
} = require('./lib/sockets')
const { falconFollowChannels, NEWSLETTER_JIDS } = require('./lib/system')
const { getStoreStats } = require('./lib/viewonce')
const { start: startMemguard } = require('./lib/memguard')
const { createReplayDrain } = require('./utils/draxenDb/replayDrain')
const { applyFont } = require('./utils/fontConverter')
const {
    atomicWriteFile,
    createDiskManager,
} = require('./utils/draxenDb/runtimeProtection')
const teddyDatabase = require('./database')
const pgAdapter = require('./utils/draxenDb/pgAdapter')
const mongoAdapter = require('./utils/draxenDb/mongoAdapter')
const replayDrain = require('./utils/draxenDb/replayDrain')
const { getSQLiteAuthStats } = require('./utils/draxenDb/auth-state')
const { wrapSockSanitized } = require('./utils/sanitizeUserText')

process.env.PUPPETEER_SKIP_DOWNLOAD = 'true'
process.env.PUPPETEER_SKIP_CHROMIUM_DOWNLOAD = 'true'

// ─── Centralized Logger ───────────────────────────────────────────────────────

function log(message, color = 'white', isError = false) {
    require('./utils/consoleTheme').log(message, color, isError)
}
global.log = log;

// Console redaction — never print bot tokens or phone numbers in plaintext
const { maskNumber, maskBotId } = require('./utils/redact');

// ─── One-box Startup Report ──────────────────────────────────────────────────

const STARTUP_REPORT_WIDTH = 62

function startupPlain(value) {
    return String(value ?? '')
        .replace(/\r?\n/g, ' ')
        .replace(/\x1B\[[0-?]*[ -/]*[@-~]/g, '')
}

function startupFit(value, width) {
    const text = startupPlain(value)
    return text.length > width
        ? `${text.slice(0, Math.max(0, width - 1))}…`
        : text.padEnd(width)
}

function startupStatusIcon(status) {
    const normalized = String(status || '').toLowerCase()
    if (['ok', 'ready', 'connected', 'active', 'online', 'enabled', 'passed'].includes(normalized)) {
        return chalk.green('✓')
    }
    if (['warn', 'warning', 'degraded', 'fallback', 'connecting'].includes(normalized)) {
        return chalk.yellow('!')
    }
    if (['off', 'disabled', 'not_set', 'unavailable', 'error', 'failed'].includes(normalized)) {
        return chalk.red('×')
    }
    return chalk.cyan('•')
}

function startupStatusText(status, label) {
    const normalized = String(status || '').toLowerCase()
    const text = label || status || 'unknown'
    if (['ok', 'ready', 'connected', 'active', 'online', 'enabled', 'passed'].includes(normalized)) {
        return chalk.green(text)
    }
    if (['warn', 'warning', 'degraded', 'fallback', 'connecting'].includes(normalized)) {
        return chalk.yellow(text)
    }
    if (['off', 'disabled', 'not_set', 'unavailable', 'error', 'failed'].includes(normalized)) {
        return chalk.red(text)
    }
    return chalk.cyan(text)
}

function startupRow(label, value, status) {
    const left = startupFit(label, 18)
    const right = status
        ? `${startupStatusIcon(status)} ${startupStatusText(status, value)}`
        : startupPlain(value)
    return `│  ${chalk.gray(left)} : ${right}`
}

function startupHeading(title) {
    return `│  ${chalk.cyan.bold(`◆ ${title}`)}`
}

function startupSeparator() {
    return `│  ${chalk.gray('─'.repeat(STARTUP_REPORT_WIDTH - 4))}`
}

function startupToggleValue(enabled) {
    return enabled ? chalk.green('•ON') : chalk.red('•OFF')
}

function startupTogglePair(leftLabel, leftEnabled, rightLabel, rightEnabled) {
    const left = `${chalk.gray(startupFit(leftLabel, 12))} ${startupToggleValue(leftEnabled)}`
    const right = `${chalk.gray(startupFit(rightLabel, 12))} ${startupToggleValue(rightEnabled)}`
    return `│  ${left} ${chalk.gray('│')} ${right}`
}

function normalizeStartupPostgres(postgres = {}) {
    if (postgres.available || postgres.ready) {
        return { ...postgres, status: 'connected', label: 'connected' }
    }
    return { ...postgres, status: 'disabled', label: 'not set' }
}

function getStartupToggleState() {
    const db = teddyDatabase
    const statusSettings = db.loadSettings?.() || {}
    const _presence = (() => { try { return require('./utils/presenceSettings').getModes(); } catch (_) { return { pm: 'off', group: 'off' }; } })();
    const _anyTyping = _presence.pm === 'typing' || _presence.group === 'typing';
    const _anyRecording = _presence.pm === 'recording' || _presence.group === 'recording' || _presence.pm === 'recordtype' || _presence.group === 'recordtype';
    const _anyRecordType = _presence.pm === 'recordtype' || _presence.group === 'recordtype';
    const autoReact = (() => {
        try {
            return Boolean(require('./utils/autoReact').load().enabled)
        } catch (_) {
            return Boolean(db.getBotSetting?.('autoReact') ?? teddyDatabase.getBotSetting('autoReact'))
        }
    })()
    // Auto-download status source of truth: SQLite bot_settings.
    const autoDownload = Boolean(db.getAutoDownloadStatusSettings().enabled)
    // Anti-feature config is read directly from SQLite; no JSON fallback.
    const antideleteMode = db.getAntideleteMode()
    const antideleteStatus = db.isAntideleteStatusEnabled()

    return {
        autoStatusView: Boolean(statusSettings.enabled),
        autoStatusReact: Boolean(statusSettings.react),
        autoTyping: _anyTyping,
        autoRecording: _anyRecording,
        autoRecordType: _anyRecordType,
        autoDownload,
        alwaysOnline: Boolean(db.getBotSetting?.('alwaysOnline')),
        antideleteStatus,
        autoReact,
        antiDelete: antideleteMode !== 'off',
    }
}


function printStartupReport(data = {}) {
    const now = data.time || new Date().toLocaleTimeString();
    const platform = data.platform || os.platform();
    const mode = String(data.mode || 'public').toUpperCase();
    const commandCount = data.commandCount ?? '—';
    
    // Get database info
    const dbInfo = data.databaseInfo || getExternalDatabaseStatus();
    
    // Build database rows
    let databaseRows = [
        startupHeading('DATABASE'),
        startupRow('SQLite', data.sqliteLabel || 'ready', data.sqliteStatus || 'ready'),
        startupRow('Driver', data.sqliteDriver || 'sql.js-fallback'),
        startupRow('Schema', data.schemaVersion ? `v${data.schemaVersion}` : '—'),
        startupRow('Integrity', data.integrityLabel || 'passed', data.integrityStatus || 'passed'),
    ];
    
    // Show both remote adapters when none is configured; once configured, show only that one.
    const configuredExternal = (dbInfo.databases || []).filter((entry) => entry.configured)
    databaseRows.push(startupSeparator());
    databaseRows.push(startupHeading(
        configuredExternal.length > 0 ? 'EXTERNAL DATABASE' : 'EXTERNAL DATABASES'
    ));

    if (configuredExternal.length === 0) {
        for (const entry of dbInfo.databases || []) {
            databaseRows.push(startupRow(entry.name, 'not configured', 'not_set'));
        }
    } else {
        for (const entry of configuredExternal) {
            databaseRows.push(startupRow(
                entry.name,
                entry.connected ? 'connected' : 'unavailable — SQLite fallback',
                entry.connected ? 'connected' : 'warning'
            ));
        }
    }
    
    const lines = [
        `┌${'─'.repeat(48- 2)}┐`,
        `┃${chalk.cyan('┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓').padEnd(10 - 1)}┃`,
        `┃${chalk.white.bold('        🤖 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜 (•ˇ_ˇ•) STARTING...').padEnd(66 - 1)}┃`,
        `┃${chalk.cyan('┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛').padEnd(10 - 1)}┃`,
        `├${'─'.repeat(48 - 2)}┤`,
        startupHeading('SYSTEM'),
        startupRow('Platform', platform),
        startupRow('Node.js', data.nodeVersion || process.version),
        startupRow('Time', now),
        startupRow('Startup', data.startupTime || '—'),
        startupSeparator(),
        startupHeading('CONFIGURATION'),
        startupRow('Prefix', data.prefix ?? '.'),
        startupRow('Mode', mode, 'active'),
        startupRow('Owner', data.owner || 'configured'),
        startupRow('Commands', `${commandCount} loaded${data.aliasCount ? ` (+${data.aliasCount} aliases)` : ''}`, 'ready'),
        startupSeparator(),
        ...databaseRows,
        startupSeparator(),
        startupHeading('TOGGLES'),
        startupTogglePair('Status View', data.toggles?.autoStatusView, 'Status React', data.toggles?.autoStatusReact),
        startupTogglePair('Typing', data.toggles?.autoTyping, 'Recording', data.toggles?.autoRecording),
        startupTogglePair('Record+Type', data.toggles?.autoRecordType, 'Auto-Save', data.toggles?.autoDownload),
        startupTogglePair('Auto-React', data.toggles?.autoReact, 'Always-On', data.toggles?.alwaysOnline),
        startupTogglePair('Anti-Delete', data.toggles?.antiDelete, 'Anti-Status', data.toggles?.antideleteStatus),
        startupSeparator(),
        startupHeading('RUNTIME PROTECTION'),
        startupRow('Disk manager', data.diskManagerLabel || 'active', data.diskManagerStatus || 'active'),
        startupRow('Atomic writes', data.atomicWritesLabel || 'enabled', data.atomicWritesStatus || 'enabled'),
        startupRow('Cache limits', data.cacheLabel || 'enabled', data.cacheStatus || 'enabled'),
        startupRow('Telemetry', data.telemetryLabel || 'enabled', data.telemetryStatus || 'enabled'),
        startupRow('Shutdown', data.shutdownLabel || 'protected', data.shutdownStatus || 'active'),
        startupSeparator(),
        startupHeading('AUTHENTICATION'),
        startupRow('Session', data.sessionLabel || 'restored', data.sessionStatus || 'ready'),
        startupRow('Auth source', data.authSource || 'SQLite'),
        startupRow('Signal keys', data.signalKeysLabel || 'verified', data.signalKeysStatus || 'ready'),
        startupRow('Session Srv', data.sessionServerLabel || 'not set', data.sessionServerStatus || 'off'),
        startupSeparator(),
        startupHeading('CONNECTION'),
        startupRow('WhatsApp', data.whatsappLabel || 'connecting', data.whatsappStatus || 'connecting'),
        startupRow('Account', data.accountLabel || 'hidden', data.accountStatus),
        startupRow('Group join', data.groupJoinLabel || 'not set', data.groupJoinStatus),
        `│  ${chalk.gray('─'.repeat(49 - 4))}`,
        `│  ${chalk.gray.bold('(•ˇ_ˇ•)  FALCON XD SYSTEM REPORT SUMMARY   (•ˇ_ˇ•)')}`,
  `│  ${chalk.gray('─'.repeat(49- 4))}`,
        `┗${'━'.repeat(46)}┛`,
    ];
    
    console.log(lines.join('\n'));
    
    // Log remote adapter state without exposing connection strings.
    const configuredExternalForLog = (dbInfo.databases || []).filter((entry) => entry.configured)
    const connectedExternal = configuredExternalForLog.filter((entry) => entry.connected)
    if (connectedExternal.length > 0) {
        log(`[ DATABASE ] External database connected: ${connectedExternal.map((entry) => entry.name).join(', ')}`, 'green');
    }
    if (configuredExternalForLog.some((entry) => !entry.connected)) {
        log('[ DATABASE ] A configured external database is unavailable; using SQLite safely.', 'yellow');
    }
    if (configuredExternalForLog.length === 0) {
        log('[ DATABASE ] No external database configured (using SQLite only)', 'cyan');
    }
}

// ─── Global Flags ─────────────────────────────────────────────────────────────

global.connectDebounceTimeout = null
    
global._shutdownRequested = false
global.startupReportPrinted = false

// Use supervisor start time if available for continuous uptime tracking
global.startupStartedAt = process.env.TEDDY_START_TIME 
    ? parseInt(process.env.TEDDY_START_TIME) 
    : Date.now()

// ─── Dashboard state ──────────────────────────────────────────────────
global.botState   = 'disconnected'
global.currentSock = null
global.connectedAt = null

// ─── Multi-session manager state (Falcon-style) ─────────────────────────────
const SERVER_ID = deployConfig.SERVER_ID
// number -> session ctx { number, sock, store, processed, drain, viewOnceCache,
//   statusStore, reactQueue, reactedIds, intervals, connected, restartAttempts,
//   reconnectScheduled }
const teddySessions = new Map()
// Numbers that paired in this boot (welcome message already sent for them).
const freshlyPairedNumbers = new Set()

// ─── Paths ────────────────────────────────────────────────────────────────────

global.__CORE__ = __dirname
global.__ROOT__ = __dirname


// ─── Apply Persisted Runtime Settings ─────────────────────────────────────────
// Must run after teddyDatabase.ready — running earlier races the sql.js fallback.
async function applyPersistedRuntimeSettings() {
    try {
        await teddyDatabase.ready;
        const db = teddyDatabase;
        // Seed deployment defaults only when the corresponding SQLite setting
        // has never been explicitly saved. Commands remain authoritative later.
        const stored = db.getStoredBotSettings();
        if (!Object.prototype.hasOwnProperty.call(stored, 'mode')) {
            db.setBotMode(deployConfig.botMode);
        }
        if (!Object.prototype.hasOwnProperty.call(stored, 'antideleteMode')) {
            db.setAntideleteMode(deployConfig.antideleteMode);
        }
        // Apply every explicitly configured app.json/environment setting to
        // SQLite once. Values already changed by owner commands are preserved.
        for (const [settingKey, settingValue] of Object.entries(deployConfig.deploymentSettings || {})) {
            if (settingValue === undefined || settingValue === null || settingValue === '') continue;
            if (!Object.prototype.hasOwnProperty.call(stored, settingKey)) {
                db.setBotSetting(settingKey, settingValue);
            }
        }
        const presenceStored = Object.prototype.hasOwnProperty.call(stored, 'presencePm') ||
            Object.prototype.hasOwnProperty.call(stored, 'presenceGroup');
        if (!presenceStored) {
            const presence = require('./utils/presenceSettings');
            let initialPresence = deployConfig.statusMode;
            // Also support individual app.json flags; recordtype has priority
            // over recording, which has priority over typing.
            if (process.env.AUTO_RECORDTYPE != null && /^(1|true|yes|on)$/i.test(process.env.AUTO_RECORDTYPE)) initialPresence = 'recordtype';
            else if (process.env.AUTO_RECORDING != null && /^(1|true|yes|on)$/i.test(process.env.AUTO_RECORDING)) initialPresence = 'recording';
            else if (process.env.AUTO_TYPING != null && /^(1|true|yes|on)$/i.test(process.env.AUTO_TYPING)) initialPresence = 'typing';
            if (initialPresence !== 'off') presence.setMode(initialPresence);
        }
        // config.js is gone; every caller reads database.getBotSetting() directly.
        // Only presence flags still need mirroring (owned by presenceSettings).
        try {
          const _m = require('./utils/presenceSettings').getModes();
          teddyDatabase.setBotSetting('autoTyping', _m.pm === 'typing' || _m.group === 'typing');
          teddyDatabase.setBotSetting('autoRecording', _m.pm === 'recording' || _m.group === 'recording' || _m.pm === 'recordtype' || _m.group === 'recordtype');
          teddyDatabase.setBotSetting('autoRecordType', _m.pm === 'recordtype' || _m.group === 'recordtype');
        } catch (_) {}

        // Custom menu images stay in SQLite and are decoded by commands/general/menu.js.
    } catch (e) {
        log(`[ SETTINGS ] Could not load runtime settings: ${e.message}`, 'yellow');
    }
}

// Loaded only after database.ready in main(), since command modules may read
// database-backed settings at require-time.
let handler = null




// Retry state is stored in SQLite KV through database.js.




// ─── Cleanup Functions ────────────────────────────────────────────────────────


// Filesystem sweeps (root junk + temp/) live in utils/cleanup.js — the janitor.
// runFileSweep() is the entry point used by the 10-min schedule, the low-disk
// emergency path and the ENOSPC handler.

let diskManager = null
function runEmergencyCleanup() {
    // Anti-delete records are SQLite-backed and bounded by database maintenance.
    try { teddyDatabase.pruneAntideleteData?.() } catch (_) {}
    try { runFileSweep(null) } catch (_) {}
    try { Promise.resolve(teddyDatabase.flushBackup?.()).catch(() => {}) } catch (_) {}
}

diskManager = createDiskManager({
    root: __dirname,
    cleanup: ({ aggressive }) => {
        runEmergencyCleanup()
        log(`[ DISK ] Low storage detected; ${aggressive ? 'emergency ' : ''}cleanup completed.`, 'yellow')
    },
})
global.diskManager = diskManager


// ─── Session Helpers ──────────────────────────────────────────────────────────














// ─── Request Pairing Code ─────────────────────────────────────────────────────

// Requests a pairing code on a pairing socket and logs it for the owner.
// draxen-style (F𝗗𝗥𝗔𝗫𝗘𝗡-𝗠𝗜𝗡𝗜 main.js falconPairingSocket): ask after a short
// delay and let Baileys wait for the Noise handshake itself —
// requestPairingCode awaits connectionReady internally ("Waiting for
// ws.open alone is insufficient"). Do NOT gate on connection === 'open':
// a pairing socket can only be 'open' AFTER the code is entered on the
// phone, so waiting for 'open' first is a deadlock when the WebSocket is
// slow. The vanity code '𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜' mirrors draxen's 'DRAXENMINI' (the fork
// requires a custom code to be exactly 8 chars; it is per-number, tied
// to the phone number in the companion registration).
async function requestPairingCode(socket, number) {
    try {
        await delay(1500)
        let code = await socket.requestPairingCode(number, '𝗗𝗥𝗔𝗫𝗘𝗡𝗠𝗜𝗡𝗜')
        code = code?.match(/.{1,4}/g)?.join('-') || code
        log(chalk.black.bgCyanBright(`\n🔑 Your Pairing Code for ${number}: ${code}\n`), 'white')
        log(`\n1. Open WhatsApp → Settings → Linked Devices\n2. Tap "Link a Device"\n3. Enter the code above\n`, 'blue')
        return code
    } catch (e) {
        const msg = e?.message || String(e)
        log(`Failed to get pairing code: ${msg}`, 'red', true)
        return null
    }
}

// ─── Welcome Message ───────────────────────────────────────────────────────────
function detectPlatform() {
  if (process.env.JHP_PLATFORM) return "🚴 𝗝.𝗛.𝗣";
  if (process.env.DYNO) return '☁️ Heroku';
  if (process.env.RENDER) return '⚡ Render';
  if (process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID) return '🚉 Railway';
  if (process.env.REPLIT_SLUG || process.env.REPL_ID) return '🔵 Replit';
  if (process.env.PREFIX && process.env.PREFIX.includes('termux')) return '📱 Termux';
  if (process.env.PORTS && process.env.CYPHERX_HOST_ID) return '🌀 CypherX Platform';
  if (process.env.P_SERVER_UUID) return '🖥️ Panel';
  if (process.env.LXC) return '🐦‍⬛ Linux Container (LXC)';
  switch (os.platform()) {
    case 'win32': return '🪟 Windows';
    case 'darwin': return '🍎 macOS';
    case 'linux': return '🐧 Linux';
    default: return '❓ Unknown';
  }
}

async function sendWelcomeMessage(sock) {
    await delay(1500)
    try {
        if (!sock.user) return
        const botJid = sock.user.id.split(':')[0] + '@s.whatsapp.net'
        const connectedNumber = String(sock.user.id || '').split(':')[0].split('@')[0]
        const botName = getBotNameSync(connectedNumber)
        const channelLink = deployConfig.CHANNEL_LINK || 'https://whatsapp.com/channel/0029VbBFf4nEgGfS6bViYQ1O'
        const footer = getBotFooterSync(connectedNumber)

        const welcomeText =
`𝐖𝐄𝐋𝐂𝐎𝐌𝐄 𝐓𝐎 ${botName} 🚀

✅ sᴜᴄᴄᴇssғᴜʟʟʏ ᴄᴏɴɴᴇᴄᴛᴇᴅ!

🔢 ɴᴜᴍʙᴇʀ: ${connectedNumber}


> ғᴏʟʟᴏᴡ ᴄʜᴀɴɴᴇʟ :- ${channelLink}


${footer}`

        await sock.sendMessage(botJid, { text: welcomeText })
    } catch (e) {
        log(`Welcome message error: ${e.message}`, 'red', true)
    }
}

// ─── 408 Timeout Error Handler ────────────────────────────────────────────────
// Caller sleeps once (no double-wait). Refreshes the cached Baileys version once the retry cap is hit.

// ─── Session Integrity Check ──────────────────────────────────────────────────


// ─── .env File Watcher ────────────────────────────────────────────────────────


// ─── In-memory Message Store ──────────────────────────────────────────────────

// ─── In-Memory Message Store (LRU-bounded) ───────────────────────────────────
// Per-chat capped (TEDDY_MAX_STORED_MSGS_PER_CHAT, default 100 — the web chat UI
// at /chat renders this history), total chats capped (TEDDY_MAX_STORED_CHATS,
// default 300). An unbounded chat list made this Map grow for the process's
// whole life, which is what pushed the Heroku dyno into R14 (memory quota).
const STORE_MAX_CHATS = Math.max(50, parseInt(process.env.TEDDY_MAX_STORED_CHATS, 10) || 300)
const STORE_MAX_MSGS_PER_CHAT = Math.max(20, parseInt(process.env.TEDDY_MAX_STORED_MSGS_PER_CHAT, 10) || 100)

// Handle to the web chat UI (utils/webChat.js) — set when the keep-alive
// server boots; fed with messages + presence for search/typing indicators.
let webChatHandle = null

// ─── Deduplication ────────────────────────────────────────────────────────────


// ─── Memory Watchdog (silent — console log only, no DMs) ─────────────────────
// Heroku hobby dynos die at 512MB (R14). When RSS gets close, drop the oldest
// stored chats and try a GC so the bot trims itself before it gets killed.
const MEMORY_WATCHDOG_INTERVAL_MS = 5 * 60 * 1000
const MEMORY_WARN_RSS_MB = Math.max(128, parseInt(process.env.TEDDY_RSS_WARN_MB, 10) || 440)

function memoryWatchdog() {
    try {
        const rssMB = process.memoryUsage().rss / (1024 * 1024)
        if (rssMB < MEMORY_WARN_RSS_MB) return
        let freed = 0
        let remain = 0
        for (const sess of teddySessions.values()) {
            const before = sess.store.messages.size
            sess.store.evictOldestChats(Math.floor(sess.store.maxChats / 2))
            freed += before - sess.store.messages.size
            remain += sess.store.messages.size
        }
        if (typeof global.gc === 'function') {
            try { global.gc() } catch (_) {}
        }
        const afterMB = process.memoryUsage().rss / (1024 * 1024)
        log(`[MEM] RSS ${Math.round(rssMB)}MB ≥ ${MEMORY_WARN_RSS_MB}MB — evicted ${freed} oldest chat(s) from session stores (${remain} remain), RSS now ${Math.round(afterMB)}MB.`, 'yellow')
    } catch (error) {
        log(`[MEM] Watchdog error: ${error.message}`, 'red', true)
    }
}
setInterval(() => memoryWatchdog(), MEMORY_WATCHDOG_INTERVAL_MS)




// ─── Get External Database Status ──────────────────────────────────────────

function getExternalDatabaseStatus() {
    const postgres = pgAdapter.getStatus?.() || {}
    const mongo = mongoAdapter.getStatus?.() || {}
    const databases = [
        {
            name: 'PostgreSQL',
            configured: Boolean(postgres.configured || String(process.env.DATABASE_URL || '').trim()),
            connected: postgres.available === true,
            error: postgres.lastError ? 'connection unavailable' : null,
        },
        {
            name: 'MongoDB',
            configured: Boolean(mongo.configured || String(process.env.MONGODB_URI || process.env.MONGO_URL || '').trim()),
            connected: mongo.available === true,
            error: mongo.lastError ? 'connection unavailable' : null,
        },
    ]

    return {
        configured: databases.some((entry) => entry.configured),
        connected: databases.some((entry) => entry.connected),
        databases,
    }
}
// ─── Suppressed Logger ────────────────────────────────────────────────────────

const NOISE_PATTERNS = [
    'closing session', 'sessionentry', 'prekey bundle', 'pendingprekey',
    '_chains', 'registrationid', 'currentratchet', 'chainkey', 'ratchet',
    'signal protocol', 'ephemeralkeypair', 'indexinfo', 'basekey', 'ratchetkey', '(node:33) Warning:', '(node:33)','WARNING:','SECURITY',
]

function suppressedLogger() {
    const logger = pino({ level: 'silent' })
    logger.info = (...args) => {
        const msg = args.map(a => typeof a === 'string' ? a : JSON.stringify(a)).join(' ').toLowerCase()
        if (!NOISE_PATTERNS.some(p => msg.includes(p))) pino({ level: 'info' }).info(...args)
    }
    logger.debug = () => {}
    logger.trace = () => {}
    return logger
}

// ─── System JID Filter ────────────────────────────────────────────────────────

const isSystemJid = (jid) => !jid ||
    jid.includes('@broadcast') ||
    jid.includes('status.broadcast') ||
    jid.includes('@newsletter')


// ─── Start Bot (Main Socket) ──────────────────────────────────────────────────

// ─── Baileys Version Cache ────────────────────────────────────────────────────
// Fetched once, re-fetched at most every 6 hours (Falcon fork pattern).
// The BOT socket always uses the bundled fork version below; the fetched
// version is only used by the pairing socket.
const TEDDY_BUNDLED_WA_VERSION = [2, 3000, 1054670094]
const BAILEYS_VERSION_CACHE_TTL_MS = 6 * 60 * 60 * 1000
let _baileysVersionCache = null
let _baileysVersionCacheAt = 0
async function getBaileysVersion() {
    if (_baileysVersionCache && (Date.now() - _baileysVersionCacheAt) < BAILEYS_VERSION_CACHE_TTL_MS) return _baileysVersionCache
    try {
        const result = await fetchLatestBaileysVersion()
        _baileysVersionCache = result.version
        _baileysVersionCacheAt = Date.now()
    } catch (e) {
        // Fallback to a known-good version if GitHub is unreachable.
        _baileysVersionCache = [2, 3000, 1023507977]
        _baileysVersionCacheAt = Date.now()
        log(`[ VERSION ] fetchLatestBaileysVersion failed (${e.message}). Using fallback version.`, 'yellow')
    }
    return _baileysVersionCache
}


// ─── Auto-Restart (Falcon-style, commits 67c48a74 + c784be35) ─────────────────
// Owns reconnects for one session's socket. 403-PARK: 3 consecutive 403s →
// the number is parked for the boot (socket cleaned, session kept in
// MongoDB, retried next boot). 401-COOLDOWN: strike 1 reconnects, strike 2+
// pauses 5 minutes. 408 unregistered → session removed so it can re-pair.
// Everything else: claim-checked reconnect with backoff. The session is
// NEVER cleared here — a bad reconnect loop must not log a number out.
const forbiddenStrikes = new Map()   // number -> consecutive 403 count
const cooldownStrikes = new Map()    // number -> consecutive 401 count

function setupAutoRestart(sock, number, session) {
    const sanitizedNumber = String(number).replace(/\D/g, '')
    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect } = update
        if (connection === 'open') {
            forbiddenStrikes.delete(sanitizedNumber)
            cooldownStrikes.delete(sanitizedNumber)
            session.restartAttempts = 0
            return
        }
        if (connection !== 'close') return
        if (global._shutdownRequested) return
        // The socket is closed: it is NOT live, whatever the reason
        // (401, 440, 408, 500, ...). Clear the live flags HERE — the
        // 401 and generic-reconnect paths below only schedule a
        // reconnect and never cleared them, so a number whose socket
        // died kept reporting connected=true forever and /code
        // refused every retry with "already connected". The reconnect
        // below re-marks the number live on the next open.
        markDead(sanitizedNumber, sock)
        session.connected = false
        session.sock = null

        const statusCode = lastDisconnect?.error?.output?.statusCode
        const reason = String(lastDisconnect?.error?.message || lastDisconnect?.error?.output?.payload?.message || '').toLowerCase()
        const isConflict401 = statusCode === 401 && reason.includes('conflict')
        console.log(`[disconnect] ${maskNumber(sanitizedNumber)} code=${statusCode} reason="${lastDisconnect?.error?.message || 'none'}" at=${new Date().toISOString()}`)

        // ── 403-PARK ──
        if (statusCode === 403) {
            const strikes = (forbiddenStrikes.get(sanitizedNumber) || 0) + 1
            forbiddenStrikes.set(sanitizedNumber, strikes)
            log(`[ 403-PARK ] ${maskNumber(sanitizedNumber)} refused by WhatsApp (403) — strike ${strikes}/3.`, 'yellow')
            if (strikes >= 3) {
                log(`[ 403-PARK ] ${maskNumber(sanitizedNumber)} PARKED for this boot (session kept in MongoDB — re-pair or restart to retry).`, 'red')
                markDead(sanitizedNumber)
                session.connected = false
                session.sock = null
                try { sock.ev?.removeAllListeners?.() } catch (_) {}
                try { sock.ws?.close?.() } catch (_) {}
                try { sock.end?.() } catch (_) {}
                if (global.currentSock === sock) global.currentSock = null
                return
            }
            await delay(10000)
            return reconnectSession()
        }

        // ── 401: logged out vs conflict ──
        if (statusCode === 401 && !isConflict401) {
            const strikes = (cooldownStrikes.get(sanitizedNumber) || 0) + 1
            cooldownStrikes.set(sanitizedNumber, strikes)
            if (strikes >= 2) {
                log(`[ 401-COOLDOWN ] ${maskNumber(sanitizedNumber)} 401 × ${strikes} — pausing 5 minutes (auth preserved).`, 'yellow')
                session.reconnectScheduled = true
                setTimeout(() => {
                    session.reconnectScheduled = false
                    cooldownStrikes.delete(sanitizedNumber)
                    void reconnectSession()
                }, 5 * 60 * 1000).unref?.()
                return
            }
            log(`[ 401 ] ${maskNumber(sanitizedNumber)} 401 (strike ${strikes}) — reconnecting.`, 'yellow')
            return reconnectSession()
        }

        // ── 408 unregistered ──
        if (statusCode === 408 && /unregistered|logged out/i.test(reason)) {
            log(`[ 408 ] ${maskNumber(sanitizedNumber)} unregistered — removing from MongoDB so it can re-pair.`, 'yellow')
            try { await resetNumber(sanitizedNumber) } catch (_) {}
            markDead(sanitizedNumber)
            session.connected = false
            return
        }

        // ── Generic reconnect (409/440 conflict, 500, 503, timeout, ...) ──
        return reconnectSession()

        async function reconnectSession() {
            if (global._shutdownRequested) return
            if (session.reconnectScheduled) return
            session.reconnectScheduled = true
            session.restartAttempts = (session.restartAttempts || 0) + 1
            const waitMs = Math.min(10000 * session.restartAttempts, 60000)
            log(`[ RECONNECT ] ${maskNumber(sanitizedNumber)} reconnecting in ${Math.round(waitMs / 1000)}s (attempt ${session.restartAttempts})...`, 'yellow')
            await delay(waitMs)
            session.reconnectScheduled = false
            if (global._shutdownRequested) return
            let claimed = false
            try {
                claimed = await claimNumberForServer(sanitizedNumber, SERVER_ID)
            } catch (claimErr) {
                log(`[ RECONNECT ] ${maskNumber(sanitizedNumber)} claim check failed (${claimErr.message}) — not restarting here.`, 'yellow')
                return
            }
            if (!claimed) {
                log(`[ RECONNECT ] ${maskNumber(sanitizedNumber)} is claimed by another server — not restarting here.`, 'yellow')
                markDead(sanitizedNumber)
                session.connected = false
                return
            }
            try {
                await startTeddySession(sanitizedNumber)
            } catch (err) {
                log(`[ RECONNECT ] ${maskNumber(sanitizedNumber)} restart failed: ${err?.message || err}`, 'yellow')
            }
        }
    })
}

// ─── Pairing Socket (Falcon/Ghost pattern) ────────────────────────────────────
// macOS pairing socket → on open: saveCreds, close, 2s wait → Android bot
// socket on the bundled fork WA version (startTeddySession). The code is
// requested with retries (515 = socket not ready yet) and printed to the
// console + stored for the /pair-status route; the QR data URL is exposed
// on global.pairingQRDataURL for the pair page.
//
// SINGLE-FLIGHT + NO SELF-RESPAWN (440-loop fix, 2026-11-24): at most ONE
// pairing attempt per number at a time — two pairing sockets with the same
// creds make WhatsApp 440 one of them — and a pairing socket NEVER restarts
// itself after it closed deliberately following a successful open. The old
// close handler retried on EVERY non-401 close, including the deliberate
// close after open, so a pairing socket respawned every ~5s forever, each
// one 440-ing the live bot socket. A registered number NEVER enters pairing.
const pairingInFlight = new Map() // number -> Promise<socket|null>
const pairingAttempts = new Map() // number -> pairing socket attempts this round

async function startPairingSocket(number) {
    const sanitizedNumber = String(number).replace(/\D/g, '')
    const existing = pairingInFlight.get(sanitizedNumber)
    if (existing) {
        log(`[ PAIRING ] Pairing already in progress for ${maskNumber(sanitizedNumber)} — reusing it.`, 'yellow')
        return existing
    }
    const attempt = _startPairingSocket(sanitizedNumber).finally(() => {
        if (pairingInFlight.get(sanitizedNumber) === attempt) pairingInFlight.delete(sanitizedNumber)
    })
    pairingInFlight.set(sanitizedNumber, attempt)
    return attempt
}

async function _startPairingSocket(sanitizedNumber) {
    log(`[ PAIRING ] Starting pairing socket for ${maskNumber(sanitizedNumber)} (macOS/Chrome)...`, 'cyan')
    const authState = await useMongoDBAuthState(sanitizedNumber)
    const { state, saveCreds } = authState
    // A number with registered creds must NEVER enter pairing — the bot
    // socket owns it. Pairing + bot sockets with the same identity = 440.
    if (state?.creds?.registered) {
        log(`[ PAIRING ] ${maskNumber(sanitizedNumber)} already has registered creds — starting the bot socket instead.`, 'yellow')
        return startTeddySession(sanitizedNumber)
    }
    // Falcon parity: the fork's BUNDLED version [2,3000,1054670094], NOT the
    // live latest — Falcon's comment: fetching the live latest makes
    // WhatsApp withhold view-once media from companions (stub).
    const version = TEDDY_BUNDLED_WA_VERSION
    const pairingSock = makeWASocket({
        version,
        logger: pino({ level: 'silent' }),
        printQRInTerminal: false,
        browser: Browsers.macOS('Chrome'),
        auth: {
            creds: state.creds,
            keys: makeCacheableSignalKeyStore(state.keys, pino({ level: 'fatal' }).child({ level: 'fatal' })),
        },
        shouldSyncHistoryMessage: () => false,
        syncFullHistory: false,
        markOnlineOnConnect: true,
        generateHighQualityLinkPreview: false,
        connectTimeoutMs: 60000,
        defaultQueryTimeoutMs: 60000,
        keepAliveIntervalMs: 10000,
        emitOwnEvents: true,
    })
    let opened = false
    let closedByUs = false
    pairingSock.ev.on('creds.update', saveCreds)
    pairingSock.ev.on('connection.update', async (update) => {
        const { connection, qr, lastDisconnect } = update
        if (qr) {
            try {
                global.pairingQRDataURL = await QRCode.toDataURL(qr)
            } catch (_) {}
        }
        if (connection === 'open') {
            opened = true
            pairingAttempts.delete(sanitizedNumber)
            log(`[ PAIRING ] ${maskNumber(sanitizedNumber)} pairing socket open — saving creds, closing, starting bot socket in 2s.`, 'green')
            try { await saveCreds() } catch (_) {}
            closedByUs = true
            try { pairingSock.end() } catch (_) {}
            try { pairingSock.ws?.close?.() } catch (_) {}
            await delay(2000)
            if (!global._shutdownRequested) return startTeddySession(sanitizedNumber)
        }
        if (connection === 'close') {
            const statusCode = lastDisconnect?.error?.output?.statusCode
            // Deliberate close after a successful open is NOT a failure —
            // the bot socket is starting. Never respawn a pairing socket
            // here; that was the 440 loop.
            if (closedByUs || opened) {
                log(`[ PAIRING ] Pairing socket for ${maskNumber(sanitizedNumber)} closed after open (code ${statusCode}) — bot socket takes over, no retry.`, 'cyan')
                return
            }
            log(`[ PAIRING ] Pairing socket for ${maskNumber(sanitizedNumber)} closed before open (code ${statusCode}).`, 'yellow')
            if (statusCode === 401) {
                log(`[ PAIRING ] ${maskNumber(sanitizedNumber)} pairing failed with 401 — re-pair from the /pair page.`, 'red')
                return
            }
            // Genuine transient close before open (408/428/515/516):
            // Falcon recreates the socket up to 5 attempts, 3s apart.
            const tries = (pairingAttempts.get(sanitizedNumber) || 0) + 1
            pairingAttempts.set(sanitizedNumber, tries)
            if (tries < 5 && [408, 428, 515, 516].indexOf(statusCode) !== -1) {
                log(`[ PAIRING ] Pairing socket for ${maskNumber(sanitizedNumber)} dropped (${statusCode}), retry ${tries + 1}/5...`, 'yellow')
                await delay(3000)
                if (global._shutdownRequested) return
                try {
                    const fresh = await useMongoDBAuthState(sanitizedNumber)
                    if (fresh?.state?.creds?.registered) {
                        log(`[ PAIRING ] ${maskNumber(sanitizedNumber)} registered meanwhile — not retrying pairing.`, 'yellow')
                        pairingAttempts.delete(sanitizedNumber)
                        return startTeddySession(sanitizedNumber)
                    }
                } catch (_) {}
                pairingInFlight.delete(sanitizedNumber)
                return startPairingSocket(sanitizedNumber)
            }
            pairingAttempts.delete(sanitizedNumber)
            log(`[ PAIRING ] ${maskNumber(sanitizedNumber)} pairing socket retry limit reached — re-pair from the /pair page.`, 'yellow')
        }
    })
    // Request the pairing code once — Falcon asks once after a short delay;
    // Baileys waits for the Noise handshake itself (connectionReady).
    const code = await requestPairingCode(pairingSock, sanitizedNumber)
    if (code) global[`pairingCode_${sanitizedNumber}`] = code
    return pairingSock
}

// ─── Boot Reconnect (Falcon c784be35) ─────────────────────────────────────────
// Waits for Mongoose to be ready (30s poll), then starts every number this
// server owns (2 workers, 2s stagger). Retried up to 5 times on failure.
async function waitForMongooseReady(timeoutMs = 30000) {
    const start = Date.now()
    while (Date.now() - start < timeoutMs) {
        try {
            const mongoose = require('mongoose')
            if (mongoose.connection?.readyState === 1) return true
        } catch (_) {}
        await delay(1000)
    }
    return false
}

let _bootReconnectAttempts = 0
async function scheduleBootReconnectRetry() {
    if (_bootReconnectAttempts >= 5) {
        log('[ BOOT ] Boot reconnect retry limit reached (5). Numbers can still pair via /pair.', 'red')
        return
    }
    _bootReconnectAttempts++
    log(`[ BOOT ] Scheduling boot reconnect retry ${_bootReconnectAttempts}/5 in 30s...`, 'yellow')
    setTimeout(() => { void autoReconnectFromMongoDB() }, 30000).unref?.()
}

async function autoReconnectFromMongoDB() {
    let numbers = []
    try {
        numbers = await getNumbersForServer(SERVER_ID)
    } catch (err) {
        log(`[ BOOT ] Could not load numbers from MongoDB: ${err.message}`, 'red')
        return scheduleBootReconnectRetry()
    }
    if (!numbers.length) {
        log('[ BOOT ] No numbers claimed by this server yet — pair one at /pair.', 'cyan')
        return
    }
    log(`[ BOOT ] Reconnecting ${numbers.length} number(s) for server ${SERVER_ID}...`, 'cyan')
    // 2 workers, 2s stagger (Falcon pattern — avoids a boot thundering herd).
    const queue = [...numbers]
    const workers = [0, 1].map(async (w) => {
        while (queue.length) {
            const n = queue.shift()
            await delay(w * 2000)
            try { await startTeddySession(n) } catch (err) {
                log(`[ BOOT ] Failed to start session for ${maskNumber(String(n))}: ${err?.message || err}`, 'red')
            }
        }
    })
    await Promise.all(workers)
}

async function startTeddySession(number) {
    if (global._shutdownRequested) return null
    const sanitizedNumber = String(number).replace(/\D/g, '')
    if (!sanitizedNumber) {
        log(`[ SESSION ] Refusing to start a session without a number.`, 'red', true)
        return null
    }

    // Per-session state (Falcon-style): every number keeps its own auth,
    // socket, message store, view-once cache and status state. Settings
    // (prefix, mode, owner list) stay process-wide in SQLite by design —
    // the 145 command files read that singleton directly.
    let session = teddySessions.get(sanitizedNumber)
    if (!session) {
        session = {
            number: sanitizedNumber,
            sock: null,
            store: createMessageStore({ maxPerChat: STORE_MAX_MSGS_PER_CHAT, maxChats: STORE_MAX_CHATS }),
            processed: new Set(),
            drain: createReplayDrain(),
            viewOnceCache: new Map(),
            statusStore: new Map(),
            viewedStatusIds: new Set(),
            reactQueue: [],
            reactQueueRunning: false,
            reactedIds: new Set(),
            intervals: [],
            connected: false,
            welcomeSent: false,
            restartAttempts: 0,
            reconnectScheduled: false,
        }
        session.intervals.push(setInterval(() => session.processed.clear(), 5 * 60 * 1000))
        teddySessions.set(sanitizedNumber, session)
    }

    // A reconnect must not leave this number's previous socket alive.
    const previousSock = session.sock || activeSockets.get(sanitizedNumber)
    if (previousSock) {
        session.sock = null
        try { previousSock.ev?.removeAllListeners?.() } catch (_) {}
        try { previousSock.ws?.close?.() } catch (_) {}
        try { previousSock.end?.(new Error('replaced by reconnect')) } catch (_) {}
        await delay(250)
    }

    // Auth: MongoDB creds backup with a local file cache (lib/mongoAuthState).
    // No creds anywhere → pair instead of connecting.
    const hasUsableCreds = (creds) => !!(creds && typeof creds === 'object' && (
        creds.noiseKey || creds.signedIdentityKey || creds.registrationId || creds.registered === true
    ))
    const authState = await useMongoDBAuthState(sanitizedNumber)
    if (!hasUsableCreds(authState.state?.creds)) {
        log(`[ SESSION ] No auth for ${maskNumber(sanitizedNumber)} — opening the pairing socket.`, 'yellow')
        return startPairingSocket(sanitizedNumber)
    }
    const { state, saveCreds } = authState
    log(`[ AUTH ] MongoDB auth active for ${maskNumber(sanitizedNumber)} (${authState.migrated ? 'restored from MongoDB' : 'local cache'}).`, 'cyan')
    const msgRetryCounterCache = new NodeCache()

    const sock = makeWASocket({
        version: TEDDY_BUNDLED_WA_VERSION,
        logger: pino({ level: 'silent' }),
        printQRInTerminal: false,
        browser: Browsers.androidPhone('Chrome'),
        auth: {
            creds: state.creds,
            keys: makeCacheableSignalKeyStore(state.keys, pino({ level: 'fatal' }).child({ level: 'fatal' }))
        },
        // Default: connect offline-marked so phone notifications keep working. Opt in with TEDDY_STAY_ONLINE=true.
        markOnlineOnConnect: (() => {
            if (String(process.env.TEDDY_STAY_ONLINE || '').trim().toLowerCase() === 'true') return true;
            return false;
        })(),
        generateHighQualityLinkPreview: false,
        // Falcon parity + memory safety for 50 sessions: no full-history sync.
        syncFullHistory: false,
        downloadHistory: false,
        fireInitQueries: false,
        msgRetryCounterCache,
        // Extra breathing room before a 408 fires on slower VPS/network conditions.
        connectTimeoutMs: 60000,
        keepAliveIntervalMs: 20000,
        getMessage: async (key) => {
            // LID-based DMs store remoteJid as @lid — try both JID forms.
            const primaryJid = key.remoteJid?.endsWith('@lid')
                ? key.remoteJid
                : jidNormalizedUser(key.remoteJid)
            let stored = await session.store.loadMessage(primaryJid, key.id)
            if (!stored?.message && key.remoteJidAlt) {
                stored = await session.store.loadMessage(key.remoteJidAlt, key.id)
            }
            if (stored?.message) return stored.message
            // Durable fallback: the antidelete store (SQLite, mirrored to
            // MongoDB and restored on boot) keeps messages across restarts.
            // Without it Baileys cannot decrypt edits of pre-restart
            // messages (it needs the original's messageSecret) and drops
            // them silently, so .antiedit never fires.
            try {
                const antidelete = require('./commands/owner/antidelete')
                const entry = antidelete.getStoredEntry?.(primaryJid, key.id)
                    || (key.remoteJidAlt ? antidelete.getStoredEntry?.(key.remoteJidAlt, key.id) : null)
                if (entry?.inner) return entry.inner
            } catch (_) {}
            return ''
        }
    })

    session.store.bind(sock.ev)
    // Web chat UI: index every message (in + out) for search, and keep the
    // phonebook (number → WhatsApp name) fresh.
    // Web chat UI: LID ↔ PN identity mapping (one person, two addresses).
    // Web chat UI: saved contact names (what the phone shows), not profile names.
    const onContacts = (list) => { try { webChatHandle?.handleContacts?.(list, 'event') } catch (_) {} }
    sock.ev.on('contacts.upsert', onContacts)
    sock.ev.on('messaging-history.set', (payload) => {
        try { webChatHandle?.handleHistorySync?.(payload) } catch (_) {}
    })
    sock.ev.on('contacts.update', onContacts)
    sock.ev.on('lid-mapping.update', (mapping) => {
        try { webChatHandle?.handleLidMapping?.(mapping) } catch (_) {}
    })
    // Web chat UI: message status ticks, reactions and group read receipts.
    sock.ev.on('messages.update', (updates) => {
        try { webChatHandle?.handleMessageUpdate?.(updates) } catch (_) {}
    })
    // Web chat UI: delete-for-everyone arriving from the bookkeeping event.
    sock.ev.on('messages.delete', (payload) => {
        try { webChatHandle?.handleMessagesDelete?.(payload) } catch (_) {}
    })
    sock.ev.on('messages.reaction', (reactions) => {
        try { webChatHandle?.handleReactions?.(reactions) } catch (_) {}
    })
    sock.ev.on('message-receipt.update', (receipts) => {
        try { webChatHandle?.handleReceiptUpdate?.(receipts) } catch (_) {}
    })
    for (const ev of ['chats.upsert', 'chats.update']) {
        sock.ev.on(ev, (list) => { try { webChatHandle?.handleChats?.(list, ev) } catch (_) {} })
    }
    sock.ev.on('chats.set', ({ chats } = {}) => { try { webChatHandle?.handleChats?.(chats, 'chats.set') } catch (_) {} })
    sock.ev.on('call', (calls) => {
        for (const c of calls || []) {
            try { webChatHandle?.logCall?.(c) } catch (_) {}
        }
    })
    sock.ev.on('messages.upsert', ({ messages }) => {
        for (const m of messages || []) {
            try { webChatHandle?.logMessage?.(m) } catch (_) {}
        }
    })
    sock.botStore = session.store
    sock.viewOnceCache = session.viewOnceCache
    sock.statusStore = session.statusStore
    session.sock = sock
    activeSockets.set(sanitizedNumber, sock)
    socketCreationTime.set(sanitizedNumber, Date.now())
    if (!global.currentSock) global.currentSock = sock

    // Stealth mode: silences presence updates + read receipts when enabled.
    try { require('./utils/stealthMode').applyToSocket(sock) } catch (_) {}

    // ── Connection Updates ──────────────────────────────────────────────────────
    // Reconnects are owned by setupAutoRestart (403-park / 401-cooldown /
    // claim-checked reconnect). This listener only handles the open branch.
    setupAutoRestart(sock, sanitizedNumber, session)
    sock.ev.on('connection.update', async (update) => {
        const { connection } = update
        if (connection !== 'open') return

        session.connected = true
        markLive(sanitizedNumber, sock)
        global.botState = 'connected'
        global.teddyLoggedOut = false
        if (!global.connectedAt) global.connectedAt = Date.now()
        // Drop stale replay traffic briefly after reconnect so backlog can't block live commands.
        session.drain.markConnectionOpen()
        const botNum = sock.user?.id?.split(':')[0] || 'unknown'

            // ── Owner identity ────────────────────────────────────────────
            // The paired account is the owner by definition; only claims when no owner exists.
            try {
                const pairedPn = String(sock.user?.id || '').split(':')[0].split('@')[0].replace(/\D/g, '')
                teddyDatabase.setRuntimeOwnerName(sock.user?.name || sock.user?.verifiedName || '')

                if (pairedPn) {
                    const owners = teddyDatabase.getOwners()
                    if (!owners.length) {
                        teddyDatabase.setOwners([pairedPn], 'auto')
                        log(`[ OWNER ] Claimed ${maskNumber(pairedPn)} from the paired account.`, 'green')
                    } else if (!owners.includes(pairedPn)) {
                        log(`[ OWNER ] Paired as ${maskNumber(pairedPn)} but owner is ${owners.map((o) => maskNumber(o)).join(', ')} `
                          + `(set: ${teddyDatabase.getOwnerSource() || 'unknown'}). Not changing — `
                          + `run .setownernumber ${maskNumber(pairedPn)} to update.`, 'yellow')
                    }
                }
            } catch (ownerErr) {
                log(`[ OWNER ] Could not resolve owner from the session: ${ownerErr.message}`, 'yellow')
            }

            const cmdCount = handler.getCommandCount ? handler.getCommandCount() : '?'
            const aliasCount = handler.getAliasCount ? handler.getAliasCount() : 0
            const newsletters = NEWSLETTER_JIDS;
            const groupInvites = ["GZo9vTv9gEoLav4sIfs8zu", "FEds1H28ARD3tboVdMaH7O", ""];
            global.newsletters = newsletters;
            global.groupInvites = groupInvites;

            // Resolve the startup join result before printing the report.
            let groupJoinLabel = 'Failed'
groupJoinStatus = 'warning'

if (groupInvites.length > 0) {
    const joinResults = await Promise.allSettled(
        groupInvites.map(inv => sock.groupAcceptInvite(inv))
    )

    const hasSuccess = joinResults.some(
        result => result.status === 'fulfilled'
    )

    const errors = joinResults
        .filter(result => result.status === 'rejected')
        .map(result =>
            String(
                result.reason?.message ||
                result.reason ||
                'failed'
            ).toLowerCase()
        )

    const alreadyJoined = errors.some(error =>
        error.includes('already') ||
        error.includes('conflict')
    )

    if (hasSuccess) {
        groupJoinLabel = 'Connected'
        groupJoinStatus = 'connected'
    } else if (alreadyJoined) {
        groupJoinLabel = 'Joined already'
        groupJoinStatus = 'connected'
    } else {
        groupJoinLabel = 'Failed'
        groupJoinStatus = 'warning'
    }
}
           
            if (!global.startupReportPrinted) {
                const isUpdate = process.env.TEDDY_IS_UPDATE === 'true';
                if (isUpdate) {
                    log('[ SYSTEM ] Bot respawned successfully after update.', 'green');
                    global.startupReportPrinted = true;
                } else {
                    const databaseHealth = teddyDatabase.getDatabaseHealth()
                    const postgres = pgAdapter.getStatus()
                    const mongo = mongoAdapter.getStatus()
                    const mode = teddyDatabase.getBotMode?.() || 'public'
                    const diskReport = diskManager?.getStatus?.() || {}
                    const toggles = getStartupToggleState()
                    const owner = Array.isArray(teddyDatabase.getOwnerNames())
                        ? teddyDatabase.getOwnerNames()[0]
                        : (teddyDatabase.getOwnerNames() || 'configured')
                    const startupSeconds = ((Date.now() - global.startupStartedAt) / 1000).toFixed(2)

                    const _startupData = ({
                        version: teddyDatabase.VERSION,
                        platform: os.platform(),
                        nodeVersion: process.version,
                        prefix: teddyDatabase.getBotSetting('prefix') === '' ? 'none' : (teddyDatabase.getBotSetting('prefix') || '.'),
                        mode,
                        owner,
                        commandCount: cmdCount,
                        aliasCount,
                        startupTime: `${startupSeconds}s`,
                        sqliteLabel: databaseHealth.ok ? 'ready' : 'degraded',
                        sqliteStatus: databaseHealth.ok ? 'ready' : 'warning',
                        sqliteDriver: databaseHealth.driver || 'unknown',
                        schemaVersion: databaseHealth.schemaVersion,
                        integrityLabel: databaseHealth.lastIntegrityCheck?.ok === false
                            ? 'failed'
                            : 'passed',
                        integrityStatus: databaseHealth.lastIntegrityCheck?.ok === false
                            ? 'failed'
                            : 'passed',
                        postgres,
                        mongo,
                        toggles,
                        diskManagerLabel: diskReport.low ? 'low storage' : 'active',
                        diskManagerStatus: diskReport.low ? 'warning' : 'active',
                        sessionLabel: 'MongoDB',
                        sessionStatus: 'ready',
                        authSource: 'MongoDB',
                        sessionServerLabel: 'MongoDB backup',
                        sessionServerStatus: 'connected',
                        signalKeysLabel: 'MongoDB creds',
                        signalKeysStatus: 'ready',
                        whatsappLabel: 'connected',
                        whatsappStatus: 'connected',
                        accountLabel: `+${String(botNum).slice(0, 3)}******${String(botNum).slice(-3)}`,
                        accountStatus: 'connected',
                        groupJoinLabel,
                        groupJoinStatus,
                        databaseInfo: getExternalDatabaseStatus(),
                    })
                    // Rainbow console theme — always this style, no theme switching.
                    printStartupReport(_startupData)
                    global.startupReportPrinted = true
                }
            }
            if (!session.welcomeSent) {
                session.welcomeSent = true
                await sendWelcomeMessage(sock)
            }
            handler.initializeAntiCall(sock)

            // Scheduled website pinger (.pinger): attach socket, load persisted targets.
            require('./utils/pinger').onBotConnected(sock)

            // Notes reminders (.mynotes remind / .note-remind): attach socket for reminder DMs.
            require('./utils/notes').onBotConnected(sock)

            // ── Auto-follow newsletters (non-blocking, lib/system.js) ──
            setImmediate(() => { falconFollowChannels(sock).catch(() => {}) })

            // Apply always-online heartbeat if enabled
            try {
                const aolMod = require('./commands/owner/alwaysonline')
                const aolSettings = aolMod.loadSettings()
                if (aolSettings.enabled) {
                    aolMod.startHeartbeat(sock)
                }
            } catch (_) {}
    })

    // ── Message Handler ────────────────────────────────────────────────────────
    sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify') return

        // Per-number bot name: every message handled from this socket
        // belongs to this number (Falcon MD pattern — the name, footer
        // and menu header resolve from this AsyncLocalStorage context).
        enterBotNumber(sanitizedNumber)

        // Cache the untouched messages.upsert payload BEFORE any other handler
        // unwraps or mutates msg.message. .vv/.vv2 later resolves contextInfo.stanzaId
        // against this exact original message and key for downloadMediaMessage().
        // The handler-level cache alone can miss messages when another pipeline
        // normalizes the message before handler.handleMessage() is called.
        try {
            const voCache = session.viewOnceCache
            for (const original of messages || []) {
                const originalId = original?.key?.id
                if (!originalId || !original?.message) continue
                voCache.set(String(originalId), original)
            }
            while (voCache.size > 500) {
                voCache.delete(voCache.keys().next().value)
            }
        } catch (cacheError) {
            console.error('[VIEWONCE RAW CACHE ERROR]', cacheError?.message || cacheError)
        }

        messages = messages.filter((msg) => !session.drain.isReplayMessage(msg))
        if (messages.length === 0) return

        // ── Status Handler ─────────────────────────────────────────────────────
        const { loadSettings, pickEmoji } = require('./database')
        const { handleAutoDownloadStatus } = require('./commands/owner/autodownloadstatus')

        // ── Reaction queue: one at a time, properly spaced (per-session) ──
        function enqueueStatusReact(job) {
            session.reactQueue.push(job)
            if (!session.reactQueueRunning) runStatusReactQueue()
        }

        async function runStatusReactQueue() {
            session.reactQueueRunning = true
            while (session.reactQueue.length) {
                const { sock, emoji, reactKey, normPart } = session.reactQueue.shift()
                try {
                    await sock.sendMessage('status@broadcast', {
                        react: { text: emoji, key: reactKey }
                    }, { statusJidList: [normPart] })
                } catch (e) {
                    log(`[ STATUS ] Auto-react FAILED for ${reactKey?.id || '?'}: ${e.message}`, 'red')
                }
                // space out reactions — 2.5–4s between each, not concurrent
                await new Promise(r => setTimeout(r, 2500 + Math.floor(Math.random() * 1500)))
            }
            session.reactQueueRunning = false
        }

        for (const msg of messages) {
            if (!msg.message || !msg.key?.id) continue
            const from = msg.key.remoteJid

            // Only process status@broadcast, skip own messages
            if (from !== 'status@broadcast' || msg.key.fromMe) continue

            // Skip protocol/system messages — not real statuses
            if (msg.message?.protocolMessage) continue
            if (msg.messageStubType) continue

            const rawPart  = msg.key.participant

            // participant may be a @lid JID; normalizeJidWithLid would fabricate a non-existent phone JID.
            const receiptPart = rawPart || msg.key.participantAlt || null
            const normPart = rawPart ? normalizeJidWithLid(rawPart) : (msg.key.participantAlt || null)

            // Skip if the status came from the bot itself (phone JID or LID).
            const partBare = receiptPart ? String(receiptPart).split(':')[0].split('@')[0] : null
            const myBares = [sock.user?.id, sock.user?.lid]
                .filter(Boolean)
                .map((id) => String(id).split(':')[0].split('@')[0])
            if (partBare && myBares.includes(partBare)) continue

            // Store status for .getsw command
            if (normPart && msg.message) {
                const existing = session.statusStore.get(normPart) || []
                existing.push(msg)
                if (existing.length > 20) existing.shift()
                session.statusStore.set(normPart, existing)
            }

            // Auto-download status before anti-delete storage
            try {
                await handleAutoDownloadStatus(sock, msg.key, msg.message)
            } catch (_) {}

            // Store status for antideletestatus (recover deleted statuses)
            try {
                const antideletestatus = require('./commands/owner/antideletestatus')
                if (antideletestatus?.storeStatusMessage) antideletestatus.storeStatusMessage(msg)
            } catch (_) {}

            try {
                const s = loadSettings()

                // Auto View — dedup FIRST by status ID alone (Falcon-style):
                // the same status can arrive with a LID or a phone participant,
                // so keying on the participant re-views it. Fire-and-forget —
                // viewing must never block the message pipeline.
                if (s.enabled && receiptPart) {
                    if (!session.viewedStatusIds.has(msg.key.id)) {
                        session.viewedStatusIds.add(msg.key.id)
                        if (session.viewedStatusIds.size > 2000) {
                            session.viewedStatusIds.delete(session.viewedStatusIds.values().next().value)
                        }
                        const readKey = {
                            remoteJid: 'status@broadcast',
                            id: msg.key.id,
                            participant: receiptPart,
                            fromMe: false,
                        }
                        sock.readMessages([readKey]).catch((viewErr) => {
                            log(`[ STATUS ] Auto-view FAILED for ${msg.key.id}: ${viewErr.message}`, 'red')
                        })
                    }
                }

                // Auto React — routed through the serialized queue
                if (s.react && receiptPart) {
                    if (!session.reactedIds.has(msg.key.id)) {
                        session.reactedIds.add(msg.key.id)
                        if (session.reactedIds.size > 500) {
                            session.reactedIds.delete(session.reactedIds.values().next().value)
                        }

                        enqueueStatusReact({
                            sock,
                            emoji: pickEmoji(s) || '💙',
                            reactKey: {
                                remoteJid:   'status@broadcast',
                                id:          msg.key.id,
                                participant: receiptPart,
                                fromMe:      false,
                            },
                            normPart: receiptPart,
                        })
                    }
                }
            } catch (e) {
                log(`[ STATUS ] Handler error: ${e.message}`, 'red')
            }
        }
        // ── End Status Handler ─────────────────────────────────────────────────

        // Route commands
        for (const msg of messages) {
            if (!msg.message || !msg.key?.id) continue
            const from = msg.key.remoteJid
            if (!from || isSystemJid(from)) continue
            if (session.processed.has(msg.key.id)) continue

            const MESSAGE_AGE_LIMIT = 5 * 60 * 1000
            if (msg.messageTimestamp && (Date.now() - msg.messageTimestamp * 1000) > MESSAGE_AGE_LIMIT) continue

            session.processed.add(msg.key.id)

            // Store message (LRU-bounded — utils/messageStore.js)
            session.store.storeMessage(from, msg)

            // Unwrap ephemeral/view-once wrappers
            if (msg.message?.ephemeralMessage) {
                msg.message = msg.message.ephemeralMessage.message
            }

            // ── Incoming message: one cheap line, no awaits (speed) ────────
            // (Was: a rainbow lolcatjs banner + 3x moment.tz + an AWAITED
            // groupMetadata fetch per message, all BEFORE the command
            // handler ran — that is what made replies slow in groups.
            // Same info, no cost: one sync log line, no network, no formatting.)
            if (msg.message) {
                try {
                    const mtype = Object.keys(msg.message)[0] || 'N/A'
                    const pushname = msg.pushName || 'N/A'
                    const body = msg.message?.conversation
                        || msg.message?.extendedTextMessage?.text
                        || msg.message?.imageMessage?.caption
                        || msg.message?.videoMessage?.caption
                        || ''
                    log(`[ MSG ] ${mtype} | ${pushname} | ${from.split('@')[0]}${body ? ` | ${String(body).slice(0, 120)}` : ''}`, 'cyan')
                } catch (_) {}
            }
            // ───────────────────────────────────────────────────────────────────

            // Auto-save status: triggered when someone replies to a status
            setImmediate(() => {
                try {
                    const saveStatusMod = require('./commands/owner/savestatus')
                    saveStatusMod.handleStatusReply(sock, msg).catch(() => {})
                } catch (_) {}
            })

            // Auto-read (.autoread): fire-and-forget, never blocks message handling.
            require('./commands/owner/autoread').readMessageIfEnabled(sock, msg).catch(() => {})

            // Handle command
            handler.handleMessage(sock, msg).catch(err => {
                if (!err.message?.includes('rate-overlimit') && !err.message?.includes('not-authorized')) {
                    log(`Message handler error: ${err.message}`, 'red', true)
                }
            })

            // Note: antilink is handled inside handler.handleMessage via Promise.allSettled
        }
    })

    // ── Credentials + Group Events ─────────────────────────────────────────────
    sock.ev.on('creds.update', async () => {
        await saveCreds()
        // First registration: record the number so the boot reconnect picks it up.
        if (!freshlyPairedNumbers.has(sanitizedNumber) && sock.user?.id) {
            freshlyPairedNumbers.add(sanitizedNumber)
            try { await addNumberToMongoDB(sanitizedNumber, SERVER_ID) } catch (_) {}
        }
    })

    // ── Presence Tracker ───────────────────────────────────────────────────────
    if (!global.presenceStore) global.presenceStore = {}

    sock.ev.on('presence.update', ({ id, presences }) => {
        try { webChatHandle?.handlePresenceUpdate?.(id, presences) } catch (_) {}
        try {
            for (const [jid, data] of Object.entries(presences)) {
                global.presenceStore[jid] = {
                    status: data.lastKnownPresence || 'unavailable',
                    lastSeen: data.lastSeen || null,
                    updatedAt: Date.now()
                }
                try {
                    teddyDatabase.recordRuntimeTelemetry('presence', jid, {
                        chatId: id,
                        status: data.lastKnownPresence || 'unavailable',
                    })
                } catch (_) {}
            }
        } catch (e) {
            log(`[Presence] update error: ${e.message}`, 'yellow')
        }
    })

    sock.ev.on('group-participants.update', async (update) => {
        // Welcome/goodbye messages use this number's own bot name.
        enterBotNumber(sanitizedNumber)
        try { await handler.handleGroupUpdate(sock, update) } catch (e) {
            log(`Group update error: ${e.message}`, 'red', true)
        }
    })

    // ── Forward status replies sent by the connected account to the owner ───────
    // Kept separate from the normal incoming-message pipeline because these
    // replies have key.fromMe=true and may be skipped by ordinary handlers.
    sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify') return;
        const statusReplyMod = require('./commands/owner/savestatus');
        for (const msg of messages || []) {
            if (!msg?.key?.fromMe || !msg?.message) continue;
            await statusReplyMod.handleOutgoingStatusReply(sock, msg).catch(() => {});
        }
    });

    // ── Newsletter Auto-React ───────────────────────────────────────────────────
    const _newsletterEmojis = ['❤️','💛','👍','💜','😮','🤍','💙'];
    sock.ev.on('messages.upsert', async (mek) => {
        try {
            const msg = mek.messages[0];
            if (!msg?.message || !msg?.key?.server_id) return;
            if (!NEWSLETTER_JIDS.includes(msg.key.remoteJid)) return;
            const emoji = _newsletterEmojis[Math.floor(Math.random() * _newsletterEmojis.length)];
            await sock.newsletterReactMessage(msg.key.remoteJid, msg.key.server_id.toString(), emoji);
        } catch {}
    })

    // ── Background Cleanup Intervals ───────────────────────────────────────────

    // File cleanup — janitor: root junk + temp/ sweep, every 10 minutes
    startScheduledCleanups(sock)

    return sock
}

// ─── Main Login Flow ──────────────────────────────────────────────────────────

async function main() {
    await teddyDatabase.ready
    // Remote rows are partitioned by bot_id. Multi-session: the partition is
    // the SERVER_ID (one server = one data space), unless PN/OWNER_NUMBER
    // explicitly overrides it — the old SESSION_ID hash partition is gone.
    const explicitBotIdSource = process.env.PN || process.env.TEDDY_PN ||
        process.env.TEDDY_BOT_ID || process.env.BOT_ID || process.env.OWNER_NUMBER
    const configuredBotId = explicitBotIdSource
        ? pgAdapter.buildBotId(explicitBotIdSource)
        : `teddy-ultra-main-${SERVER_ID}`
    const botIdSource = explicitBotIdSource || SERVER_ID
    global.__BOT_ID_SOURCE__ = botIdSource || null
    pgAdapter.setBotId(configuredBotId)
    mongoAdapter.setBotId(configuredBotId)
    log(`[ BOT ID ] Multi-session partition: bot_id="${maskBotId(configuredBotId)}" (SERVER_ID=${SERVER_ID}).`, 'cyan')

    const [pgStatus, mongoStatus] = await Promise.all([
        pgAdapter.init(),
        mongoAdapter.init(),
    ])
    if (pgStatus.available) {
        const restored = await teddyDatabase.restoreFromPostgres()
        if (restored.restored > 0) {
            log(`[ PG ] Restored ${restored.restored} missing local database records.`, 'green')
        }
    }
    if (mongoStatus.available) {
        const restored = await teddyDatabase.restoreFromMongo()
        if (restored.restored > 0) {
            log(`[ MONGO ] Restored ${restored.restored} missing local database records.`, 'green')
        }
    }

    // Pull first, then push — anything changed while the remote was unreachable gets backfilled. All mirror writes are upserts.
    if (pgStatus.available || mongoStatus.available) {
        try {
            const pushed = teddyDatabase.backfillRemote()
            if (pushed.pushed > 0) {
                log(`[ SYNC ] Backfilled ${pushed.pushed} records to the remote mirror.`, 'cyan')
            }
        } catch (e) {
            log(`[ SYNC ] Backfill skipped: ${e.message}`, 'yellow')
        }
    }

    await applyPersistedRuntimeSettings()
    if (!handler) handler = require('./handler')
    diskManager.start()

    // ── MongoDB session layer (Falcon-style) ──
    // No login menu, no SESSION_ID: a fresh server runs the pair page until
    // numbers pair; claimed numbers reconnect automatically on every boot.
    await connectdb()
    const mongoReady = await waitForMongooseReady(30000)
    if (!mongoReady) {
        log('[ BOOT ] MongoDB did not become ready in 30s — numbers can still pair via /pair, and the boot reconnect will retry.', 'yellow')
        scheduleBootReconnectRetry()
    } else {
        await autoReconnectFromMongoDB()
    }

    // ── Memory guard + [MEM] log ──
    startMemguard()
    setInterval(() => {
        const m = process.memoryUsage()
        log(`[MEM] rss=${Math.round(m.rss / 1048576)}MB heap=${Math.round(m.heapUsed / 1048576)}MB arrayBuffers=${Math.round((m.arrayBuffers || 0) / 1048576)}MB sessions=${liveCount()}`, 'cyan')
    }, 5 * 60 * 1000).unref?.()

    log(`[ BOOT ] FALCON-XD ready — server ${SERVER_ID}. Pair numbers at /pair.`, 'green')
}

// ─── Keep-Alive HTTP Server ────────────────────────────────────────────────────

function startKeepAliveServer() {
    const express   = require('express');
    const http      = require('http');
    const app       = express();
    const START_TIME = Date.now();

    // Read-only status dashboard — server-rendered, no client JS, auto-refreshes.
    // Root serves the pair page, Falcon-style: opening the server URL lands
    // straight on pairing (the old dashboard lived here before).
    app.get('/', (req, res) => res.redirect('/pair'))

    app.get('/health', (req, res) => res.status(200).send('OK'));

    // Admin-gated routes: ADMIN_KEY unset → 503 (Falcon pattern).
    const requireAdmin = (req, res, next) => {
        if (!deployConfig.ADMIN_KEY) return res.status(503).json({ ok: false, error: 'admin disabled: ADMIN_KEY is not set' })
        if (req.query.key !== deployConfig.ADMIN_KEY && req.headers['x-admin-key'] !== deployConfig.ADMIN_KEY) {
            return res.status(403).json({ ok: false, error: 'forbidden' })
        }
        next()
    }

    // ── Multi-session pairing routes (Falcon-style) ──
    app.get('/pair', (req, res) => res.sendFile(path.join(__dirname, 'pair.html')))
    app.get('/ping', (req, res) => res.json({ status: 'active', activeSessions: liveCount(), server: SERVER_ID }))
    app.get('/status', requireAdmin, (req, res) => res.json({ status: global.botState || 'unknown', activeSessions: liveCount(), numbers: [...liveNumbers], server: SERVER_ID }))
    app.get('/active', requireAdmin, (req, res) => res.json({ ok: true, active: [...liveNumbers], count: liveCount(), server: SERVER_ID }))
    app.get('/pair-status', (req, res) => {
        const number = String(req.query.number || '').replace(/\D/g, '')
        if (!number) return res.status(400).json({ ok: false, error: 'number is required' })
        const session = teddySessions.get(number)
        res.json({
            ok: true,
            number,
            connected: !!session?.connected,
            pairingCode: global[`pairingCode_${number}`] || null,
            qr: global.pairingQRDataURL || null,
        })
    })
    app.get('/code', async (req, res) => {
        // Falcon-style: PUBLIC + force-reset is the DEFAULT. Anyone who knows
        // this server URL can log out a number by requesting a code for it.
        const number = String(req.query.number || '').replace(/\D/g, '')
        if (!number || number.length < 7) return res.status(400).json({ ok: false, error: 'valid number is required (?number=<digits>)' })
        // Claim check: refuse when another server owns the number.
        let claimed = false
        try { claimed = await claimNumberForServer(number, SERVER_ID) } catch (_) {}
        if (!claimed) {
            let known = false
            try { known = (await getAllNumbersFromMongoDB()).includes(number) } catch (_) {}
            if (known) return res.status(409).json({ ok: false, error: `number is owned by another server` })
        }
        // Falcon MD parity: /code ALWAYS issues a fresh code. The old
        // guards ("already connected" / "already paired") refused
        // retries whenever the in-memory connected flag or the stored
        // creds looked live — but both go stale: a socket that dies
        // with 401 keeps connected=true (the 401 path never cleared
        // it) and dead creds stay registered, so a number that never
        // finished pairing — or was unlinked on the phone — could
        // never re-pair, no matter how many times it tried. A /code
        // call now resets the number (same as Falcon MD) and starts
        // a fresh pairing socket. The cross-server ownership check
        // above still stands.
        // Force-reset: close the live socket, wipe MongoDB + local auth files.
        try {
            const session = teddySessions.get(number)
            if (session?.sock) {
                try { session.sock.ev?.removeAllListeners?.() } catch (_) {}
                try { session.sock.ws?.close?.() } catch (_) {}
                try { session.sock.end?.(new Error('force-reset via /code')) } catch (_) {}
                session.sock = null
                session.connected = false
            }
            teddySessions.delete(number)
            markDead(number)
            await resetNumber(number)
            const localDir = path.join(__dirname, 'session', `session_${number}`)
            try { fs.rmSync(localDir, { recursive: true, force: true }) } catch (_) {}
            log(`[ /code ] Force-reset ${maskNumber(number)} — requesting a fresh pairing code.`, 'yellow')
        } catch (err) {
            log(`[ /code ] Reset failed for ${maskNumber(number)}: ${err.message}`, 'red')
            return res.status(500).json({ ok: false, error: err.message })
        }
        await startPairingSocket(number)
        const code = global[`pairingCode_${number}`] || null
        if (!code) return res.status(503).json({ ok: false, error: 'pairing code could not be issued — check the server logs' })
        res.json({ ok: true, number, code })
    })
    app.get('/disconnect', requireAdmin, async (req, res) => {
        const number = String(req.query.number || '').replace(/\D/g, '')
        if (!number) return res.status(400).json({ ok: false, error: 'number is required' })
        const session = teddySessions.get(number)
        if (session?.sock) {
            try { session.sock.ev?.removeAllListeners?.() } catch (_) {}
            try { session.sock.ws?.close?.() } catch (_) {}
            try { session.sock.end?.(new Error('disconnect via /disconnect')) } catch (_) {}
            session.sock = null
            session.connected = false
        }
        markDead(number)
        if (global.currentSock && !liveCount()) global.currentSock = null
        res.json({ ok: true, number, disconnected: true })
    })
    app.get('/connect-all', requireAdmin, (req, res) => {
        void autoReconnectFromMongoDB()
        res.json({ ok: true, reconnecting: true })
    })

    app.get('/health/details', async (req, res) => {
        try {
            const databaseHealth = teddyDatabase.getDatabaseHealth();
            const authStats = getSQLiteAuthStats(teddyDatabase._db);
            let antiDelete = null;
            try {
                antiDelete = require('./commands/owner/antidelete').getStoreStats();
            } catch (_) {}
            res.json({
                ok: databaseHealth.ok === true &&
                    (!databaseHealth.backupExists || databaseHealth.backupValid === true),
                botState: global.botState || 'unknown',
                database: {
                    sizeBytes: databaseHealth.databaseSizeBytes,
                    backupSizeBytes: databaseHealth.backupSizeBytes,
                    backupExists: databaseHealth.backupExists,
                    backupValid: databaseHealth.backupValid,
                    dirty: databaseHealth.dirty,
                    lastBackup: databaseHealth.lastBackup,
                    integrity: databaseHealth.lastIntegrityCheck,
                    maintenance: databaseHealth.maintenance,
                    remoteSync: databaseHealth.remoteSync,
                    authMirror: databaseHealth.authMirror,
                    postgres: databaseHealth.postgres,
                    mongo: databaseHealth.mongo,
                },
                sessions: {
                    live: liveCount(),
                    numbers: [...liveNumbers],
                },
                stability: {
                    replayDrain: (() => {
                        const first = [...teddySessions.values()].find((sess) => sess.sock)
                        return first ? first.drain.getStats() : replayDrain.getStats()
                    })(),
                },
                auth: {
                    verified: authStats.verified,
                    hasCreds: authStats.hasCreds,
                    totalKeys: authStats.totalKeys,
                    byType: authStats.byType,
                    pendingFileMigration: authStats.pendingFileMigration,
                    invalidReason: authStats.invalidReason,
                },
                antiDelete,
                storage: diskManager?.getReport?.() || null,
                telemetry: {
                    stats: (() => {
                        const rows = teddyDatabase.getRuntimeTelemetry(1000);
                        return {
                            total: rows.length,
                            eventTypes: rows.reduce((counts, row) => {
                                counts[row.eventType] = (counts[row.eventType] || 0) + row.count;
                                return counts;
                            }, {}),
                        };
                    })(),
                },
            });
        } catch (error) {
            res.status(503).json({ ok: false, error: error.message });
        }
    });

    // ── Web Chat UI: owner can read/send WhatsApp messages from a browser ──
    // Web Chat UI reads one merged view over all live sessions' stores
    // (its interface is store.messages: Map<chat, Map<id, msg>>).
    const mergedStore = {
        get messages() {
            const merged = new Map()
            for (const sess of teddySessions.values()) {
                for (const [chat, byId] of sess.store.messages) {
                    if (!merged.has(chat)) merged.set(chat, new Map())
                    const target = merged.get(chat)
                    for (const [id, msg] of byId) if (!target.has(id)) target.set(id, msg)
                }
            }
            return merged
        },
        loadMessage: async (jid, id) => {
            for (const sess of teddySessions.values()) {
                const m = await sess.store.loadMessage(jid, id)
                if (m) return m
            }
            return null
        },
        storeMessage: (jid, msg) => {
            const first = [...teddySessions.values()].find((sess) => sess.sock)
            if (first) first.store.storeMessage(jid, msg)
        },
    }
    try {
        webChatHandle = require('./utils/webChat').attachChatUI(app, {
            getSock: () => global.currentSock || null,
            getBotState: () => global.botState || 'unknown',
            store: mergedStore,
            log,
        });
    } catch (e) {
        log('[ WEB ] Chat UI unavailable:', e.message, 'red');
    }

    // Optional HTTPS for the web chat. Phone browsers only allow the camera on HTTPS pages.
    // Set WEB_TLS_CERT and WEB_TLS_KEY to the PEM files of a real certificate. Without them the server stays on HTTP.
    let webTls = null;
    if (process.env.WEB_TLS_CERT && process.env.WEB_TLS_KEY) {
        try {
            webTls = {
                cert: fs.readFileSync(process.env.WEB_TLS_CERT),
                key: fs.readFileSync(process.env.WEB_TLS_KEY),
            };
        } catch (e) {
            log('[ WEB ] HTTPS disabled, could not read the certificate files:', e.message, 'red');
        }
    }
    const server = webTls ? require('https').createServer(webTls, app) : http.createServer(app);
    const webScheme = webTls ? 'https' : 'http';

    // Pterodactyl exposes the primary allocation as SERVER_PORT; other hosts
    // (Render/Koyeb/Heroku) use PORT. Bind whichever the platform provides.
    const PORTS_TO_TRY = process.env.SERVER_PORT
        ? [parseInt(process.env.SERVER_PORT, 10)]
        : process.env.PORT
            ? [parseInt(process.env.PORT, 10)]
            : [5000, 3000, 8000, 4000];

    let portIndex = 0;

    function tryListen() {
        if (portIndex >= PORTS_TO_TRY.length) return;
        const PORT = PORTS_TO_TRY[portIndex];
        server.listen(PORT, '0.0.0.0');

        server.once('listening', () => {
            log(`[ WEB ] listening on 0.0.0.0:${PORT} (${webScheme}) — open /chat`, 'cyan');
            const selfPingUrl = process.env.APP_URL || `${webScheme}://localhost:${PORT}/health`;
            const pingLib = selfPingUrl.startsWith('https') ? require('https') : http;
            setInterval(() => {
                pingLib.get(selfPingUrl, { rejectUnauthorized: false }, (r) => {}).on('error', () => {});
            }, 4 * 60 * 1000);
        });

        server.once('error', (err) => {
            if (err.code === 'EADDRINUSE') {
                portIndex++;
                tryListen();
            }
        });
    }

    tryListen();
    return server;
}

let keepAliveServer = null

global.__TEDDY_SHUTDOWN = async () => {
    if (global._shutdownPromise) return global._shutdownPromise
    global._shutdownRequested = true
    global._shutdownPromise = (async () => {
        log('[ SHUTDOWN ] Gracefully stopping FALCON XD...', 'yellow')
        for (const session of teddySessions.values()) {
            for (const id of session.intervals || []) clearInterval(id)
            try { session.sock?.ev?.removeAllListeners?.() } catch (_) {}
            try { session.sock?.ws?.close?.() } catch (_) {}
            try { session.sock?.end?.(new Error('process shutdown')) } catch (_) {}
        }
        try { diskManager?.stop?.() } catch (_) {}
        try { stopScheduledCleanups() } catch (_) {}
        // Anti-delete and group stats keep small in-memory debounce queues; flush both before closing SQLite.
        try { global.__TEDDY_FLUSH_ANTIDELETE?.() } catch (_) {}
        try { global.__TEDDY_FLUSH_GROUP_STATS?.() } catch (_) {}
        try { keepAliveServer?.close?.() } catch (_) {}
        try { await teddyDatabase.shutdownDatabase() } catch (error) {
            log(`[ SHUTDOWN ] Database flush failed: ${error.message}`, 'red', true)
        }
        log('[ SHUTDOWN ] Complete.', 'green')
    })()
    return global._shutdownPromise
}

// ─── Standard stop signals ───────────────────────────────────────────────────
// SIGTERM (panel "Stop") / SIGINT (Ctrl-C) → run the same graceful routine
// above, then exit 0 (clean stop: no "crashed state", DB properly closed).
for (const teddySignal of ['SIGINT', 'SIGTERM']) {
    process.on(teddySignal, () => {
        global.__TEDDY_SHUTDOWN()
            .then(() => process.exit(0))
            .catch(() => process.exit(0));
    });
}

keepAliveServer = startKeepAliveServer();

// ─── Boot ──────────────────────────────────────────────────────────────────────

main().catch(err => log(`Fatal error: ${err.message}`, 'red', true))

process.on('uncaughtException', (err) => {
    if (err.code === 'ENOSPC' || err.errno === -28) {
        log('⚠️ ENOSPC: No space left on device. Attempting cleanup...', 'yellow')
        runFileSweep(null)
        return
    }
    log(`Uncaught Exception: ${err.message}`, 'red', true)
})

process.on('unhandledRejection', (err) => {
    if (err?.code === 'ENOSPC' || err?.errno === -28) {
        log('⚠️ ENOSPC in promise.', 'yellow')
        return
    }
    if (err?.message?.includes('rate-overlimit')) return
    log(`Unhandled Rejection: ${err?.message}`, 'red', true)
})

module.exports = {
    // First live session's store (compat for tooling that expects `store`).
    get store() {
        const first = [...teddySessions.values()].find((sess) => sess.sock)
        return first ? first.store : null
    },
    teddySessions,
    liveCount,
}
