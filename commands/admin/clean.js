/**
 * Clean Command - Delete messages in group
 */

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
  name: 'clean',
  aliases: ['purge', 'clear'],
  category: 'admin',
  description: 'Clean messages (all or from specific user if replied)',
  usage: '.clean <number>',
  groupOnly: true,
  adminOnly: true,
  botAdminNeeded: true,
  
  async execute(sock, msg, args, extra) {
    try {
      const count = parseInt(args[0]);
      if (!count || count < 1 || count > 100) {
        return await sock.sendMessage(extra.from, { text: stylishMessage('Clean', [{ label: 'Usage', value: '.clean <number 1-100> — reply to a user to clean only their messages' }], XD_FOOTER) }, { quoted: msg });
      }

      const jid = extra.from;
      const { store } = require(require('path').join(global.__ROOT__, 'index'));
      
      // Check if message is a reply
      const quotedMsg = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const quotedParticipant = msg.message?.extendedTextMessage?.contextInfo?.participant;

      // store.messages is a Map (jid -> Map<msgId, msg>)
      const msgs = store.messages?.get?.(jid);
      if (!msgs || msgs.size === 0) {
        return await sock.sendMessage(extra.from, { text: stylishMessage('Clean', [{ label: 'Error', value: 'No stored messages found to delete.' }], XD_FOOTER) }, { quoted: msg });
      }

      let messagesToDelete = [];

      if (quotedMsg && quotedParticipant) {
        // Mode: Delete specific user's messages
        messagesToDelete = [...msgs.values()]
          .filter(m => {
            const sender = m.key.participant || m.key.remoteJid;
            return sender === quotedParticipant;
          })
          .sort((a, b) => (b.messageTimestamp || 0) - (a.messageTimestamp || 0))
          .slice(0, count);
      } else {
        // Mode: Delete last N messages from chat
        messagesToDelete = [...msgs.values()]
          .sort((a, b) => (b.messageTimestamp || 0) - (a.messageTimestamp || 0))
          .slice(0, count);
      }

      let deleted = 0;
      for (const m of messagesToDelete) {
        try {
          await sock.sendMessage(jid, { delete: m.key });
          deleted++;
          // Small delay to avoid rate limiting
          await new Promise(resolve => setTimeout(resolve, 300));
        } catch (err) {
          console.error('[clean] delete error:', err.message);
        }
      }
      
    } catch (e) {
      console.error('[clean cmd] error:', e);
      await sock.sendMessage(extra.from, { text: stylishMessage('Clean', [{ label: 'Error', value: 'Failed to clean messages.' }], XD_FOOTER) }, { quoted: msg });
    }
  }
};
