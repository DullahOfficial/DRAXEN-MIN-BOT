const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
  name: 'setownernumber',
  aliases: ['setowner_number', 'setown'],
  category: 'owner',
  description: 'Change the bot owner number',
  usage: '.setownernumber <number>',
  ownerOnly: true,

  async execute(sock, msg, args, extra) {
    try {
      let newNumber = '';

      const mentioned = msg?.message?.extendedTextMessage?.contextInfo?.mentionedJid;
      if (mentioned && mentioned.length > 0) {
        newNumber = mentioned[0].split('@')[0];
      } else if (args.length > 0) {
        newNumber = args[0].replace(/[^0-9]/g, '');
      }

      if (!newNumber) {
        const current = database.getOwners();
        const shown = current.length ? current.map(n => `*${n}*`).join(', ') : '_none set_';
        return sock.sendMessage(extra.from, { text: stylishMessage('Set Owner Number', [
          { label: 'Current', value: shown },
          { label: 'Usage', value: `${database.getBotSetting('prefix')}setownernumber <number>` },
          { label: 'By mention', value: `${database.getBotSetting('prefix')}setownernumber @mention` },
          { label: 'Note', value: 'This replaces the entire owner list. Only needed when the bot runs on a different number from yours — the paired account is claimed automatically.' }
        ], XD_FOOTER) }, { quoted: msg });
      }

      if (newNumber.length < 7 || newNumber.length > 15) {
        return sock.sendMessage(extra.from, { text: stylishMessage('Set Owner Number', [
          { label: 'Error', value: 'Invalid phone number! Must be 7-15 digits.' }
        ], XD_FOOTER) }, { quoted: msg });
      }

      // Replace the whole list. This used to rewrite only slot [0] of the
      // hardcoded array in config.js, silently leaving the remaining entries
      // as owners, and the file was overwritten on the next boot anyway.
      // SQLite lives in a directory the loader preserves, so this persists.
      // 'command' marks this as deliberate, so the startup claim will never
      // replace it even if the bot is later paired to a different account.
      database.setOwners([newNumber], 'command');

      await sock.sendMessage(extra.from, { text: stylishMessage('Set Owner Number', [
        { label: 'Status', value: `Owner set to: ${newNumber}` },
        { label: 'Note', value: 'Any previous owners have been removed.' }
      ], XD_FOOTER) }, { quoted: msg });
    } catch (error) {
      await sock.sendMessage(extra.from, { text: stylishMessage('Set Owner Number', [
        { label: 'Error', value: error.message }
      ], XD_FOOTER) }, { quoted: msg });
    }
  }
};
