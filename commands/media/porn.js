const database = require('../../database');
const { getBotNameSync } = require('../../lib/botIdentity');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
const {
  getInput,
  isHttpUrl,
  safeFileName,
  downloadVideoBuffer,
  fetchXvideos,
  fetchXhamster,
  searchXvideos,
} = require('./adultVideoHelpers');

function detectSite(url) {
  if (/xvideos\.com/i.test(url)) return 'xvideos';
  if (/xhamster\.(com|desi)/i.test(url)) return 'xhamster';
  return null;
}

module.exports = {
  name: 'porn',
  aliases: ['pornhub', 'porno', 'adultvid', '18plus'],
  category: 'media',
  description: 'Download adult videos by name or supported URL',
  usage: `${database.getBotSetting('prefix') || '.'}porn <name or URL>`,

  async execute(sock, msg, args, extra = {}) {
    const jid = msg.key.remoteJid;
    const input = getInput(msg, args);
    if (!input) {
      return sock.sendMessage(
        jid, { text: stylishMessage('Porn', [{ label: 'Usage', value: `Usage: ${extra.prefix || database.getBotSetting('prefix') || '.'}porn <name or URL>\nSupports XVideos and XHamster.` }], XD_FOOTER)}, 
        { quoted: msg }, 
      );
    }

    try {
      let result;
      if (isHttpUrl(input)) {
        const site = detectSite(input);
        if (!site) {
          return sock.sendMessage(jid, { text: stylishMessage('Porn', [{ label: 'Message', value: 'Unsupported URL. Use an XVideos or XHamster URL.' }], XD_FOOTER)},  { quoted: msg });
        }
        result = site === 'xvideos'
          ? await fetchXvideos(input)
          : await fetchXhamster(input);
      } else {
        const hit = await searchXvideos(input);
        result = hit?.url ? await fetchXvideos(hit.url) : null;
      }

      if (!result?.downloadUrl) {
        return sock.sendMessage(jid, { text: stylishMessage('Porn', [{ label: 'Message', value: 'No video was found. Try a different name or direct URL.' }], XD_FOOTER)},  { quoted: msg });
      }

      const video = await downloadVideoBuffer(result.downloadUrl);
      const details = [result.title || 'Adult video', result.duration].filter(Boolean).join('\n');
      await sock.sendMessage(
        jid,
        {
          video,
          caption: `${details}\n${getBotNameSync() || 'FALCON XD'}`,
          mimetype: 'video/mp4',
          fileName: safeFileName(result.title, 'adult-video'),
        },
        { quoted: msg },
      );
    } catch (error) {
      console.error('[PORN] Download error:', error);
      await sock.sendMessage(jid, { text: stylishMessage('Porn', [{ label: 'Message', value: `Download failed: ${error.message || 'Unknown error'}` }], XD_FOOTER)},  { quoted: msg });
    }
  },
};
