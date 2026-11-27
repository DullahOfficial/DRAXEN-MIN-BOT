/**
 * Set Goodbye - Customize goodbye message
 */

const db = require(require('path').join(global.__CORE__, 'database'));

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
  name: 'setgoodbye',
  aliases: ['goodbyetext'],
  category: 'admin',
  desc: 'Set custom goodbye message',
  usage: 'setgoodbye <message> (use @user for member mention)',
  groupOnly: true,
  adminOnly: true,
  botAdminNeeded: true,
  execute: async (sock, msg, args) => {
    try {
      const groupId = msg.key.remoteJid;
      
      if (!args.length) {
        const groupSettings = db.getGroupSettings(groupId);
        return await sock.sendMessage(groupId, { text: stylishMessage('Goodbye Message', [{ label: 'Current', value: groupSettings.goodbyeMessage }, { label: 'Usage', value: '.setgoodbye <message>' }, { label: 'Tip', value: 'Use @user to mention the member who left' }], XD_FOOTER) });
      }
      
      const goodbyeMessage = args.join(' ');
      
      if (goodbyeMessage.length > 500) {
        return await sock.sendMessage(groupId, { text: stylishMessage('Goodbye Message', [{ label: 'Error', value: 'Goodbye message is too long! Maximum 500 characters.' }], XD_FOOTER) });
      }
      
      db.updateGroupSettings(groupId, { goodbyeMessage });
      
      await sock.sendMessage(groupId, { text: stylishMessage('Goodbye Updated', [{ label: 'Preview', value: goodbyeMessage.replace('@user', '@' + msg.key.participant.split('@')[0]) }], XD_FOOTER), mentions: [msg.key.participant] });
      
    } catch (error) {
      console.error('Set Goodbye Error:', error);
      await sock.sendMessage(msg.key.remoteJid, { text: stylishMessage('Goodbye Message', [{ label: 'Error', value: error.message }], XD_FOOTER) });
    }
  }
};
