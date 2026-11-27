const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');

const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
  name: 'stalkercmd',
  aliases: ['smenu', 'stalkermenu', 'stalkercmds'],
  description: 'Shows all Stalker commands',
  category: 'Stalker Commands',

  async execute(sock, m, args, extra) {
    const jid = m.key.remoteJid;
    const prefix = database.getBotSetting('prefix') || '.';

    await sock.sendMessage(jid, {
      text: stylishMessage('🕵️ Stalker Commands', [
        { label: 'WhatsApp Channel', value: `${prefix}wachannel <URL>` },
        { label: 'TikTok', value: `${prefix}tiktokstalk <username>` },
        { label: 'Twitter / X', value: `${prefix}twitterstalk <username>` },
        { label: 'IP Address', value: `${prefix}ipstalk <IP>` },
        { label: 'Instagram', value: `${prefix}igstalk <username>` },
        { label: 'NPM Package', value: `${prefix}npmstalk <package>` },
        { label: 'GitHub', value: `${prefix}gitstalk <username>` }
      ], XD_FOOTER)
    }, { quoted: m });
  }
};
