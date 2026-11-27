/**
 * Join Command
 * Makes the bot join a WhatsApp group via invite link
 * Usage: .join https://chat.whatsapp.com/XXXXXX
 */

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
  name: 'join',
  aliases: [],
  category: 'admin',
  description: 'Make the bot join a group via invite link',
  usage: '.join https://chat.whatsapp.com/XXXXXX',
  ownerOnly: true,

  async execute(sock, msg, args, extra) {
    try {
      if (!args || args.length === 0) {
        return await sock.sendMessage(extra.from, { text: stylishMessage('Join Group', [{ label: 'Usage', value: '.join https://chat.whatsapp.com/XXXXXX' }], XD_FOOTER) }, { quoted: msg });
      }

      const link = args[0].trim();

      const match = link.match(/chat\.whatsapp\.com\/([A-Za-z0-9_-]+)/);
      if (!match) {
        return await sock.sendMessage(extra.from, { text: stylishMessage('Join Group', [{ label: 'Error', value: 'Invalid invite link. It should look like: https://chat.whatsapp.com/XXXXXX' }], XD_FOOTER) }, { quoted: msg });
      }

      const inviteCode = match[1];

      await sock.sendMessage(extra.from, { react: { text: '⏳', key: msg.key } });

      const groupId = await sock.groupAcceptInvite(inviteCode);

      await sock.sendMessage(extra.from, { react: { text: '✅', key: msg.key } });

      await sock.sendMessage(extra.from, { text: stylishMessage('Join Group', [{ label: 'Joined', value: 'Successfully joined the group!' }, { label: 'Group ID', value: groupId }], XD_FOOTER) }, { quoted: msg });
    } catch (error) {
      console.error('Join command error:', error);
      await sock.sendMessage(extra.from, { react: { text: '❌', key: msg.key } }).catch(() => {});

      if (error.message?.includes('not-authorized') || error.message?.includes('401')) {
        return await sock.sendMessage(extra.from, { text: stylishMessage('Join Group', [{ label: 'Error', value: 'This invite link is invalid or has expired.' }], XD_FOOTER) }, { quoted: msg });
      }
      if (error.message?.includes('406')) {
        return await sock.sendMessage(extra.from, { text: stylishMessage('Join Group', [{ label: 'Error', value: 'The bot is already a member of this group.' }], XD_FOOTER) }, { quoted: msg });
      }
      await sock.sendMessage(extra.from, { text: stylishMessage('Join Group', [{ label: 'Error', value: 'Failed to join the group. The link may be invalid or expired.' }], XD_FOOTER) }, { quoted: msg });
    }
  }
};
