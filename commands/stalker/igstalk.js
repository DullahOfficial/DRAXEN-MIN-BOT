const axios = require('axios');
const APIs = require('../../utils/api');
const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');

const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
  name: 'igstalk',
  aliases: ['instastalk', 'iginfo', 'instagramstalk'],
  description: 'Stalk an Instagram user profile',
  category: 'Stalker Commands',

  async execute(sock, m, args, extra) {
    const jid = m.key.remoteJid;
    const prefix = database.getBotSetting('prefix') || '.';

    if (!args || !args[0]) {
      return sock.sendMessage(jid, {
        text: stylishMessage('🔍 Instagram Stalker', [
          { label: 'Command', value: `${prefix}igstalk <username>` },
          { label: 'Usage', value: 'Stalk an Instagram profile' },
          { label: 'Example', value: `${prefix}igstalk giftedtechnexus` }
        ], XD_FOOTER)
      }, { quoted: m });
    }

    const username = args[0].replace('@', '').trim();
    await sock.sendMessage(jid, { react: { text: '🔍', key: m.key } });

    try {
      const d = await APIs.stalkInstagram(username);

      let avatarBuffer = null;
      if (d.avatar) {
        try {
          const imgRes = await axios.get(d.avatar, { responseType: 'arraybuffer', timeout: 10000 });
          if (imgRes.data.length > 500) avatarBuffer = Buffer.from(imgRes.data);
        } catch {}
      }

      const caption = stylishMessage('📸 Instagram Profile', [
        { label: 'Full Name', value: d.full_name || 'N/A' },
        { label: 'Username', value: `@${d.username || username}` },
        { label: 'Bio', value: d.description || 'N/A' },
        { label: 'Posts', value: d.posts || '0' },
        { label: 'Followers', value: d.followers || '0' },
        { label: 'Following', value: d.following || '0' },
        { label: 'Private', value: d.is_private ? 'Yes' : 'No' }
      ], XD_FOOTER);

      if (avatarBuffer) {
        await sock.sendMessage(jid, { image: avatarBuffer, caption }, { quoted: m });
      } else {
        await sock.sendMessage(jid, { text: caption }, { quoted: m });
      }

      await sock.sendMessage(jid, { react: { text: '✅', key: m.key } });

    } catch (error) {
      console.error('❌ [IGSTALK] Error:', error.message);
      await sock.sendMessage(jid, { react: { text: '❌', key: m.key } });
      await sock.sendMessage(jid, {
        text: stylishMessage('🔍 Instagram Stalker', [
          { label: 'Error', value: `Instagram Stalk Failed — ${error.message}` },
          { label: 'Tip', value: 'Check the username and try again.' }
        ], XD_FOOTER)
      }, { quoted: m });
    }
  }
};
