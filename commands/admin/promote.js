/**
 * Promote Command - Make member admin
 */

const { findParticipant } = require(require('path').join(global.__CORE__, 'utils', 'jidHelper'));

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
  name: 'promote',
  aliases: ['makeadmin'],
  category: 'admin',
  description: 'Promote member to admin',
  usage: '.promote @user',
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
        return await sock.sendMessage(extra.from, { text: stylishMessage('Promote member to admin', [{ label: 'Error', value: 'Please mention or reply to the user to promote!' }, { label: 'Usage', value: '.promote @user' }], XD_FOOTER) }, { quoted: msg });
      }
      
      // Fetch FRESH group metadata to avoid stale cache
      const freshMetadata = await sock.groupMetadata(extra.from);
      
      // Use findParticipant for LID-aware matching with fresh metadata
      const foundParticipant = findParticipant(freshMetadata.participants, target);
      
      if (!foundParticipant) {
        return await sock.sendMessage(extra.from, { text: stylishMessage('Promote member to admin', [{ label: 'Error', value: 'User not found in group!' }], XD_FOOTER) }, { quoted: msg });
      }
      
      // Check if already admin using fresh data
      if (foundParticipant.admin === 'admin' || foundParticipant.admin === 'superadmin') {
        return await sock.sendMessage(extra.from, { text: stylishMessage('Promote member to admin', [{ label: 'Error', value: 'This user is already an admin!' }], XD_FOOTER) }, { quoted: msg });
      }
      
      await sock.groupParticipantsUpdate(extra.from, [target], 'promote');
      
      await sock.sendMessage(extra.from, { text: stylishMessage('Promote member to admin', [{ label: 'Promoted', value: `@${target.split('@')[0]} is now an admin!` }], XD_FOOTER), mentions: [target] }, { quoted: msg });
      
    } catch (error) {
      await sock.sendMessage(extra.from, { text: stylishMessage('Promote member to admin', [{ label: 'Error', value: error.message }], XD_FOOTER) }, { quoted: msg });
    }
  }
};
