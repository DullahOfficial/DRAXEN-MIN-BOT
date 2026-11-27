const database = require('../../database');

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
  name: 'videomenu',
  aliases: ['vidmenu', 'aividmenu', 'videoeffects'],
  description: 'Show AI video effect commands',
  category: 'aivideo',
  usage: `${database.getBotSetting('prefix') || '.'}videomenu`,

  async execute(sock, msg, args, extra = {}) {
    const jid = msg.key.remoteJid;
    const prefix = extra.prefix || database.getBotSetting('prefix') || '.';
    const commandsText = [
      '🎬 AI video commands',
      '',
      `${prefix}tigervideo`,
      `${prefix}introvideo`,
      `${prefix}lightningpubg`,
      `${prefix}lovevideo`,
      `${prefix}videogen`,
    ].join('\n');

    return await sock.sendMessage(jid, { text: stylishMessage('AI Video Commands', [
        { label: 'Tiger', value: `${prefix}tigervideo <text>` },
        { label: 'Intro', value: `${prefix}introvideo <text>` },
        { label: 'PUBG', value: `${prefix}lightningpubg <text>` },
        { label: 'Love', value: `${prefix}lovevideo <text>` },
        { label: 'Search', value: `${prefix}videogen <keyword>` }
    ], XD_FOOTER) }, { quoted: msg });
  },
};