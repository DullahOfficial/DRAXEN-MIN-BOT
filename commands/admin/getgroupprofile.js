/**
 * Get Group Profile - Fetch the group's profile picture
 */

const axios = require('axios');

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'getgroupprofile',
    aliases: ['ggp', 'grouppp', 'groupphoto'],
    category: 'admin',
    description: "Get the group's profile picture",
    usage: '.getgroupprofile',
    groupOnly: true,

    async execute(sock, msg, args, extra) {
        const chatId = extra.from;

        try {
            const ppUrl = await sock.profilePictureUrl(chatId, 'image');

            if (!ppUrl) {
                return await sock.sendMessage(extra.from, { text: stylishMessage('Group Picture', [{ label: 'Error', value: 'This group has no profile picture set.' }], XD_FOOTER) }, { quoted: msg });
            }

            const response = await axios.get(ppUrl, { responseType: 'arraybuffer' });
            const buffer = Buffer.from(response.data);

            await sock.sendMessage(chatId, {
                image: buffer,
                caption: `🖼️ *Group Profile Picture*\n📋 Group: ${extra.groupMetadata.subject}`
            }, { quoted: msg });

        } catch (error) {
            if (error.message?.includes('item-not-found') || error.output?.statusCode === 404) {
                return await sock.sendMessage(extra.from, { text: stylishMessage('Group Picture', [{ label: 'Error', value: 'This group has no profile picture set.' }], XD_FOOTER) }, { quoted: msg });
            }
            console.error('getgroupprofile error:', error);
            await sock.sendMessage(extra.from, { text: stylishMessage('Group Picture', [{ label: 'Error', value: 'Failed to fetch group profile picture.' }], XD_FOOTER) }, { quoted: msg });
        }
    }
};
