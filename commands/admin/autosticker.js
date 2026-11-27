/**
 * AutoSticker Command - Enable or disable auto-sticker conversion
 */

const database = require(require('path').join(global.__CORE__, 'database'));

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
  name: 'autosticker',
  aliases: ['autos', 'asticker'],
  category: 'admin',
  description: 'Enable or disable auto-sticker conversion (images/videos automatically become stickers)',
  usage: '.autosticker <on/off>',
  groupOnly: true,
  adminOnly: true,
  botAdminNeeded: false,
  
  async execute(sock, msg, args, extra) {
    try {
      if (!args[0]) {
        const settings = database.getGroupSettings(extra.from);
        const status = settings.autosticker ? 'ON' : 'OFF';
        return await sock.sendMessage(extra.from, { text: stylishMessage('Enable or disable auto-sticker conversion', [{ label: 'Status', value: settings.autosticker ? 'ON' : 'OFF' }, { label: 'Usage', value: '.autosticker on / off' }], XD_FOOTER) }, { quoted: msg });
      }
      
      const opt = args[0].toLowerCase();
      
      if (opt === 'on') {
        if (database.getGroupSettings(extra.from).autosticker) {
          return await sock.sendMessage(extra.from, { text: stylishMessage('Enable or disable auto-sticker conversion', [{ label: 'Status', value: 'Already ON' }], XD_FOOTER) }, { quoted: msg });
        }
        database.updateGroupSettings(extra.from, { autosticker: true });
        return await sock.sendMessage(extra.from, { text: stylishMessage('Enable or disable auto-sticker conversion', [{ label: 'Status', value: 'Turned ON' }, { label: 'Note', value: 'All images and videos will now automatically be converted to stickers!' }], XD_FOOTER) }, { quoted: msg });
      }
      
      if (opt === 'off') {
        if (!database.getGroupSettings(extra.from).autosticker) {
          return await sock.sendMessage(extra.from, { text: stylishMessage('Enable or disable auto-sticker conversion', [{ label: 'Status', value: 'Already OFF' }], XD_FOOTER) }, { quoted: msg });
        }
        database.updateGroupSettings(extra.from, { autosticker: false });
        return await sock.sendMessage(extra.from, { text: stylishMessage('Enable or disable auto-sticker conversion', [{ label: 'Status', value: 'Turned OFF' }], XD_FOOTER) }, { quoted: msg });
      }
      
      return await sock.sendMessage(extra.from, { text: stylishMessage('Enable or disable auto-sticker conversion', [{ label: 'Usage', value: '.autosticker on / off' }], XD_FOOTER) }, { quoted: msg });
    } catch (error) {
      console.error('[AutoSticker Command Error]:', error);
      return await sock.sendMessage(extra.from, { text: stylishMessage('Enable or disable auto-sticker conversion', [{ label: 'Error', value: error.message }], XD_FOOTER) }, { quoted: msg });
    }
  }
};

