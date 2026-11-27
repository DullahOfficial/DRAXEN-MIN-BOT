/**
 * AntiTag Command
 * Enable/disable anti-tag and set action (delete/kick)
 */

const database = require(require('path').join(global.__CORE__, 'database'));

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
  name: 'antitag',
  aliases: ['antimention', 'at'],
  description: 'Configure anti-tag protection (tagall/hidetag)',
  usage: '.antitag <on/off/set/get>',
  category: 'admin',
  groupOnly: true,
  adminOnly: true,
  botAdminNeeded: true,
  
  async execute(sock, msg, args, extra) {
    try {
      if (!args[0]) {
        const settings = database.getGroupSettings(extra.from);
        const status = settings.antitag ? 'ON' : 'OFF';
        const action = settings.antitagAction || 'delete';
        return await sock.sendMessage(extra.from, { text: stylishMessage('Configure anti-tag protection (tagall/hidetag)', [{ label: 'Status', value: status }, { label: 'Action', value: action }, { label: 'Usage', value: '.antitag on / off / set delete|kick / get' }], XD_FOOTER) }, { quoted: msg });
      }
      
      const opt = args[0].toLowerCase();
      
      if (opt === 'on') {
        if (database.getGroupSettings(extra.from).antitag) {
          return await sock.sendMessage(extra.from, { text: stylishMessage('Configure anti-tag protection (tagall/hidetag)', [{ label: 'Status', value: 'Already ON' }], XD_FOOTER) }, { quoted: msg });
        }
        database.updateGroupSettings(extra.from, { antitag: true });
        return await sock.sendMessage(extra.from, { text: stylishMessage('Configure anti-tag protection (tagall/hidetag)', [{ label: 'Status', value: 'Turned ON' }], XD_FOOTER) }, { quoted: msg });
      }
      
      if (opt === 'off') {
        database.updateGroupSettings(extra.from, { antitag: false });
        return await sock.sendMessage(extra.from, { text: stylishMessage('Configure anti-tag protection (tagall/hidetag)', [{ label: 'Status', value: 'Turned OFF' }], XD_FOOTER) }, { quoted: msg });
      }
      
      if (opt === 'set') {
        if (args.length < 2) {
          return await sock.sendMessage(extra.from, { text: stylishMessage('Configure anti-tag protection (tagall/hidetag)', [{ label: 'Usage', value: '.antitag set delete | kick' }], XD_FOOTER) }, { quoted: msg });
        }
        
        const setAction = args[1].toLowerCase();
        if (!['delete', 'kick'].includes(setAction)) {
          return await sock.sendMessage(extra.from, { text: stylishMessage('Configure anti-tag protection (tagall/hidetag)', [{ label: 'Error', value: 'Invalid action. Choose delete or kick.' }], XD_FOOTER) }, { quoted: msg });
        }
        
        database.updateGroupSettings(extra.from, { 
          antitagAction: setAction,
          antitag: true // Auto-enable when setting action
        });
        return await sock.sendMessage(extra.from, { text: stylishMessage('Configure anti-tag protection (tagall/hidetag)', [{ label: 'Action', value: `Set to ${setAction} (and turned ON)` }], XD_FOOTER) }, { quoted: msg });
      }
      
      if (opt === 'get') {
        const settings = database.getGroupSettings(extra.from);
        const status = settings.antitag ? 'ON' : 'OFF';
        const action = settings.antitagAction || 'delete';
        return await sock.sendMessage(extra.from, { text: stylishMessage('Configure anti-tag protection (tagall/hidetag)' + ' Config', [{ label: 'Status', value: status }, { label: 'Action', value: action }], XD_FOOTER) }, { quoted: msg });
      }
      
      return await sock.sendMessage(extra.from, { text: stylishMessage('Configure anti-tag protection (tagall/hidetag)', [{ label: 'Usage', value: 'Use .antitag for usage.' }], XD_FOOTER) }, { quoted: msg });
      
    } catch (error) {
      await sock.sendMessage(extra.from, { text: stylishMessage('Configure anti-tag protection (tagall/hidetag)', [{ label: 'Error', value: error.message }], XD_FOOTER) }, { quoted: msg });
    }
  }
};
