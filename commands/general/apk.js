/**
 * APK Downloader - Search and download APKs from Aptoide
 */

const axios = require('axios');
const { stylishMessage } = require('../../lib/stylish');

// Per-chat rate limiting
const downloadRequests = new Map();
const COOLDOWN_MS = 5000;

module.exports = {
  name: 'apk',
  aliases: ['apksearch', 'apkdl'],
  category: 'general',
  description: 'Search and download an APK by app name',
  usage: '.apk <app name>',

  async execute(sock, msg, args, extra) {
    const chatId = extra.from;
    const query = args.join(' ').trim();

    try {
      if (!query || query.length < 2) {
        return sock.sendMessage(chatId, { text: stylishMessage('APK', [
          { label: 'Usage', value: '.apk <app name>' },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
      }

      const last = downloadRequests.get(chatId);
      if (last && Date.now() - last < COOLDOWN_MS) {
        const wait = Math.ceil((COOLDOWN_MS - (Date.now() - last)) / 1000);
        return sock.sendMessage(chatId, { text: stylishMessage('APK', [
          { label: 'Status', value: `Wait ${wait}s` },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
      }
      downloadRequests.set(chatId, Date.now());

      await sock.sendMessage(chatId, { react: { text: '🔍', key: msg.key } });

      const apiUrl = `http://ws75.aptoide.com/api/7/apps/search/query=${encodeURIComponent(query)}/limit=10`;
      const { data } = await axios.get(apiUrl, {
        timeout: 30000,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
      });

      const app = data?.datalist?.list?.[0];
      if (!app?.file?.path_alt) {
        return sock.sendMessage(chatId, { text: stylishMessage('Error', [
          { label: 'Message', value: 'App not found.' },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
      }

      const sizeMB = app.size ? (app.size / (1024 * 1024)).toFixed(1) : null;
      const fileName = `${(app.name || 'app').replace(/[^a-zA-Z0-9]/g, '_')}.apk`;

      // Check size before downloading
      try {
        const head = await axios.head(app.file.path_alt, { timeout: 10000 });
        const len = head.headers['content-length'];
        if (len && parseInt(len) > 100 * 1024 * 1024) {
          return sock.sendMessage(chatId, { text: stylishMessage('Error', [
          { label: 'Message', value: `Too large (${sizeMB}MB, max 100MB)` },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
        }
      } catch {
        // proceed if size check fails
      }

      await sock.sendMessage(chatId, { react: { text: '⬆️', key: msg.key } });

      await sock.sendMessage(chatId, {
        document: { url: app.file.path_alt },
        fileName,
        mimetype: 'application/vnd.android.package-archive',
      }, { quoted: msg });

      await sock.sendMessage(chatId, { react: { text: '✅', key: msg.key } });
      console.log('[apk]', app.name, '-', query);

    } catch (error) {
      console.error('[apk]', error.message);
      downloadRequests.delete(chatId);
      await sock.sendMessage(chatId, { text: stylishMessage('Error', [
        { label: 'Message', value: 'Download failed.' },
      ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
      await sock.sendMessage(chatId, { react: { text: '❌', key: msg.key } });
    }
  }
};
