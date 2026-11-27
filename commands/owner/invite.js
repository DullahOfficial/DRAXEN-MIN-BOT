const database = require('../../database');
const { getBotNameSync } = require('../../lib/botIdentity');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
/**
 * Invite Command
 * Sends the current group's invite link to a phone number via DM.
 * Usage: .invite 255798952773
 */


module.exports = {
  name: 'invite',
  aliases: ['invitelink', 'sendinvite'],
  category: 'owner',
  description: 'Send the group invite link to a phone number via DM',
  usage: '.invite <number>',
  ownerOnly: true,

  async execute(sock, msg, args, extra) {
    const { from, reply, react } = extra;

    if (!from.endsWith('@g.us')) {
      return await sock.sendMessage(from, { text: stylishMessage('Invite', [{ label: 'Error', value: '❌ This command can only be used inside a group.' }], XD_FOOTER) }, { quoted: msg });
    }

    if (!args[0]) {
      return await sock.sendMessage(from, { text: stylishMessage('Invite', [{ label: 'Error', value: `❌ *Usage:* ${database.getBotSetting('prefix')}invite <number>\n\nExample: ${database.getBotSetting('prefix')}invite 255716945971` }], XD_FOOTER) }, { quoted: msg });
    }

    const number = args[0].replace(/\D/g, '');
    if (number.length < 7) {
      return await sock.sendMessage(from, { text: stylishMessage('Invite', [{ label: 'Error', value: '❌ Invalid phone number. Include the country code, e.g. 254798952773' }], XD_FOOTER) }, { quoted: msg });
    }

    const targetJid = `${number}@s.whatsapp.net`;

    try {
      const code = await sock.groupInviteCode(from);
      const link = `https://chat.whatsapp.com/${code}`;

      let groupName = 'this group';
      try {
        const meta = await sock.groupMetadata(from);
        groupName = meta.subject || 'this group';
      } catch (_) {}

      await sock.sendMessage(targetJid, {
        text:
          stylishMessage('Invite', [{ label: 'Message', value: `👋 You've been invited to join *${groupName}*!\n\n` +
          `🔗 *Group Link:*\n${link}\n\n` +
          `> Sent via ${getBotNameSync() || '𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜'}` }], XD_FOOTER)});

      await react('✅');
      await sock.sendMessage(from, { text: stylishMessage('Invite', [{ label: 'Status', value: `✅ Invite link sent to *+${number}* for *${groupName}*.` }], XD_FOOTER) }, { quoted: msg });

    } catch (error) {
      console.error('[invite] Error:', error);
      if (error.message?.includes('not-authorized') || error.message?.includes('forbidden')) {
        return await sock.sendMessage(from, { text: stylishMessage('Invite', [{ label: 'Error', value: '❌ Bot must be a group admin to fetch the invite link.' }], XD_FOOTER) }, { quoted: msg });
      }
      await sock.sendMessage(from, { text: stylishMessage('Invite', [{ label: 'Error', value: `❌ Failed to send invite: ${error.message}` }], XD_FOOTER) }, { quoted: msg });
    }
  }
};
