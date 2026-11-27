/**
 * Anti-Group Mention Command - Toggle antigroupmention protection with delete/kick options
 */

const database = require(require('path').join(global.__CORE__, 'database'));

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
  name: 'antigroupmention',
  aliases: ['agm'],
  category: 'admin',
  description: 'Configure antigroupmention protection (delete/kick)',
  usage: '.antigroupmention <on/off/set/get>',
  groupOnly: true,
  adminOnly: true,
  botAdminNeeded: true,
  
  async execute(sock, msg, args, extra) {
    try {
      if (!args[0]) {
        const settings = database.getGroupSettings(extra.from);
        const status = settings.antigroupmention ? 'ON' : 'OFF';
        const action = settings.antigroupmentionAction || 'delete';
        return await sock.sendMessage(extra.from, { text: stylishMessage('Configure antigroupmention protection (delete/kick)', [{ label: 'Status', value: status }, { label: 'Action', value: action }, { label: 'Usage', value: '.antigroupmention on / off / set delete|warn|kick / get' }], XD_FOOTER) }, { quoted: msg });
      }
      
      const opt = args[0].toLowerCase();
      
      if (opt === 'on') {
        if (database.getGroupSettings(extra.from).antigroupmention) {
          return await sock.sendMessage(extra.from, { text: stylishMessage('Configure antigroupmention protection (delete/kick)', [{ label: 'Status', value: 'Already ON' }, { label: 'Action', value: action }], XD_FOOTER) }, { quoted: msg });
        }
        database.updateGroupSettings(extra.from, { antigroupmention: true });
        return await sock.sendMessage(extra.from, { text: stylishMessage('Configure antigroupmention protection (delete/kick)', [{ label: 'Status', value: 'Turned ON' }, { label: 'Action', value: action }], XD_FOOTER) }, { quoted: msg });
      }
      
      if (opt === 'off') {
        database.updateGroupSettings(extra.from, { antigroupmention: false });
        return await sock.sendMessage(extra.from, { text: stylishMessage('Configure antigroupmention protection (delete/kick)', [{ label: 'Status', value: 'Turned OFF' }], XD_FOOTER) }, { quoted: msg });
      }
      
      if (opt === 'set') {
        if (args.length < 2) {
          return await sock.sendMessage(extra.from, { text: stylishMessage('Configure antigroupmention protection (delete/kick)', [{ label: 'Usage', value: '.antigroupmention set delete/warn/kick' }], XD_FOOTER) }, { quoted: msg });
        }
        
        const setAction = args[1].toLowerCase();
        if (!['delete', 'kick', 'warn'].includes(setAction)) {
          return await sock.sendMessage(extra.from, { text: stylishMessage('Configure antigroupmention protection (delete/kick)', [{ label: 'Error', value: 'Choose: delete, warn, or kick' }], XD_FOOTER) }, { quoted: msg });
        }
        
        database.updateGroupSettings(extra.from, { 
          antigroupmentionAction: setAction,
          antigroupmention: true // Auto-enable when setting action
        });
        return await sock.sendMessage(extra.from, { text: stylishMessage('Configure antigroupmention protection (delete/kick)', [{ label: 'Action', value: `Set to ${setAction} (and turned ON)` }], XD_FOOTER) }, { quoted: msg });
      }
      
      if (opt === 'get') {
        const settings = database.getGroupSettings(extra.from);
        const status = settings.antigroupmention ? 'ON' : 'OFF';
        const action = settings.antigroupmentionAction || 'delete';
        return await sock.sendMessage(extra.from, { text: stylishMessage('Configure antigroupmention protection (delete/kick) Config', [{ label: 'Status', value: status }, { label: 'Action', value: action }], XD_FOOTER) }, { quoted: msg });
      }
      
      return await sock.sendMessage(extra.from, { text: stylishMessage('Configure antigroupmention protection (delete/kick)', [{ label: 'Usage', value: 'Use .antigroupmention for usage info.' }], XD_FOOTER) }, { quoted: msg });
      
    } catch (error) {
      await sock.sendMessage(extra.from, { text: stylishMessage('Configure antigroupmention protection (delete/kick)', [{ label: 'Error', value: error.message }], XD_FOOTER) }, { quoted: msg });
    }
  }
};