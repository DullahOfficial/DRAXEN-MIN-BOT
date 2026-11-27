/**
 * Group Info Command - Display group information
 */

const { stylishMessage } = require('../../lib/stylish');

module.exports = {
    name: 'groupinfo',
    aliases: ['ginfo'],
    category: 'general',
    description: 'Show group information',
    usage: '.groupinfo',
    groupOnly: true,
    
    async execute(sock, msg, args, extra) {
      try {
        const metadata = extra.groupMetadata;
        
        const admins = metadata.participants.filter(p => p.admin === 'admin' || p.admin === 'superadmin');
        const members = metadata.participants.filter(p => !p.admin);
        
        const created = new Date(metadata.creation * 1000).toLocaleDateString('en-GB', { timeZone: 'Asia/Karachi' });
        const adminList = admins.map((admin, index) => `${index + 1}. @${admin.id.split('@')[0]}`).join('\n');

        await sock.sendMessage(extra.from, {
          text: stylishMessage('Group Information', [
            { label: 'Name', value: metadata.subject },
            { label: 'ID', value: metadata.id },
            { label: 'Members', value: String(metadata.participants.length) },
            { label: 'Admins', value: String(admins.length) },
            { label: 'Description', value: metadata.desc || 'No description' },
            { label: 'Restricted', value: metadata.restrict ? 'Yes' : 'No' },
            { label: 'Announce', value: metadata.announce ? 'Yes' : 'No' },
            { label: 'Created', value: created },
            { label: 'Admin List', value: adminList || 'None' },
          ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*'),
          mentions: admins.map(a => a.id)
        }, { quoted: msg });
        
      } catch (error) {
        await sock.sendMessage(extra.from, { text: stylishMessage('Error', [
          { label: 'Message', value: error.message },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
      }
    }
  };
  