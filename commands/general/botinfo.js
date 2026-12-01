const os = require('os');
const { getBotNameSync } = require('../../lib/botIdentity');
const database = require('../../database');
const { loadCommands } = require('../../utils/commandLoader');
const { stylishMessage } = require('../../lib/stylish');
const { sendButtons }  = require('gifted-btns'); // kept: unused after button drop (see report)
const { getSQLiteAuthStats } = require('../../utils/draxenDb/auth-state');

const botStartTime = Date.now() - Math.floor(process.uptime() * 1000);

const detectPlatform = () => {
    if (process.env.JHP_PLATFORM) return "🚴 𝗝.𝗛.𝗣";
    if (process.env.DYNO)                               return '☁️ Heroku';
    if (process.env.RENDER)                             return '⚡ Render';
    if (process.env.REPLIT_SLUG || process.env.REPL_ID) return '🔵 Replit';
    if (process.env.P_SERVER_UUID)                      return '🖥️ Panel';
    switch (os.platform()) {
        case 'win32':  return '🪟 Windows';
        case 'darwin': return '🍎 macOS';
        case 'linux':  return '🐧 Linux';
        default:       return '❓ Unknown';
    }
};

const formatUptime = (ms) => {
    const s   = Math.floor(ms / 1000);
    const d   = Math.floor(s / 86400);
    const h   = Math.floor((s % 86400) / 3600);
    const m   = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    const parts = [];
    if (d > 0) parts.push(`${d}d`);
    if (h > 0) parts.push(`${h}h`);
    if (m > 0) parts.push(`${m}m`);
    parts.push(`${sec}s`);
    return parts.join(' ');
};

const formatBytes = (bytes) => {
    if (bytes < 1024 * 1024)        return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
    return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`;
};

const formatAgo = (timestamp) => {
    const ms = Number(timestamp);
    if (!Number.isFinite(ms) || ms <= 0) return null;
    const s = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (s < 60) return `${s}s ago`;
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    return `${Math.floor(s / 86400)}d ago`;
};

const remoteLabel = (status) => {
    if (!status?.configured) return 'not set';
    if (status.available) return 'connected';
    return 'unavailable';
};

const getDatabaseLines = () => {
    try {
        const health = database.getDatabaseHealth() || {};
        const engine = health.ok === false ? 'SQLite degraded' : 'SQLite ready';

        let backup = 'none';
        if (health.backupExists && health.backupValid === false) {
            backup = 'invalid';
        } else if (health.backupExists) {
            const ago = formatAgo(health.lastBackup?.timestamp);
            backup = ago ? `ok · ${ago}` : 'ok';
        }

        let session = 'unknown';
        try {
            const stats = getSQLiteAuthStats(database._db);
            const keys = Number(stats?.totalKeys || 0);
            if (stats?.verified) session = `verified · ${keys} keys`;
            else if (stats?.hasCreds) session = `active · ${keys} keys`;
            else session = 'not verified';
        } catch (_) {
            session = 'unknown';
        }

        return {
            engine,
            backup,
            postgres: remoteLabel(health.postgres),
            mongo: remoteLabel(health.mongo),
            session,
        };
    } catch (_) {
        return {
            engine: 'SQLite unknown',
            backup: 'unknown',
            postgres: 'unknown',
            mongo: 'unknown',
            session: 'unknown',
        };
    }
};

module.exports = {
    name: 'botinfo',
    aliases: ['info', 'about'],
    category: 'general',
    description: 'Show detailed bot information and system stats',
    usage: '.botinfo',
    ownerOnly: false,

    async execute(sock, msg, args, extra) {
        const chatId  = extra.from;
        const prefix  = database.getBotSetting('prefix') || '.';
        const uptime  = Date.now() - botStartTime;
        const mem     = process.memoryUsage();
        const cpus    = os.cpus();
        const cpuModel = cpus[0]?.model?.trim() || 'Unknown';
        const cpuCores = cpus.length;
        const dbInfo  = getDatabaseLines();

        let cmdCount = 0;
        try { cmdCount = loadCommands().size; } catch (_) {}

        const ownerNames = Array.isArray(database.getOwnerNames())
            ? database.getOwnerNames().join(', ')
            : database.getOwnerNames();

        const text = stylishMessage('Bot Information', [
            { label: 'Bot Name', value: getBotNameSync() },
            { label: 'Prefix', value: prefix },
            { label: 'Owner', value: ownerNames },
            { label: 'Commands', value: String(cmdCount) },
            { label: 'Version', value: `v${database.VERSION || '1.0.0'}` },
            { label: 'Node.js', value: process.version },
            { label: 'Platform', value: detectPlatform() },
            { label: 'CPU', value: cpuModel },
            { label: 'Cores', value: String(cpuCores) },
            { label: 'Uptime', value: formatUptime(uptime) },
            { label: 'Heap Used', value: formatBytes(mem.heapUsed) },
            { label: 'Heap Total', value: formatBytes(mem.heapTotal) },
            { label: 'RAM Total', value: formatBytes(os.totalmem()) },
            { label: 'RAM Free', value: formatBytes(os.freemem()) },
            { label: 'Database Engine', value: dbInfo.engine },
            { label: 'Backup', value: dbInfo.backup },
            { label: 'Postgres', value: dbInfo.postgres },
            { label: 'Mongo', value: dbInfo.mongo },
            { label: 'Session', value: dbInfo.session },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*');

        await sock.sendMessage(chatId, { text }, { quoted: msg });
    }
};
