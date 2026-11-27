/**
 * AntiBadWord Command - Filter bad words in group chats
 * Actions: kick, delete, warn
 * Manage word list: antibadword add <word> | antibadword delete <word>
 */

const database = require(require('path').join(global.__CORE__, 'database'));

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
  name: 'antibadword',
  aliases: ['abw', 'badword'],
  category: 'admin',
  description: 'Filter bad/offensive words in group with kick, delete, or warn action',
  usage: '.antibadword <on/off/set/list/add/delete>',
  groupOnly: true,
  adminOnly: true,
  botAdminNeeded: true,

  async execute(sock, msg, args, extra) {
    try {
      const { from, reply } = extra;

      if (!args[0]) {
        const settings = database.getGroupSettings(from);
        const status = settings.antibadword ? 'ON' : 'OFF';
        const action = settings.antibadwordAction || 'warn';
        const words = database.getBadWords(from);
        return await sock.sendMessage(from, { text: stylishMessage('AntiBadWord', [{ label: 'Status', value: settings.antibadword ? 'ON' : 'OFF' }, { label: 'Action', value: settings.antibadwordAction || 'warn' }, { label: 'Bad Words', value: `${words.length} word(s)` }, { label: 'Usage', value: '.antibadword on / off / set kick|delete|warn / add <word> / delete <word> / list' }], XD_FOOTER) }, { quoted: msg });
      }

      const opt = args[0].toLowerCase();

      if (opt === 'on') {
        if (database.getGroupSettings(from).antibadword) {
          return await sock.sendMessage(from, { text: stylishMessage('AntiBadWord', [{ label: 'Status', value: 'Already ON' }], XD_FOOTER) }, { quoted: msg });
        }
        database.updateGroupSettings(from, { antibadword: true });
        return await sock.sendMessage(from, { text: stylishMessage('AntiBadWord', [{ label: 'Status', value: 'Turned ON' }], XD_FOOTER) }, { quoted: msg });
      }

      if (opt === 'off') {
        database.updateGroupSettings(from, { antibadword: false });
        return await sock.sendMessage(from, { text: stylishMessage('AntiBadWord', [{ label: 'Status', value: 'Turned OFF' }], XD_FOOTER) }, { quoted: msg });
      }

      if (opt === 'set') {
        if (!args[1]) {
          return await sock.sendMessage(from, { text: stylishMessage('AntiBadWord', [{ label: 'Usage', value: '.antibadword set kick | delete | warn' }], XD_FOOTER) }, { quoted: msg });
        }
        const action = args[1].toLowerCase();
        if (!['kick', 'delete', 'warn'].includes(action)) {
          return await sock.sendMessage(from, { text: stylishMessage('AntiBadWord', [{ label: 'Error', value: 'Invalid action. Choose one of: kick, delete, warn' }], XD_FOOTER) }, { quoted: msg });
        }
        database.updateGroupSettings(from, {
          antibadwordAction: action,
          antibadword: true
        });
        return await sock.sendMessage(from, { text: stylishMessage('AntiBadWord', [{ label: 'Action', value: `Set to ${action} (and turned ON)` }], XD_FOOTER) }, { quoted: msg });
      }

      if (opt === 'add') {
        if (!args[1]) {
          return await sock.sendMessage(from, { text: stylishMessage('AntiBadWord', [{ label: 'Usage', value: '.antibadword add <word>' }], XD_FOOTER) }, { quoted: msg });
        }
        const word = args[1].toLowerCase().trim();
        const added = database.addBadWord(from, word);
        if (added) {
          return await sock.sendMessage(from, { text: stylishMessage('AntiBadWord', [{ label: 'Added', value: `"${word}" has been added to the bad words list.` }], XD_FOOTER) }, { quoted: msg });
        }
        return await sock.sendMessage(from, { text: stylishMessage('AntiBadWord', [{ label: 'Exists', value: `"${word}" is already in the bad words list.` }], XD_FOOTER) }, { quoted: msg });
      }

      if (opt === 'delete' || opt === 'remove') {
        if (!args[1]) {
          return await sock.sendMessage(from, { text: stylishMessage('AntiBadWord', [{ label: 'Usage', value: '.antibadword delete <word>' }], XD_FOOTER) }, { quoted: msg });
        }
        const word = args[1].toLowerCase().trim();
        const removed = database.removeBadWord(from, word);
        if (removed) {
          return await sock.sendMessage(from, { text: stylishMessage('AntiBadWord', [{ label: 'Removed', value: `"${word}" has been removed from the bad words list.` }], XD_FOOTER) }, { quoted: msg });
        }
        return await sock.sendMessage(from, { text: stylishMessage('AntiBadWord', [{ label: 'Not Found', value: `"${word}" was not found in the bad words list.` }], XD_FOOTER) }, { quoted: msg });
      }

      if (opt === 'list') {
        const words = database.getBadWords(from);
        if (!words.length) {
          return await sock.sendMessage(from, { text: stylishMessage('Bad Words List', [{ label: 'List', value: 'Empty. Add words using: .antibadword add <word>' }], XD_FOOTER) }, { quoted: msg });
        }
        return await sock.sendMessage(from, { text: stylishMessage('Bad Words List', [{ label: 'Count', value: `${words.length} word(s)` }, { label: 'Words', value: words.join(', ') }, { label: 'Remove', value: '.antibadword delete <word>' }], XD_FOOTER) }, { quoted: msg });
      }

      return await sock.sendMessage(from, { text: stylishMessage('AntiBadWord', [{ label: 'Usage', value: 'Unknown option. Use .antibadword to see usage.' }], XD_FOOTER) }, { quoted: msg });

    } catch (error) {
      await sock.sendMessage(from, { text: stylishMessage('AntiBadWord', [{ label: 'Error', value: error.message }], XD_FOOTER) }, { quoted: msg });
    }
  }
};
