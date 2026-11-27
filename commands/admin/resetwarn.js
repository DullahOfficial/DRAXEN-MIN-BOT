/**
 * ResetWarn Command - Reset warnings for a user
 */

const database = require(require('path').join(global.__CORE__, 'database'));

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
  name: 'resetwarn',
  aliases: ['resetwarning', 'clearwarn', 'unwarn', 'delwarn'],
  category: 'admin',
  description: 'Reset all warnings for a user',
  usage: '.resetwarn @user',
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
        return await sock.sendMessage(extra.from, { text: stylishMessage('Reset Warnings', [{ label: 'Usage', value: 'Please mention or reply to the user to reset warnings! Example: .resetwarn @user' }], XD_FOOTER) }, { quoted: msg });
      }
      
      // Get current warnings before clearing
      const currentWarnings = database.getWarnings(extra.from, target);
      
      if (currentWarnings.count === 0) {
        return await sock.sendMessage(extra.from, { text: stylishMessage('Reset Warnings', [{ label: 'User', value: `@${target.split('@')[0]} has no warnings to reset.` }], XD_FOOTER) }, { quoted: msg });
      }
      
      // Clear all warnings
      database.clearWarnings(extra.from, target);
      
      await sock.sendMessage(extra.from, { text: stylishMessage('Warnings Reset', [{ label: 'User', value: `@${target.split('@')[0]}` }, { label: 'Previous Warnings', value: `${currentWarnings.count}` }, { label: 'Status', value: 'All warnings have been cleared.' }], XD_FOOTER), mentions: [target] }, { quoted: msg });
      
    } catch (error) {
      console.error('ResetWarn command error:', error);
      await sock.sendMessage(extra.from, { text: stylishMessage('Reset Warnings', [{ label: 'Error', value: error.message }], XD_FOOTER) }, { quoted: msg });
    }
  }
};

