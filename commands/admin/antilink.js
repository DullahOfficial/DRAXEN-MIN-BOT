const database = require(require('path').join(global.__CORE__, 'database'));

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'antilink',
    aliases: ['al', 'nolink'],
    category: 'admin',
    description: 'Block links in the group — delete, kick, or warn the sender',
    usage: '.antilink on | off | delete | kick | warn',
    groupOnly: true,
    adminOnly: true,
    botAdminNeeded: true,

    async execute(sock, msg, args, extra) {
        try {
            const { from, isOwner, isAdmin, reply, react } = extra;
            const gs  = database.getGroupSettings(from);
            const sub = (args[0] || '').toLowerCase();

            // ── No args / status ──────────────────────────────────────────────
            if (!sub || sub === 'status') {
                const status = gs.antilink ? '✅ ON' : '❌ OFF';
                const action = gs.antilinkAction || 'delete';
                const actionLabel = {
                    delete: '🗑️ Delete message',
                    kick:   '👢 Delete + kick sender',
                    warn:   `⚠️ Delete + warn (kick at ${database.getBotSetting('maxWarnings') || 3} warns)`,
                }[action] || action;

                return await sock.sendMessage(from, { text: stylishMessage('Block links in the group — delete, kick, or warn the sender', [{ label: 'Status', value: status }, { label: 'Action', value: actionLabel }, { label: 'Usage', value: '.antilink delete | kick | warn | on | off' }], XD_FOOTER) }, { quoted: msg });
            }

            // ── ON ────────────────────────────────────────────────────────────
            if (sub === 'on') {
                if (gs.antilink) return await sock.sendMessage(from, { text: stylishMessage('Block links in the group — delete, kick, or warn the sender', [{ label: 'Status', value: 'Already ON' }], XD_FOOTER) }, { quoted: msg });
                database.updateGroupSettings(from, { antilink: true });
                const action = gs.antilinkAction || 'delete';
                await react('✅');
                return await sock.sendMessage(from, { text: stylishMessage('Block links in the group — delete, kick, or warn the sender', [{ label: 'Status', value: 'Turned ON' }, { label: 'Action', value: action }], XD_FOOTER) }, { quoted: msg });
            }

            // ── OFF ───────────────────────────────────────────────────────────
            if (sub === 'off') {
                database.updateGroupSettings(from, { antilink: false });
                await react('❌');
                return await sock.sendMessage(from, { text: stylishMessage('Block links in the group — delete, kick, or warn the sender', [{ label: 'Status', value: 'Turned OFF' }, { label: 'Note', value: 'Links are now allowed in this group.' }], XD_FOOTER) }, { quoted: msg });
            }

            // ── DELETE / KICK / WARN — enable and set action in one step ──────
            if (['delete', 'kick', 'warn'].includes(sub)) {
                database.updateGroupSettings(from, { antilink: true, antilinkAction: sub });
                const label = {
                    delete: '🗑️ delete the message',
                    kick:   '👢 delete + kick sender',
                    warn:   `⚠️ delete + warn sender (kick at ${database.getBotSetting('maxWarnings') || 3} warnings)`,
                }[sub];
                await react('✅');
                return await sock.sendMessage(from, { text: stylishMessage('Block links in the group — delete, kick, or warn the sender', [{ label: 'Status', value: 'Turned ON' }, { label: 'Action', value: label }], XD_FOOTER) }, { quoted: msg });
            }

            return await sock.sendMessage(from, { text: stylishMessage('Block links in the group — delete, kick, or warn the sender', [{ label: 'Error', value: 'Unknown option.' }, { label: 'Usage', value: '.antilink delete | kick | warn | on | off' }], XD_FOOTER) }, { quoted: msg });

        } catch (err) {
            await sock.sendMessage(from, { text: stylishMessage('Block links in the group — delete, kick, or warn the sender', [{ label: 'Error', value: err.message }], XD_FOOTER) }, { quoted: msg });
        }
    },
};
