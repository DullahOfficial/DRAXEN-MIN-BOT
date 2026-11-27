const axios = require('axios');
const { getBotNameSync } = require('../../lib/botIdentity');
const database = require('../../database');

function getVideoFile(video) {
  return video?.video_files
    ?.filter((file) => file?.link)
    ?.sort((a, b) => (b.width || 0) - (a.width || 0))[0]?.link;
}

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
  name: 'videogen',
  // `video` is already used by an existing 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜 command; keep that trigger intact.
  aliases: ['vgen'],
  category: 'aivideo',
  description: 'Fetch a short video from a keyword',
  usage: `${database.getBotSetting('prefix') || '.'}videogen <keyword>`,

  async execute(sock, msg, args, extra = {}) {
    const jid = msg.key.remoteJid;
    const prefix = extra.prefix || database.getBotSetting('prefix') || '.';
    const query = args.join(' ').trim();
    await sock.sendMessage(jid, { react: { text: '⏳', key: msg.key } });

    if (!query) {
      return await sock.sendMessage(jid, { text: stylishMessage('Video Generator', [{ label: 'Usage', value: `${prefix}videogen <keyword> — Example: ${prefix}videogen wolf anime` }], XD_FOOTER) }, { quoted: msg });
    }

    const apiKey = process.env.PEXELS_API_KEY?.trim();
    if (!apiKey) {
      return await sock.sendMessage(jid, { text: stylishMessage('Video Generator', [{ label: 'Error', value: 'Video search is not configured. Add PEXELS_API_KEY to the 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜 environment before using this command.' }], XD_FOOTER) }, { quoted: msg });
    }

    try {
      const response = await axios.get('https://api.pexels.com/videos/search', {
        params: { query, per_page: 3 },
        headers: { Authorization: apiKey },
        timeout: 30000,
      });
      const videos = response.data?.videos || [];
      if (!videos.length) {
        return await sock.sendMessage(jid, { text: stylishMessage('Video Generator', [{ label: 'Error', value: `No videos found for "${query}".` }], XD_FOOTER) }, { quoted: msg });
      }

      const videoUrl = getVideoFile(videos[Math.floor(Math.random() * videos.length)]);
      if (!videoUrl) throw new Error('The video service returned no playable file');

      await sock.sendMessage(
        jid,
        {
          video: { url: videoUrl },
          caption: `🎬 Video result for: "${query}"\n${getBotNameSync() || 'FALCON XD'} Video`,
        },
        { quoted: msg },
      );
    } catch (error) {
      console.error('[VIDEOGEN] Error:', error);
      await sock.sendMessage(jid, { text: stylishMessage('Video Generator', [{ label: 'Error', value: `Failed to fetch video: ${error.message}` }], XD_FOOTER) }, { quoted: msg });
    }
  },
};