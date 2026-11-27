const { generateEphoto, downloadMedia, sendGeneratedMedia } = require('./ephotoVideo');
const database = require('../../database');

const EFFECT_URLS = [
  'https://en.ephoto360.com/create-sweet-love-video-cards-online-734.html',
  'https://en.ephoto360.com/create-romantic-luxury-video-wedding-invitations-online-580.html',
  'https://en.ephoto360.com/write-text-on-love-hearts-261.html',
  'https://en.ephoto360.com/love-hearts-name-generator-353.html',
];

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
  name: 'lovevideo',
  aliases: ['lovecard', 'sweetlove', 'loveanimation', 'lovegreeting', 'romanticvideo'],
  category: 'aivideo',
  description: 'Create a sweet love video card with your text',
  usage: `${database.getBotSetting('prefix') || '.'}lovevideo <text>`,

  async execute(sock, msg, args, extra = {}) {
    const jid = msg.key.remoteJid;
    const prefix = extra.prefix || database.getBotSetting('prefix') || '.';
    await sock.sendMessage(jid, { react: { text: '⏳', key: msg.key } });

    try {
      const text = args.join(' ').trim();
      if (!text) {
        return await sock.sendMessage(jid, { text: stylishMessage('Love Video Card', [{ label: 'Usage', value: `${prefix}lovevideo <text> — Maximum: 50 characters — Example: ${prefix}lovevideo I love 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜` }], XD_FOOTER) }, { quoted: msg });
      }
      if (text.length > 50) {
        return await sock.sendMessage(jid, { text: stylishMessage('Love Video Card', [{ label: 'Error', value: 'Text is too long! Please use maximum 50 characters.' }], XD_FOOTER) }, { quoted: msg });
      }

      let resultUrl = null;
      for (const effectUrl of EFFECT_URLS) {
        resultUrl = await generateEphoto(effectUrl, text);
        if (resultUrl) break;
      }
      if (!resultUrl) {
        return await sock.sendMessage(jid, { text: stylishMessage('Love Video Card', [{ label: 'Error', value: 'Failed to generate love video for "' + text + '". Please try again later.' }], XD_FOOTER) }, { quoted: msg });
      }

      const media = await downloadMedia(resultUrl, 45000);
      await sendGeneratedMedia(sock, msg, media, {
        videoCaption: `💖 *SWEET LOVE VIDEO CARD*\n📝 *Message:* ${text}`,
        imageCaption: `💖 *SWEET LOVE CARD*\n📝 *Message:* ${text}`,
      });
      await sock.sendMessage(jid, { react: { text: '✅', key: msg.key } });
    } catch (error) {
      console.error('[LOVEVIDEO] Error:', error);
      await sock.sendMessage(jid, { text: stylishMessage('Love Video Card', [{ label: 'Error', value: `Error generating: ${error.message}` }], XD_FOOTER) }, { quoted: msg });
      await sock.sendMessage(jid, { react: { text: '❌', key: msg.key } });
    }
  },
};