const database = require(require('path').join(global.__CORE__, 'database'));

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'antisticker',
    aliases: ['antis'],
    category: 'admin',
    description: 'Block stickers in group — delete, warn the whole group, or kick sender',
    usage: '.antisticker <on/off/set/get>',
    groupOnly: true,
    adminOnly: true,
    botAdminNeeded: true,

    async execute(sock, msg, args, extra) {
        try {
            const settings = database.getGroupSettings(extra.from);
            const status   = settings.antisticker ? 'ON ✅' : 'OFF ❌';
            const action   = settings.antistickerAction || 'delete';

            const actionDesc = {
                delete: 'Delete sticker silently + notify group',
                warn:   'Delete + warn sender (group-wide) — removed at max warnings',
                kick:   'Delete + instantly remove sender from group',
            }[action] || action;

            if (!args[0]) {
                return await sock.sendMessage(extra.from, { text: stylishMessage('Block stickers in group — delete, warn the whole group, or kick sender', [{ label: 'Status', value: status }, { label: 'Action', value: `${action} — ${actionDesc}` }, { label: 'Usage', value: '.antisticker on / off / set delete|warn|kick / get' }], XD_FOOTER) }, { quoted: msg });
            }

            const opt = args[0].toLowerCase();

            if (opt === 'on') {
                if (settings.antisticker) return await sock.sendMessage(extra.from, { text: stylishMessage('Block stickers in group — delete, warn the whole group, or kick sender', [{ label: 'Status', value: 'Already ON' }, { label: 'Action', value: `${action} — ${actionDesc}` }], XD_FOOTER) }, { quoted: msg });
                database.updateGroupSettings(extra.from, { antisticker: true });
                return await sock.sendMessage(extra.from, { text: stylishMessage('Block stickers in group — delete, warn the whole group, or kick sender', [{ label: 'Status', value: 'Turned ON' }, { label: 'Action', value: `${action} — ${actionDesc}` }, { label: 'Note', value: 'All sticker messages from non-admins will be handled automatically.' }], XD_FOOTER) }, { quoted: msg });
            }

            if (opt === 'off') {
                database.updateGroupSettings(extra.from, { antisticker: false });
                return await sock.sendMessage(extra.from, { text: stylishMessage('Block stickers in group — delete, warn the whole group, or kick sender', [{ label: 'Status', value: 'Turned OFF' }], XD_FOOTER) }, { quoted: msg });
            }

            if (opt === 'set') {
                if (!args[1]) return await sock.sendMessage(extra.from, { text: stylishMessage('Block stickers in group — delete, warn the whole group, or kick sender', [{ label: 'Usage', value: '.antisticker set delete/warn/kick' }], XD_FOOTER) }, { quoted: msg });
                const a = args[1].toLowerCase();
                if (!['delete', 'warn', 'kick'].includes(a))
                    return await sock.sendMessage(extra.from, { text: stylishMessage('Block stickers in group — delete, warn the whole group, or kick sender', [{ label: 'Error', value: 'Choose: delete, warn, or kick' }], XD_FOOTER) }, { quoted: msg });
                database.updateGroupSettings(extra.from, { antistickerAction: a, antisticker: true });
                const desc = actionDesc;
                return await sock.sendMessage(extra.from, { text: stylishMessage('Block stickers in group — delete, warn the whole group, or kick sender', [{ label: 'Action', value: `Set to ${a}` }, { label: 'Details', value: actionDesc }, { label: 'Status', value: 'Turned ON' }], XD_FOOTER) }, { quoted: msg });
            }

            if (opt === 'get') {
                return await sock.sendMessage(extra.from, { text: stylishMessage('Block stickers in group — delete, warn the whole group, or kick sender' + ' Config', [{ label: 'Status', value: status }, { label: 'Action', value: `${action} — ${actionDesc}` }], XD_FOOTER) }, { quoted: msg });
            }

            return await sock.sendMessage(extra.from, { text: stylishMessage('Block stickers in group — delete, warn the whole group, or kick sender', [{ label: 'Usage', value: 'Use .antisticker for usage info.' }], XD_FOOTER) }, { quoted: msg });
        } catch (error) {
            await sock.sendMessage(extra.from, { text: stylishMessage('Block stickers in group — delete, warn the whole group, or kick sender', [{ label: 'Error', value: error.message }], XD_FOOTER) }, { quoted: msg });
        }
    }
};
