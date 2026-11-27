/**
 * Group Link Command - Get group invite link
 */

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'grouplink',
    aliases: ['link', 'gclink'],
    category: 'admin',
    description: 'Get group invite link',
    usage: '.grouplink',
    groupOnly: true,
    adminOnly: true,
    botAdminNeeded: true,
    
    async execute(sock, msg, args, extra) {
      try {
        const code = await sock.groupInviteCode(extra.from);
        const link = `https://chat.whatsapp.com/${code}`;
        
        let text = `🔗 *GROUP INVITE LINK*\n\n`;
        text += `📱 Group: ${extra.groupMetadata.subject}\n`;
        text += `🔗 Link: ${link}\n\n`;
        text += `⚠️ Don't share this link publicly!`;
        
        await sock.sendMessage(extra.from, { text: stylishMessage('Group Invite Link', [{ label: 'Group', value: extra.groupMetadata?.subject || 'This group' }, { label: 'Link', value: link }, { label: 'Warning', value: "Don't share this link publicly!" }], XD_FOOTER) }, { quoted: msg });
        
      } catch (error) {
        await sock.sendMessage(extra.from, { text: stylishMessage('Group Link', [{ label: 'Error', value: error.message }], XD_FOOTER) }, { quoted: msg });
      }
    }
  };
  
