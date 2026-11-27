const axios = require('axios');
const APIs = require('../../utils/api');
const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');

const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
  name: 'wachannel',
  aliases: ['channelstalk', 'wachannelstalk', 'wacs'],
  description: 'Stalk a WhatsApp Channel',
  category: 'Stalker Commands',

  async execute(sock, m, args, extra) {
    const jid = m.key.remoteJid;
    const prefix = database.getBotSetting('prefix') || '.';

    if (!args || !args[0]) {
      return sock.sendMessage(jid, {
        text: stylishMessage('🔍 WhatsApp Channel Stalker', [
          { label: 'Command', value: `${prefix}wachannel <channel URL>` },
          { label: 'Usage', value: 'Stalk a WhatsApp channel' },
          { label: 'Example', value: `${prefix}wachannel https://whatsapp.com/channel/...` }
        ], XD_FOOTER)
      }, { quoted: m });
    }

    const url = args.join(' ').trim();
    await sock.sendMessage(jid, { react: { text: '🔍', key: m.key } });

    try {
      const { followers, img, description } = await APIs.stalkWachannel(url);

      let profileBuffer = null;
      if (img) {
        try {
          const imgRes = await axios.get(img, { responseType: 'arraybuffer', timeout: 10000 });
          if (imgRes.data.length > 500) profileBuffer = Buffer.from(imgRes.data);
        } catch {}
      }

      const caption = stylishMessage('📢 WhatsApp Channel Info', [
        { label: 'Followers', value: followers || 'N/A' },
        { label: 'Description', value: description || 'N/A' },
        { label: 'URL', value: url }
      ], XD_FOOTER);

      if (profileBuffer) {
        await sock.sendMessage(jid, { image: profileBuffer, caption }, { quoted: m });
      } else {
        await sock.sendMessage(jid, { text: caption }, { quoted: m });
      }

      await sock.sendMessage(jid, { react: { text: '✅', key: m.key } });

    } catch (error) {
      console.error('❌ [WACHANNEL] Error:', error.message);
      await sock.sendMessage(jid, { react: { text: '❌', key: m.key } });
      await sock.sendMessage(jid, {
        text: stylishMessage('🔍 WhatsApp Channel Stalker', [
          { label: 'Error', value: `Channel Stalk Failed — ${error.message}` },
          { label: 'Tip', value: 'Make sure you provide a valid WhatsApp channel URL.' }
        ], XD_FOOTER)
      }, { quoted: m });
    }
  }
};
