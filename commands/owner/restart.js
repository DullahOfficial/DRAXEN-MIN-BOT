const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
  name: 'restart',
  aliases: ['reboot'],
  category: 'owner',
  description: 'Restart the bot.',
  ownerOnly: true,

  async execute(sock, msg, args, extra) {
    await sock.sendMessage(extra.from, { text: stylishMessage('Restart', [
        { label: 'Status', value: 'Restarting...' }
    ], XD_FOOTER) }, { quoted: msg });
    // Give the reply time to land before the process goes down.
    setTimeout(() => process.exit(1), 2000);
  }
};
