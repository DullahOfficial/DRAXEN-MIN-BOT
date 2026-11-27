const database = require('../../database');
const { resolvePhone } = require('../../utils/jidHelper');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

async function resolveToPhone(sock, jid) {
    const phone = await resolvePhone(sock, jid);
    return phone ? String(phone).replace(/\D/g, '') : null;
}

module.exports = {
    name: 'addsudo',
    aliases: ['addmod', 'setsudo'],
    category: 'owner',
    description: 'Add a sudo (moderator) user who can use owner-level commands',
    usage: '.addsudo @user or .addsudo number',
    ownerOnly: true,

    async execute(sock, msg, args, extra) {
        const { from, reply, react } = extra;

        const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
        const quoted = msg.message?.extendedTextMessage?.contextInfo?.participant;

        let targetJid = mentioned[0] || quoted || null;

        if (!targetJid && args[0]) {
            const num = args[0].replace(/\D/g, '');
            if (num.length >= 7) targetJid = `${num}@s.whatsapp.net`;
        }

        if (!targetJid) {
            return await sock.sendMessage(from, { text: stylishMessage('Addsudo', [{ label: 'Error', value: `❌ *Usage:* ${database.getBotSetting('prefix')}addsudo @user or ${database.getBotSetting('prefix')}addsudo 255716945971` }], XD_FOOTER) }, { quoted: msg });
        }

        let number = await resolveToPhone(sock, targetJid);

        if (!number) {
            const rawLid = targetJid.split('@')[0].split(':')[0];
            return await sock.sendMessage(from, { text: stylishMessage('Addsudo', [{ label: 'Error', value: `❌ Could not resolve LID @${rawLid} to a phone number.\n\nTry using the phone number directly:\n${database.getBotSetting('prefix')}addsudo 255756715126` }], XD_FOOTER) }, { quoted: msg });
        }

        if (database.isModerator(number)) {
            return sock.sendMessage(from, {
                text: stylishMessage('Addsudo', [{ label: 'Notice', value: `⚠️ @${number} is already a sudo user.` }], XD_FOOTER),
                mentions: [`${number}@s.whatsapp.net`]
            },  { quoted: msg });
        }

        database.addModerator(number);
        await react('✅');
        const mentionJid = `${number}@s.whatsapp.net`;
        await sock.sendMessage(from, {
            text: stylishMessage('Addsudo', [{ label: 'Status', value: `✅ *@${number}* has been added as a sudo user.\n\nThey can now use moderator-level commands.` }], XD_FOOTER),
            mentions: [mentionJid]
        },  { quoted: msg });
    }
};
