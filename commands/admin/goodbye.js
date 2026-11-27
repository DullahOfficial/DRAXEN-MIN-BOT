/**
 * Goodbye - Enable/disable goodbye messages
 */

const db = require(require('path').join(global.__CORE__, 'database'));

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
  name: 'goodbye',
  aliases: ['goodbyeon', 'goodbyeoff'],
  category: 'admin',
  desc: 'Enable/disable goodbye messages',
  usage: 'goodbye on/off',
  groupOnly: true,
  adminOnly: true,
  botAdminNeeded: true,
  execute: async (sock, msg, args) => {
    try {
      const groupId = msg.key.remoteJid;
      const action = args[0]?.toLowerCase();
      
      if (!action || !['on', 'off'].includes(action)) {
        const groupSettings = db.getGroupSettings(groupId);
        const status = groupSettings.goodbye ? '✅ Enabled' : '❌ Disabled';
        return await sock.sendMessage(groupId, { text: stylishMessage('Enable/disable goodbye messages', [{ label: 'Status', value: status }, { label: 'Message', value: groupSettings.goodbyeMessage }, { label: 'Usage', value: '.goodbye on/off' }, { label: 'Tip', value: 'To customize: .setgoodbye <message>' }], XD_FOOTER) }, { quoted: msg });
      }
      
      const enable = action === 'on';
      db.updateGroupSettings(groupId, { goodbye: enable });
      
      await sock.sendMessage(groupId, { text: stylishMessage('Enable/disable goodbye messages', [{ label: 'Status', value: `Goodbye messages ${enable ? 'enabled' : 'disabled'}` }, ...(enable ? [{ label: 'Note', value: 'Leaving members will now receive goodbye messages.' }] : [])], XD_FOOTER) }, { quoted: msg });
      
    } catch (error) {
      console.error('Goodbye Error:', error);
      await sock.sendMessage(msg.key.remoteJid, { text: stylishMessage('Enable/disable goodbye messages', [{ label: 'Error', value: error.message }], XD_FOOTER) }, { quoted: msg });
    }
  }
};
