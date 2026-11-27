/**
 * Get Group Description - Fetch the group's current description
 */

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'getgroupdesc',
    aliases: ['groupdesc', 'gdesc', 'description'],
    category: 'admin',
    description: "Get the group's description",
    usage: '.getgroupdesc',
    groupOnly: true,

    async execute(sock, msg, args, extra) {
        const chatId = extra.from;

        try {
            const metadata = extra.groupMetadata;
            const desc = metadata.desc?.trim();
            const groupName = metadata.subject || 'This group';

            if (!desc) {
                return await sock.sendMessage(chatId, { text: stylishMessage("Get the group's description", [{ label: 'Group', value: groupName }, { label: 'Info', value: 'No description set.' }], XD_FOOTER) }, { quoted: msg });
            }

            const createdAt = metadata.descTime
                ? new Date(metadata.descTime * 1000).toLocaleString('en-GB', { timeZone: 'Asia/Karachi' })
                : 'Unknown';

            const setBy = metadata.descOwner
                ? `@${metadata.descOwner.split('@')[0]}`
                : 'Unknown';

            let text = `📋 *Group Description*\n\n`;
            text += `🏷️ Group: *${groupName}*\n`;
            text += `🕒 Set on: ${createdAt}\n`;
            text += `👤 Set by: ${setBy}\n\n`;
            text += `📝 ${desc}`;

            const mentions = metadata.descOwner ? [metadata.descOwner] : [];

            await sock.sendMessage(chatId, { text: stylishMessage("Get the group's description", [{ label: 'Group', value: groupName }, { label: 'Set on', value: createdAt }, { label: 'Set by', value: setBy }, { label: 'Description', value: desc }], XD_FOOTER), mentions }, { quoted: msg });

        } catch (error) {
            console.error('getgroupdesc error:', error);
            await sock.sendMessage(chatId, { text: stylishMessage("Get the group's description", [{ label: 'Error', value: 'Failed to fetch group description.' }], XD_FOOTER) }, { quoted: msg });
        }
    }
};
