const database = require(require('path').join(global.__CORE__, 'database'));

// In-memory tracker: { groupId: { userId: [timestamps] } }
const spamTracker = new Map();

const DEFAULT_LIMIT   = 5;  // messages
const DEFAULT_WINDOW  = 5;  // seconds

function getTracker(groupId, userId) {
    if (!spamTracker.has(groupId)) spamTracker.set(groupId, new Map());
    const group = spamTracker.get(groupId);
    if (!group.has(userId)) group.set(userId, []);
    return group.get(userId);
}

function pruneOld(timestamps, windowMs) {
    const cutoff = Date.now() - windowMs;
    while (timestamps.length && timestamps[0] < cutoff) timestamps.shift();
}

/**
 * Called for every group message — returns true if action was taken.
 */
async function handleAntispam(sock, msg, groupMetadata) {
    try {
        if (!msg?.key || !msg.message) return false;
        const from   = msg.key.remoteJid;
        if (!from.endsWith('@g.us')) return false;

        const gs = database.getGroupSettings(from);
        if (!gs.antiSpam) return false;

        const sender = msg.key.participant || msg.key.remoteJid;
        if (!sender) return false;

        // Admins and bot owner are immune
        const admins = (groupMetadata?.participants || [])
            .filter(p => p.admin)
            .map(p => p.id);
        if (admins.includes(sender)) return false;

        const limit  = gs.antiSpamLimit  || DEFAULT_LIMIT;
        const window = gs.antiSpamWindow || DEFAULT_WINDOW;
        const action = gs.antiSpamAction || 'delete';
        const windowMs = window * 1000;

        const timestamps = getTracker(from, sender);
        pruneOld(timestamps, windowMs);
        timestamps.push(Date.now());

        if (timestamps.length < limit) return false;

        // Threshold exceeded — clear their record & act
        spamTracker.get(from).delete(sender);

        const senderNum  = sender.split('@')[0].split(':')[0];
        const senderTag  = `@${senderNum}`;
        const isBotAdmin = (groupMetadata?.participants || [])
            .some(p => p.id === sock.user?.id && p.admin);

        if (action === 'delete' || action === 'warn') {
            try { await sock.sendMessage(from, { delete: msg.key }); } catch (_) {}
            await sock.sendMessage(from, { text: stylishMessage('AntiSpam', [{ label: 'Slow Down', value: `${senderTag} please slow down! ${limit} messages in ${window}s detected.` }], XD_FOOTER), mentions: [sender] }, { quoted: msg });
        }

        if (action === 'kick' && isBotAdmin) {
            await sock.sendMessage(from, { text: stylishMessage('AntiSpam', [{ label: 'Removed', value: `${senderTag} has been removed for spamming.` }], XD_FOOTER), mentions: [sender] }, { quoted: msg });
            await sock.groupParticipantsUpdate(from, [sender], 'remove');
        }

        if (action === 'mute' && isBotAdmin) {
            // Mute by removing then re-adding is not standard; warn instead
            await sock.sendMessage(from, { text: stylishMessage('AntiSpam', [{ label: 'Warning', value: `${senderTag} slow down or you will be removed!` }], XD_FOOTER), mentions: [sender] }, { quoted: msg });
        }

        return true;
    } catch (e) {
        console.error('[ANTISPAM] error:', e.message);
        return false;
    }
}

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'antispam',
    aliases: ['spamprotect', 'nospam'],
    category: 'admin',
    description: 'Prevent spam in groups — warns, deletes, or kicks spammers',
    usage: '.antispam on/off/set/action',
    groupOnly: true,
    adminOnly: true,

    handleAntispam,

    async execute(sock, msg, args, extra) {
        const { from, reply } = extra;
        const gs  = database.getGroupSettings(from);
        const sub = (args[0] || '').toLowerCase();

        if (!sub) {
            const limit  = gs.antiSpamLimit  || DEFAULT_LIMIT;
            const window = gs.antiSpamWindow || DEFAULT_WINDOW;
            const action = gs.antiSpamAction || 'delete';
            return await sock.sendMessage(from, { text: stylishMessage('AntiSpam', [{ label: 'Status', value: gs.antiSpam ? 'ON' : 'OFF' }, { label: 'Limit', value: `${limit} msgs / ${window}s` }, { label: 'Action', value: action }, { label: 'Commands', value: '.antispam on / off / set <count> <seconds> / action delete|warn|kick|mute' }], XD_FOOTER) }, { quoted: msg });
        }

        if (sub === 'on') {
            database.updateGroupSettings(from, { antiSpam: true });
            return await sock.sendMessage(from, { text: stylishMessage('AntiSpam', [{ label: 'Status', value: 'Enabled.' }], XD_FOOTER) }, { quoted: msg });
        }

        if (sub === 'off') {
            database.updateGroupSettings(from, { antiSpam: false });
            return await sock.sendMessage(from, { text: stylishMessage('AntiSpam', [{ label: 'Status', value: 'Disabled.' }], XD_FOOTER) }, { quoted: msg });
        }

        if (sub === 'set') {
            const count  = parseInt(args[1]);
            const window = parseInt(args[2]);
            if (!count || !window || count < 2 || window < 1) {
                return await sock.sendMessage(from, { text: stylishMessage('AntiSpam', [{ label: 'Usage', value: '.antispam set <count> <seconds> — Example: .antispam set 5 10' }], XD_FOOTER) }, { quoted: msg });
            }
            database.updateGroupSettings(from, { antiSpamLimit: count, antiSpamWindow: window });
            return await sock.sendMessage(from, { text: stylishMessage('AntiSpam', [{ label: 'Threshold', value: `${count} messages in ${window} seconds.` }], XD_FOOTER) }, { quoted: msg });
        }

        if (sub === 'action') {
            const act = (args[1] || '').toLowerCase();
            if (!['delete', 'warn', 'kick', 'mute'].includes(act)) {
                return await sock.sendMessage(from, { text: stylishMessage('AntiSpam', [{ label: 'Error', value: 'Valid actions: delete | warn | kick | mute' }], XD_FOOTER) }, { quoted: msg });
            }
            database.updateGroupSettings(from, { antiSpamAction: act });
            return await sock.sendMessage(from, { text: stylishMessage('AntiSpam', [{ label: 'Action', value: `Set to ${act}.` }], XD_FOOTER) }, { quoted: msg });
        }

        return await sock.sendMessage(from, { text: stylishMessage('AntiSpam', [{ label: 'Usage', value: 'Unknown option. Use .antispam for help.' }], XD_FOOTER) }, { quoted: msg });
    }
};
