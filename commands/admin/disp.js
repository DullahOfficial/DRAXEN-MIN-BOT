const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'disp',
    aliases: ['disappear', 'disappearing', 'ephemeral', 'vanish'],
    category: 'admin',
    description: 'Set disappearing messages timer in chat/group',
    usage: '.disp <off/24h/7d/90d>',
    groupOnly: true,
    adminOnly: true,
    botAdminNeeded: true,

    async execute(sock, msg, args, extra) {
        try {
            const durations = {
                'off': 0,
                '0': 0,
                '24h': 86400,
                '1d': 86400,
                '7d': 604800,
                '1w': 604800,
                '90d': 7776000,
                '3m': 7776000,
            };

            if (!args[0]) {
                return await sock.sendMessage(extra.from, { text: stylishMessage('Set disappearing messages timer in chat/group', [{ label: 'Usage', value: '.disp off / 24h / 7d / 90d' }, { label: 'Note', value: 'Set auto-delete timer for messages.' }], XD_FOOTER) }, { quoted: msg });
            }

            const opt = args[0].toLowerCase();
            const duration = durations[opt];

            if (duration === undefined) {
                return await sock.sendMessage(extra.from, { text: stylishMessage('Set disappearing messages timer in chat/group', [{ label: 'Error', value: 'Invalid option.' }, { label: 'Usage', value: 'Choose: off, 24h, 7d, or 90d' }], XD_FOOTER) }, { quoted: msg });
            }

            await sock.sendMessage(extra.from, { disappearingMessagesInChat: duration });

            if (duration === 0) {
                return await sock.sendMessage(extra.from, { text: stylishMessage('Set disappearing messages timer in chat/group', [{ label: 'Status', value: 'Turned OFF' }, { label: 'Note', value: 'Messages will no longer auto-delete.' }], XD_FOOTER) }, { quoted: msg });
            }

            const labels = { 86400: '24 hours', 604800: '7 days', 7776000: '90 days' };
            return await sock.sendMessage(extra.from, { text: stylishMessage('Set disappearing messages timer in chat/group', [{ label: 'Status', value: `Set to ${labels[duration]}` }, { label: 'Note', value: `Messages will auto-delete after ${labels[duration]}.` }], XD_FOOTER) }, { quoted: msg });

        } catch (error) {
            console.error('disp error:', error);
            await sock.sendMessage(extra.from, { text: stylishMessage('Set disappearing messages timer in chat/group', [{ label: 'Error', value: error.message }], XD_FOOTER) }, { quoted: msg });
        }
    }
};
