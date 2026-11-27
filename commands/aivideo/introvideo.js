const { generateEphoto, downloadMedia, sendGeneratedMedia } = require('./ephotoVideo');
const database = require('../../database');

const EFFECT_URLS = [
  'https://en.ephoto360.com/free-logo-intro-video-maker-online-558.html',
  'https://en.ephoto360.com/free-logo-intro-video-maker-online-582.html',
  'https://en.ephoto360.com/create-digital-glitch-text-effect-online-772.html',
];

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
  name: 'introvideo',
  aliases: ['intro', 'logointro', 'introanimation', 'videointro'],
  category: 'aivideo',
  description: 'Create a logo intro video with your text',
  usage: `${database.getBotSetting('prefix') || '.'}introvideo <text>`,

  async execute(sock, msg, args, extra = {}) {
    const jid = msg.key.remoteJid;
    const prefix = extra.prefix || database.getBotSetting('prefix') || '.';
    await sock.sendMessage(jid, { react: { text: '⏳', key: msg.key } });

    try {
      const text = args.join(' ').trim();
      if (!text) {
        return await sock.sendMessage(jid, { text: stylishMessage('Logo Intro Video', [{ label: 'Usage', value: `${prefix}introvideo <text> — Maximum: 30 characters — Example: ${prefix}introvideo 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜` }], XD_FOOTER) }, { quoted: msg });
      }

      if (text.length > 30) {
        return await sock.sendMessage(jid, { text: stylishMessage('Logo Intro Video', [{ label: 'Error', value: 'Text is too long! Please use maximum 30 characters.' }], XD_FOOTER) }, { quoted: msg });
      }

      let resultUrl = null;
      for (const effectUrl of EFFECT_URLS) {
        resultUrl = await generateEphoto(effectUrl, text);
        if (resultUrl) break;
      }

      if (!resultUrl) {
        return await sock.sendMessage(jid, { text: stylishMessage('Logo Intro Video', [{ label: 'Error', value: 'Failed to generate intro video for "' + text + '". Please try again later.' }], XD_FOOTER) }, { quoted: msg });
      }

      const media = await downloadMedia(resultUrl, 45000);
      await sendGeneratedMedia(sock, msg, media, {
        videoCaption: `🎬 *LOGO INTRO VIDEO*\n📝 *Text:* ${text}`,
        imageCaption: `🎬 *LOGO INTRO EFFECT*\n📝 *Text:* ${text}`,
      });
      await sock.sendMessage(jid, { react: { text: '✅', key: msg.key } });
    } catch (error) {
      console.error('[INTROVIDEO] Error:', error);
      await sock.sendMessage(jid, { text: stylishMessage('Logo Intro Video', [{ label: 'Error', value: `Error generating: ${error.message}` }], XD_FOOTER) }, { quoted: msg });
      await sock.sendMessage(jid, { react: { text: '❌', key: msg.key } });
    }
  },
};