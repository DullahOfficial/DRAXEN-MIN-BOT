const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
/**
 * Broadcast Command - Send message to all chats
 */

module.exports = {
    name: 'broadcast',
    aliases: ['bc'],
    category: 'owner',
    description: 'Broadcast message to all chats',
    usage: '.broadcast <message>',
    ownerOnly: true,
    
    async execute(sock, msg, args, extra) {
      try {
        if (args.length === 0) {
          return await sock.sendMessage(extra.from, { text: stylishMessage('Broadcast', [{ label: 'Error', value: '❌ Usage: .broadcast <message>\n\nExample: .broadcast Hello everyone!' }], XD_FOOTER) }, { quoted: msg });
        }
        
        const message = args.join(' ');
        
        const chats = await sock.groupFetchAllParticipating();
        const groups = Object.values(chats);
        
        let success = 0;
        let failed = 0;
        
        for (const group of groups) {
          try {
            await sock.sendMessage(group.id, {
              text: stylishMessage('Broadcast', [{ label: 'Message', value: `\n${message}\n\n> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*` }], XD_FOOTER)});
            success++;
          } catch (e) {
            failed++;
          }
        }
        
        await sock.sendMessage(extra.from, { text: stylishMessage('Broadcast', [{ label: 'Status', value: `✅ Broadcast complete!\n\n✅ Success: ${success}\n❌ Failed: ${failed}` }], XD_FOOTER) }, { quoted: msg });
        
      } catch (error) {
        await sock.sendMessage(extra.from, { text: stylishMessage('Broadcast', [{ label: 'Error', value: `❌ Error: ${error.message}` }], XD_FOOTER) }, { quoted: msg });
      }
    }
  };
  
