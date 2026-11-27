/**
 * Demote Command - Remove admin privileges
 */

const { findParticipant } = require(require('path').join(global.__CORE__, 'utils', 'jidHelper'));

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
  name: 'demote',
  aliases: ['removeadmin'],
  category: 'admin',
  description: 'Remove admin privileges from member',
  usage: '.demote @user',
  groupOnly: true,
  adminOnly: true,
  botAdminNeeded: true,
  
  async execute(sock, msg, args, extra) {
    try {
      let target;
      const ctx = msg.message?.extendedTextMessage?.contextInfo;
      const mentioned = ctx?.mentionedJid || [];
      
      if (mentioned && mentioned.length > 0) {
        target = mentioned[0];
      } else if (ctx?.participant && ctx.stanzaId && ctx.quotedMessage) {
        target = ctx.participant;
      } else {
        return await sock.sendMessage(extra.from, { text: stylishMessage('Remove admin privileges from member', [{ label: 'Error', value: 'Please mention or reply to the user to demote!' }, { label: 'Usage', value: '.demote @user' }], XD_FOOTER) }, { quoted: msg });
      }
      
      // Fetch FRESH group metadata to avoid stale cache
      const freshMetadata = await sock.groupMetadata(extra.from);
      
      // Use findParticipant for LID-aware matching with fresh metadata
      const foundParticipant = findParticipant(freshMetadata.participants, target);
      
      if (!foundParticipant) {
        return await sock.sendMessage(extra.from, { text: stylishMessage('Remove admin privileges from member', [{ label: 'Error', value: 'User not found in group!' }], XD_FOOTER) }, { quoted: msg });
      }
      
      // Check if user is admin using fresh data
      if (foundParticipant.admin !== 'admin' && foundParticipant.admin !== 'superadmin') {
        return await sock.sendMessage(extra.from, { text: stylishMessage('Remove admin privileges from member', [{ label: 'Error', value: 'This user is not an admin!' }], XD_FOOTER) }, { quoted: msg });
      }
      
      await sock.groupParticipantsUpdate(extra.from, [target], 'demote');
      
      await sock.sendMessage(extra.from, { text: stylishMessage('Remove admin privileges from member', [{ label: 'Demoted', value: `@${target.split('@')[0]} is no longer an admin!` }], XD_FOOTER), mentions: [target] }, { quoted: msg });
      
    } catch (error) {
      await sock.sendMessage(extra.from, { text: stylishMessage('Remove admin privileges from member', [{ label: 'Error', value: error.message }], XD_FOOTER) }, { quoted: msg });
    }
  }
};
