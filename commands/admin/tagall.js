/**
 * Tag All Command - Mention all group members
 */

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'tagall',
    aliases: ['mentionall', 'everyone'],
    category: 'admin',
    description: 'Tag all group members',
    usage: '.tagall <message>',
    groupOnly: true,
    adminOnly: false,
    botAdminNeeded: false,
    
    async execute(sock, msg, args, extra) {
      try {
        const message = args.join(' ') || 'Everyone!';
        
        const participants = extra.groupMetadata.participants.map(p => p.id);
        
        await sock.sendMessage(extra.from, { text: stylishMessage('Tag all group members', [{ label: 'Announcement', value: message }, { label: 'Tagged', value: participants.map((participant, index) => `${index + 1}. @${participant.split('@')[0]}`).join('\n') }], XD_FOOTER), mentions: participants }, { quoted: msg });
        
      } catch (error) {
        await sock.sendMessage(extra.from, { text: stylishMessage('Tag all group members', [{ label: 'Error', value: error.message }], XD_FOOTER) }, { quoted: msg });
      }
    }
  };
  
