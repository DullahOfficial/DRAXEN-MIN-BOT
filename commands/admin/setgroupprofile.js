/**
 * Set Group Profile - Update the group's profile picture
 */

const { downloadMediaMessage } = require('@whiskeysockets/baileys');

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'setgroupprofile',
    aliases: ['sgp', 'setgrouppp', 'setgrouppic'],
    category: 'admin',
    description: "Set the group's profile picture",
    usage: '.setgroupprofile (send or reply to an image)',
    groupOnly: true,
    adminOnly: true,
    botAdminNeeded: true,

    async execute(sock, msg, args, extra) {
        const chatId = extra.from;

        try {
            let imageMessage = null;

            // Check if image is directly attached to this message
            if (msg.message?.imageMessage) {
                imageMessage = msg;
            }

            // Check if image is in a quoted/replied message
            if (!imageMessage) {
                const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
                if (quoted?.imageMessage) {
                    imageMessage = {
                        key: {
                            remoteJid: chatId,
                            fromMe: false,
                            id: msg.message.extendedTextMessage.contextInfo.stanzaId,
                            participant: msg.message.extendedTextMessage.contextInfo.participant
                        },
                        message: quoted
                    };
                }
            }

            if (!imageMessage) {
                return await sock.sendMessage(extra.from, { text: stylishMessage('Group Picture', [{ label: 'Usage', value: 'Please send an image or reply to an image with this command.' }], XD_FOOTER) }, { quoted: msg });
            }

            await sock.sendMessage(chatId, { react: { text: '🖼️', key: msg.key } });

            const buffer = await downloadMediaMessage(imageMessage, 'buffer', {}, { logger: undefined });

            await sock.updateProfilePicture(chatId, buffer);

            await sock.sendMessage(extra.from, { text: stylishMessage('Group Picture', [{ label: 'Done', value: 'Group profile picture updated successfully!' }], XD_FOOTER) }, { quoted: msg });

        } catch (error) {
            console.error('setgroupprofile error:', error);
            if (error.message?.includes('not-authorized') || error.output?.statusCode === 401) {
                return await sock.sendMessage(extra.from, { text: stylishMessage('Group Picture', [{ label: 'Error', value: 'I do not have permission to change the group picture.' }], XD_FOOTER) }, { quoted: msg });
            }
            await sock.sendMessage(extra.from, { text: stylishMessage('Group Picture', [{ label: 'Error', value: 'Failed to update group profile picture.' }], XD_FOOTER) }, { quoted: msg });
        }
    }
};
