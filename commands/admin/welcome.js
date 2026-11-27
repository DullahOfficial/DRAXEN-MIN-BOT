/**testing my push site 
 * Welcome - Enable/disable welcome messages
 */

const db = require('../../database');

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
  name: 'welcome',
  aliases: ['welcomeon', 'welcomeoff'],
  category: 'admin',
  desc: 'Enable/disable welcome messages',
  usage: 'welcome on/off',
  groupOnly: true,
  adminOnly: true,
  botAdminNeeded: true,
  execute: async (sock, msg, args) => {
    try {
      const groupId = msg.key.remoteJid;
      const action = args[0]?.toLowerCase();
      
      if (!action || !['on', 'off'].includes(action)) {
        const groupSettings = db.getGroupSettings(groupId);
        const status = groupSettings.welcome ? '✅ Enabled' : '❌ Disabled';
        return await sock.sendMessage(groupId, { text: stylishMessage('Enable/disable welcome messages', [{ label: 'Status', value: status }, { label: 'Message', value: groupSettings.welcomeMessage }, { label: 'Usage', value: '.welcome on/off' }, { label: 'Tip', value: 'To customize: .setwelcome <message>' }], XD_FOOTER) }, { quoted: msg });
      }
      
      const enable = action === 'on';
      db.updateGroupSettings(groupId, { welcome: enable });
      
      await sock.sendMessage(groupId, { text: stylishMessage('Enable/disable welcome messages', [{ label: 'Status', value: `Welcome messages ${enable ? 'enabled' : 'disabled'}` }, ...(enable ? [{ label: 'Note', value: 'New members will now receive welcome messages.' }] : [])], XD_FOOTER) }, { quoted: msg });
      
    } catch (error) {
      console.error('Welcome Error:', error);
      await sock.sendMessage(msg.key.remoteJid, { text: stylishMessage('Enable/disable welcome messages', [{ label: 'Error', value: error.message }], XD_FOOTER) }, { quoted: msg });
    }
  }
};
