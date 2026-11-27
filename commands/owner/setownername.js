const fs = require('fs');
const path = require('path');
const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
  name: 'setownername',
  aliases: ['setowner'],
  category: 'owner',
  description: 'Change the bot owner display name',
  usage: '.setownername <new name>',
  ownerOnly: true,

  async execute(sock, msg, args, extra) {
    try {
      let newName = '';

      const quotedMsg = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      if (quotedMsg) {
        newName = (quotedMsg.conversation || quotedMsg.extendedTextMessage?.text || '').trim();
      } else {
        newName = args.join(' ').trim();
      }

      if (!newName) {
        const current = Array.isArray(database.getOwnerNames()) ? database.getOwnerNames()[0] : database.getOwnerNames();
        return sock.sendMessage(extra.from, { text: stylishMessage('Set Owner Name', [
          { label: 'Current', value: current },
          { label: 'Usage', value: `${database.getBotSetting('prefix')}setownername <new name>` }
        ], XD_FOOTER) }, { quoted: msg });
      }

      if (newName.length > 50) {
        return sock.sendMessage(extra.from, { text: stylishMessage('Set Owner Name', [
          { label: 'Error', value: 'Owner name must be 50 characters or less!' }
        ], XD_FOOTER) }, { quoted: msg });
      }

      // Assign, do not mutate. database.getOwnerNames() is a getter that builds a
      // fresh array from SQLite, so `database.getOwnerNames()[0] = x` would change a
      // throwaway copy. Assigning goes through the setter and persists.
      database.setOwnerNames([newName]);

      await sock.sendMessage(extra.from, { text: stylishMessage('Set Owner Name', [
        { label: 'Status', value: `Owner name changed to: ${newName}` }
      ], XD_FOOTER) }, { quoted: msg });
    } catch (error) {
      await sock.sendMessage(extra.from, { text: stylishMessage('Set Owner Name', [
        { label: 'Error', value: error.message }
      ], XD_FOOTER) }, { quoted: msg });
    }
  }
};
