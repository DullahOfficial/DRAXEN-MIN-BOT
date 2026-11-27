const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
const { resolvePhone } = require('../../utils/jidHelper');

async function resolveToPhone(sock, jid) {
    const phone = await resolvePhone(sock, jid);
    return phone ? String(phone).replace(/\D/g, '') : null;
}

module.exports = {
    name: 'removesudo',
    aliases: ['delsudo', 'removemod', 'delmod'],
    category: 'owner',
    description: 'Remove a sudo (moderator) user, or all at once',
    usage: '.removesudo @user | number | all',
    ownerOnly: true,

    async execute(sock, msg, args, extra) {
        const { from, reply, react } = extra;

        // â”€â”€ removesudo all â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        if (args[0]?.toLowerCase() === 'all') {
            const mods = database.getModerators();
            if (!mods || mods.length === 0) {
                return sock.sendMessage(from, { text: stylishMessage('Remove Sudo', [
                { label: 'Status', value: 'There are no sudo users to remove.' }
            ], XD_FOOTER) }, { quoted: msg });
            }
            for (const num of mods) {
                database.removeModerator(num);
            }
            await react('🤥');
            return sock.sendMessage(from, { text: stylishMessage('Remove Sudo', [
                { label: 'Status', value: 'All sudo users removed.' },
                { label: 'Cleared', value: `${mods.length} user${mods.length !== 1 ? 's' : ''}` }
            ], XD_FOOTER) }, { quoted: msg });
        }

        // â”€â”€ removesudo @user / number â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
        const quoted = msg.message?.extendedTextMessage?.contextInfo?.participant;

        let targetJid = mentioned[0] || quoted || null;

        if (!targetJid && args[0]) {
            const num = args[0].replace(/\D/g, '');
            if (num.length >= 7) targetJid = `${num}@s.whatsapp.net`;
        }

        if (!targetJid) {
            return sock.sendMessage(from, { text: stylishMessage('Remove Sudo', [
                { label: 'Usage', value: `${database.getBotSetting('prefix')}removesudo @user` },
                { label: 'By number', value: `${database.getBotSetting('prefix')}removesudo 255716945971` },
                { label: 'Remove all', value: `${database.getBotSetting('prefix')}removesudo all — remove every sudo user` }
            ], XD_FOOTER) }, { quoted: msg });
        }

        let number = await resolveToPhone(sock, targetJid);

        if (!number) {
            const rawLid = targetJid.split('@')[0].split(':')[0];
            return sock.sendMessage(from, { text: stylishMessage('Remove Sudo', [
                { label: 'Error', value: `Could not resolve LID @${rawLid} to a phone number.` },
                { label: 'Tip', value: `Try using the phone number directly: ${database.getBotSetting('prefix')}removesudo 255816945971` }
            ], XD_FOOTER) }, { quoted: msg });
        }

        if (!database.isModerator(number)) {
            return sock.sendMessage(from, {
                text: stylishMessage('Remove Sudo', [
                    { label: 'Status', value: `@${number} is not a sudo user.` }
                ], XD_FOOTER),
                mentions: [`${number}@s.whatsapp.net`]
            }, { quoted: msg });
        }

        database.removeModerator(number);
        await react('🚫');
        const mentionJid = `${number}@s.whatsapp.net`;
        await sock.sendMessage(from, {
            text: stylishMessage('Remove Sudo', [
                { label: 'Status', value: `@${number} has been removed from sudo users.` }
            ], XD_FOOTER),
            mentions: [mentionJid]
        }, { quoted: msg });
    }
};
