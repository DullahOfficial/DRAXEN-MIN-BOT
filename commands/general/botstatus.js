const os = require('os');
const { getBotNameSync } = require('../../lib/botIdentity');
const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');
const { loadCommands } = require('../../utils/commandLoader');

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatUptime(ms) {
    const s   = Math.floor(ms / 1000);
    const d   = Math.floor(s / 86400);
    const h   = Math.floor((s % 86400) / 3600);
    const m   = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    const parts = [];
    if (d) parts.push(`${d}d`);
    if (h) parts.push(`${h}h`);
    if (m) parts.push(`${m}m`);
    parts.push(`${sec}s`);
    return parts.join(' ');
}

function detectPlatform() {
    if (process.env.HEROKU)                               return '☁️ Heroku';
    if (process.env.RAILWAY_STATIC_URL)                   return '🚉 Railway';
    if (process.env.RENDER)                               return '⚡ Render';
    if (process.env.REPLIT_DB_URL || process.env.REPL_ID) return '🔵 Replit';
    if (process.env.P_SERVER_UUID)                        return '🖥️ Pterodactyl';
    const p = os.platform();
    if (p === 'linux')  return '🐧 Linux VPS';
    if (p === 'win32')  return '🪟 Windows';
    if (p === 'darwin') return '🍎 macOS';
    return p;
}

// ── Module ────────────────────────────────────────────────────────────────────

module.exports = {
    name: 'botstatus',
    aliases: ['status', 'run'],
    category: 'general',
    description: 'View bot status, uptime, and system info',
    usage: '.botstatus',

    async execute(sock, msg, args, extra) {
        try {
            const chatId         = extra.from;
            const prefix         = database.getBotSetting('prefix') === '' ? 'none' : (database.getBotSetting('prefix') || '.');

            // ── Gather stats ──────────────────────────────────────────────────
            const uptime     = formatUptime(process.uptime() * 1000);
            const totalMem   = (os.totalmem() / 1024 / 1024).toFixed(0);
            const usedMem    = ((os.totalmem() - os.freemem()) / 1024 / 1024).toFixed(0);
            const memPercent = ((1 - os.freemem() / os.totalmem()) * 100).toFixed(1);
            const cpus       = os.cpus();
            const cpuModel   = cpus[0]?.model?.trim() || 'Unknown';
            const cpuCount   = cpus.length;
            const platform   = detectPlatform();
            const nodeVer    = process.version;
            const ownerName  = (Array.isArray(database.getOwnerNames()) ? database.getOwnerNames()[0] : database.getOwnerNames()) || 'Bot Owner';
            const cmdCount   = extra.getCommandCount ? extra.getCommandCount() : 'N/A';
            const speedMs    = Date.now() - (msg.messageTimestamp * 1000);
            const autoDownloadStatus = database.getAutoDownloadStatusSettings();
            const { getModeLabel } = require('../../utils/botMode');

            const text = stylishMessage('Bot Status', [
                { label: 'Bot Name', value: getBotNameSync() },
                { label: 'Prefix', value: `[ ${prefix} ]` },
                { label: 'Owner', value: ownerName },
                { label: 'Commands', value: String(cmdCount) },
                { label: 'Uptime', value: uptime },
                { label: 'Speed', value: `${speedMs}ms` },
                { label: 'Platform', value: platform },
                { label: 'Node.js', value: nodeVer },
                { label: 'RAM', value: `${usedMem}/${totalMem} MB (${memPercent}%)` },
                { label: 'CPU', value: cpuModel },
                { label: 'Cores', value: String(cpuCount) },
                { label: 'Timezone', value: database.getTimeZone() },
                { label: 'Mode', value: getModeLabel() },
                { label: 'Auto Read', value: `${({ all: '✅', contacts: '👥', pm: '📩', gc: '💬' })[database.getBotSetting('autoReadMode') || 'off'] || '❌'} (${(database.getBotSetting('autoReadMode') || 'off').toUpperCase()})` },
                { label: 'Auto Typing', value: database.getBotSetting('autoTyping') ? '✅' : '❌' },
                { label: 'Auto React', value: `${database.getBotSetting('autoReact') ? '✅' : '❌'} (${database.getBotSetting('autoReactMode') || 'bot'})` },
                { label: 'Auto Sticker', value: database.getBotSetting('autoSticker') ? '✅' : '❌' },
                { label: 'Auto Download', value: autoDownloadStatus.enabled ? `✅ (${autoDownloadStatus.mode})` : '❌' },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*');

            await sock.sendMessage(chatId, { text }, { quoted: msg });

        } catch (error) {
            console.error('[botstatus] error:', error);
            await sock.sendMessage(chatId, { text: stylishMessage('Error', [
                { label: 'Message', value: error.message },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
        }
    }
};
