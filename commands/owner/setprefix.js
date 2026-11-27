/**
 * Set Prefix — persists via database/bot-settings.json
 */
const db = require('../../database');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ q𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
  name: 'setprefix',
  aliases: ['prefix'],
  category: 'owner',
  description: 'Change bot command prefix. Use "none" for no prefix.',
  usage: '.setprefix <new prefix | none>',
  ownerOnly: true,

  async execute(sock, msg, args, extra) {
    try {
      if (args.length === 0) {
        const current = db.getBotSetting('prefix') || '(none)';
        return sock.sendMessage(extra.from, { text: stylishMessage('Set Prefix', [
          { label: 'Current prefix', value: current },
          { label: 'Usage', value: `${db.getBotSetting('prefix') || ''}setprefix <new prefix>` },
          { label: 'Tip', value: `Use ${db.getBotSetting('prefix') || ''}setprefix none to remove the prefix.` }
        ], XD_FOOTER) }, { quoted: msg });
      }

      const input = args[0].toLowerCase();
      const newPrefix = input === 'none' ? '' : args[0];

      if (newPrefix.length > 3) {
        return sock.sendMessage(extra.from, { text: stylishMessage('Set Prefix', [
          { label: 'Error', value: 'Prefix must be 1-3 characters long!' }
        ], XD_FOOTER) }, { quoted: msg });
      }

      // Persist to database and update runtime config
      db.setBotSetting('prefix', newPrefix);
      db.setBotSetting('prefix', newPrefix);

      if (newPrefix === '') {
        await sock.sendMessage(extra.from, { text: stylishMessage('Set Prefix', [
          { label: 'Status', value: 'Prefix removed! Commands now work without a prefix.' },
          { label: 'Example', value: 'menu, ping, help' }
        ], XD_FOOTER) }, { quoted: msg });
      } else {
        await sock.sendMessage(extra.from, { text: stylishMessage('Set Prefix', [
          { label: 'Status', value: `Prefix changed to: ${newPrefix}` },
          { label: 'New command format', value: `${newPrefix}command` }
        ], XD_FOOTER) }, { quoted: msg });
      }
    } catch (error) {
      await sock.sendMessage(extra.from, { text: stylishMessage('Set Prefix', [
        { label: 'Error', value: error.message }
      ], XD_FOOTER) }, { quoted: msg });
    }
  }
};
