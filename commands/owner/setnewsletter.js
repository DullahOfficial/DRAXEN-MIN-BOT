/**
 * SetNewsletter Command - Owner only
 * Set or change the newsletter JID for menu forwarding
 */

const database = require('../../database');
const { getBotNameSync } = require('../../lib/botIdentity');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
  name: 'setnewsletter',
  aliases: ['setnl', 'setchannel'],
  category: 'owner',
  description: 'Set or change the newsletter JID for menu forwarding (owner only)',
  usage: '.setnewsletter <newsletter JID>',
  ownerOnly: true,
  adminOnly: false,
  groupOnly: false,
  botAdminOnly: false,
  
  async execute(sock, msg, args, extra) {
    try {
      const chatId = extra.from;
      let newsletterJid = '';
      
      // Check if we're currently in a newsletter chat
      if (msg.key.remoteJid && msg.key.remoteJid.endsWith('@newsletter')) {
        newsletterJid = msg.key.remoteJid;
      }
      // Check if replying to a message
      else if (msg.message?.extendedTextMessage?.contextInfo?.quotedMessage) {
        const contextInfo = msg.message.extendedTextMessage.contextInfo;
        
        // Recursive function to search for newsletter JID in any field
        const findNewsletterJid = (obj, depth = 0) => {
          if (depth > 5 || !obj || typeof obj !== 'object') return null;
          
          for (const key in obj) {
            const value = obj[key];
            if (typeof value === 'string' && value.endsWith('@newsletter')) {
              return value;
            }
            if (typeof value === 'object' && value !== null) {
              const found = findNewsletterJid(value, depth + 1);
              if (found) return found;
            }
          }
          return null;
        };
        
        // Search entire contextInfo object for any @newsletter JID
        newsletterJid = findNewsletterJid(contextInfo);
        
        // If we still don't have a newsletter JID, show error
        if (!newsletterJid) {
          return sock.sendMessage(extra.from, { text: stylishMessage('Set Newsletter', [
          { label: 'Error', value: 'The replied message is not from a newsletter!' },
          { label: 'Tip', value: 'Please reply to a newsletter message or provide a newsletter JID directly.' }
        ], XD_FOOTER) }, { quoted: msg });
        }
      } else if (args[0]) {
        // Get JID from command arguments
        newsletterJid = args[0].trim();
      } else {
        // Show current status
        const currentJid = database.getBotSetting('newsletterJid') || 'Not set';
        return sock.sendMessage(extra.from, { text: stylishMessage('Newsletter Configuration', [
          { label: 'Current Newsletter JID', value: currentJid },
          { label: 'Newsletter Name', value: getBotNameSync() },
          { label: 'Usage', value: '.setnewsletter <newsletter JID>' },
          { label: 'Tip', value: 'Or reply to a newsletter message with .setnewsletter' },
          { label: 'Example', value: '.setnewsletter 120363402252728845@newsletter' }
        ], XD_FOOTER) }, { quoted: msg });
      }
      
      // Validate JID format (should end with @newsletter)
      if (!newsletterJid.endsWith('@newsletter')) {
        return sock.sendMessage(extra.from, { text: stylishMessage('Set Newsletter', [
        { label: 'Error', value: 'Invalid newsletter JID format!' },
        { label: 'Tip', value: 'Newsletter JID must end with @newsletter' },
        { label: 'Example', value: '120363402252728845@newsletter' }
      ], XD_FOOTER) }, { quoted: msg });
      }
      
      // Persisted below through the config setter, which writes to SQLite.

      // Update in-memory config
      database.setBotSetting('newsletterJid', newsletterJid);
      
      await sock.sendMessage(extra.from, { text: stylishMessage('Set Newsletter', [
        { label: 'Status', value: 'Newsletter JID updated successfully!' },
        { label: 'Newsletter JID', value: newsletterJid },
        { label: 'Newsletter Name', value: getBotNameSync() },
        { label: 'Note', value: 'The menu will now forward from this newsletter.' }
      ], XD_FOOTER) }, { quoted: msg });
      
    } catch (error) {
      console.error('SetNewsletter command error:', error);
      await sock.sendMessage(extra.from, { text: stylishMessage('Set Newsletter', [
        { label: 'Error', value: `Failed to set newsletter JID: ${error.message}` }
      ], XD_FOOTER) }, { quoted: msg });
    }
  }
};

