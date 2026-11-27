const { generateEphoto, downloadMedia, sendGeneratedMedia } = require('./ephotoVideo');
const database = require('../../database');

const EFFECT_URLS = [
  'https://en.ephoto360.com/lightning-pubg-video-logo-maker-online-615.html',
  'https://en.ephoto360.com/create-pubg-style-glitch-video-avatar-581.html',
  'https://en.ephoto360.com/create-gaming-logo-pubg-style-online-free-575.html',
  'https://en.ephoto360.com/pubg-battlegrounds-logo-maker-online-free-576.html',
];

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
  name: 'lightningpubg',
  aliases: ['pubgvideo', 'pubglightning', 'pubglogo', 'pubgintro', 'lightningpubgvideo'],
  category: 'aivideo',
  description: 'Create a lightning PUBG video logo with your text',
  usage: `${database.getBotSetting('prefix') || '.'}lightningpubg <text>`,

  async execute(sock, msg, args, extra = {}) {
    const jid = msg.key.remoteJid;
    const prefix = extra.prefix || database.getBotSetting('prefix') || '.';
    await sock.sendMessage(jid, { react: { text: '⏳', key: msg.key } });

    try {
      const text = args.join(' ').trim();
      if (!text) {
        return await sock.sendMessage(jid, { text: stylishMessage('Lightning PUBG Video', [{ label: 'Usage', value: `${prefix}lightningpubg <text> — Maximum: 25 characters — Example: ${prefix}lightningpubg 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜` }], XD_FOOTER) }, { quoted: msg });
      }

      if (text.length > 25) {
        return await sock.sendMessage(jid, { text: stylishMessage('Lightning PUBG Video', [{ label: 'Error', value: 'Text is too long! Please use maximum 25 characters.' }], XD_FOOTER) }, { quoted: msg });
      }

      let resultUrl = null;
      for (const effectUrl of EFFECT_URLS) {
        resultUrl = await generateEphoto(effectUrl, text);
        if (resultUrl) break;
      }

      if (!resultUrl) {
        return await sock.sendMessage(jid, { text: stylishMessage('Lightning PUBG Video', [{ label: 'Error', value: 'Failed to generate lightning PUBG effect for "' + text + '". Please try again later.' }], XD_FOOTER) }, { quoted: msg });
      }

      const media = await downloadMedia(resultUrl, 45000);
      await sendGeneratedMedia(sock, msg, media, {
        videoCaption: `⚡ *LIGHTNING PUBG VIDEO LOGO*\n📝 *Text:* ${text}`,
        imageCaption: `⚡ *LIGHTNING PUBG EFFECT*\n📝 *Text:* ${text}`,
      });
      await sock.sendMessage(jid, { react: { text: '✅', key: msg.key } });
    } catch (error) {
      console.error('[LIGHTNINGPUBG] Error:', error);
      await sock.sendMessage(jid, { text: stylishMessage('Lightning PUBG Video', [{ label: 'Error', value: `Error generating: ${error.message}` }], XD_FOOTER) }, { quoted: msg });
      await sock.sendMessage(jid, { react: { text: '❌', key: msg.key } });
    }
  },
};