const database = require(require('path').join(global.__CORE__, 'database'));

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'antiimage',
    aliases: ['antiphoto', 'antiimg'],
    category: 'admin',
    description: 'Block images in group (delete/warn/kick)',
    usage: '.antiimage <on/off/set/get>',
    groupOnly: true,
    adminOnly: true,
    botAdminNeeded: true,

    async execute(sock, msg, args, extra) {
        try {
            const settings = database.getGroupSettings(extra.from);
            const current = settings.antiimage ? 'ON' : 'OFF';
            const action = settings.antiimageAction || 'delete';

            if (!args[0]) {
                return await sock.sendMessage(extra.from, { text: stylishMessage('Block images in group (delete/warn/kick)', [{ label: 'Status', value: current }, { label: 'Action', value: action }, { label: 'Usage', value: '.antiimage on / off / set delete|warn|kick / get' }], XD_FOOTER) }, { quoted: msg });
            }

            const opt = args[0].toLowerCase();

            if (opt === 'on') {
                if (settings.antiimage) return await sock.sendMessage(extra.from, { text: stylishMessage('Block images in group (delete/warn/kick)', [{ label: 'Status', value: 'Already ON' }, { label: 'Action', value: action }], XD_FOOTER) }, { quoted: msg });
                database.updateGroupSettings(extra.from, { antiimage: true });
                return await sock.sendMessage(extra.from, { text: stylishMessage('Block images in group (delete/warn/kick)', [{ label: 'Status', value: 'Turned ON' }, { label: 'Action', value: action }], XD_FOOTER) }, { quoted: msg });
            }
            if (opt === 'off') {
                database.updateGroupSettings(extra.from, { antiimage: false });
                return await sock.sendMessage(extra.from, { text: stylishMessage('Block images in group (delete/warn/kick)', [{ label: 'Status', value: 'Turned OFF' }], XD_FOOTER) }, { quoted: msg });
            }
            if (opt === 'set') {
                if (!args[1]) return await sock.sendMessage(extra.from, { text: stylishMessage('Block images in group (delete/warn/kick)', [{ label: 'Usage', value: '.antiimage set delete/warn/kick' }], XD_FOOTER) }, { quoted: msg });
                const a = args[1].toLowerCase();
                if (!['delete', 'warn', 'kick'].includes(a)) return await sock.sendMessage(extra.from, { text: stylishMessage('Block images in group (delete/warn/kick)', [{ label: 'Error', value: 'Choose: delete, warn, or kick' }], XD_FOOTER) }, { quoted: msg });
                database.updateGroupSettings(extra.from, { antiimageAction: a, antiimage: true });
                return await sock.sendMessage(extra.from, { text: stylishMessage('Block images in group (delete/warn/kick)', [{ label: 'Action', value: `Set to ${a} (and turned ON)` }], XD_FOOTER) }, { quoted: msg });
            }
            if (opt === 'get') {
                return await sock.sendMessage(extra.from, { text: stylishMessage('Block images in group (delete/warn/kick) Config', [{ label: 'Status', value: current }, { label: 'Action', value: action }], XD_FOOTER) }, { quoted: msg });
            }
            return await sock.sendMessage(extra.from, { text: stylishMessage('Block images in group (delete/warn/kick)', [{ label: 'Usage', value: 'Use .antiimage for usage info.' }], XD_FOOTER) }, { quoted: msg });
        } catch (error) {
            await sock.sendMessage(extra.from, { text: stylishMessage('Block images in group (delete/warn/kick)', [{ label: 'Error', value: error.message }], XD_FOOTER) }, { quoted: msg });
        }
    }
};
