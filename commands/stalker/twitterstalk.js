const axios = require('axios');
const APIs = require('../../utils/api');
const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');

const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
  name: 'twitterstalk',
  aliases: ['twstalk', 'xstalk', 'twitterinfo'],
  description: 'Stalk a Twitter/X user profile',
  category: 'Stalker Commands',

  async execute(sock, m, args, extra) {
    const jid = m.key.remoteJid;
    const prefix = database.getBotSetting('prefix') || '.';

    if (!args || !args[0]) {
      return sock.sendMessage(jid, {
        text: stylishMessage('🔍 Twitter/X Stalker', [
          { label: 'Command', value: `${prefix}twitterstalk <username>` },
          { label: 'Usage', value: 'Stalk a Twitter/X profile' },
          { label: 'Example', value: `${prefix}twitterstalk giftedmauriceke` }
        ], XD_FOOTER)
      }, { quoted: m });
    }

    const username = args[0].replace('@', '').trim();
    await sock.sendMessage(jid, { react: { text: '🔍', key: m.key } });

    try {
      const d = await APIs.stalkTwitter(username);

      let avatarBuffer = null;
      const avatarUrl = d.avatar || d.profile_image_url || d.profile_image_url_https;
      if (avatarUrl) {
        try {
          const imgRes = await axios.get(avatarUrl.replace('_normal', '_400x400'), {
            responseType: 'arraybuffer',
            timeout: 10000
          });
          if (imgRes.data.length > 500) avatarBuffer = Buffer.from(imgRes.data);
        } catch {}
      }

      const fields = [
        { label: 'Name', value: d.name || 'N/A' },
        { label: 'Username', value: `@${d.username || d.screen_name || username}` },
        { label: 'Bio', value: d.bio || d.description || 'N/A' },
        { label: 'Followers', value: (d.followers || d.followers_count || 0).toLocaleString() },
        { label: 'Following', value: (d.following || d.friends_count || 0).toLocaleString() },
        { label: 'Tweets', value: (d.tweets || d.statuses_count || 0).toLocaleString() },
        { label: 'Verified', value: d.verified ? 'Yes' : 'No' }
      ];
      if (d.location) fields.push({ label: 'Location', value: d.location });
      if (d.website || d.url) fields.push({ label: 'Website', value: d.website || d.url });
      const caption = stylishMessage('🐦 Twitter/X Profile', fields, XD_FOOTER);

      if (avatarBuffer) {
        await sock.sendMessage(jid, { image: avatarBuffer, caption }, { quoted: m });
      } else {
        await sock.sendMessage(jid, { text: caption }, { quoted: m });
      }

      await sock.sendMessage(jid, { react: { text: '✅', key: m.key } });

    } catch (error) {
      console.error('❌ [TWITTERSTALK] Error:', error.message);
      await sock.sendMessage(jid, { react: { text: '❌', key: m.key } });
      await sock.sendMessage(jid, {
        text: stylishMessage('🔍 Twitter/X Stalker', [
          { label: 'Error', value: `Twitter Stalk Failed — ${error.message}` },
          { label: 'Tip', value: 'Check the username and try again.' }
        ], XD_FOOTER)
      }, { quoted: m });
    }
  }
};
