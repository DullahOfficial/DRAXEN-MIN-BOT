const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
/**
 * Leave Command
 * Makes the bot leave the current group
 * Owner/Sudo only to prevent abuse
 */

module.exports = {
    name: 'leave',
    aliases: ['left', 'bye'],
    category: 'admin',
    description: 'Make the bot leave the current group',
    usage: '.leave',
    groupOnly: true,
    ownerOnly: true,

    async execute(sock, msg, args, extra) {
        try {
            await sock.sendMessage(extra.from, { text: stylishMessage('Leave', [{ label: 'Message', value: '👋 Goodbye everyone! Leaving the group now...' }], XD_FOOTER) }, { quoted: msg });
            await sock.groupLeave(extra.from);
        } catch (error) {
            console.error('Leave command error:', error);
            await sock.sendMessage(extra.from, { text: stylishMessage('Leave', [{ label: 'Error', value: '❌ Failed to leave the group.' }], XD_FOOTER) }, { quoted: msg });
        }
    }
};
