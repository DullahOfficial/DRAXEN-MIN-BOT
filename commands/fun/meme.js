/**
 * Meme Command - Send random memes
 */

const APIs = require('../../utils/api');
const axios = require('axios');
const { stylishMessage } = require('../../lib/stylish');

module.exports = {
  name: 'meme',
  aliases: ['memes'],
  category: 'fun',
  description: 'Get random memes',
  usage: '.meme',
  
  async execute(sock, msg, args, extra) {
    try {
      const meme = await APIs.getMeme();
      
      const imageBuffer = await axios.get(meme.url, { responseType: 'arraybuffer' });
      
      await sock.sendMessage(extra.from, {
        image: Buffer.from(imageBuffer.data),
        caption: `😂 *${meme.title}*\n\n📱 From: r/${meme.subreddit}\n👤 By: ${meme.author}\n⬆️ Upvotes: ${meme.ups}`
      }, { quoted: msg });
      
    } catch (error) {
      await sock.sendMessage(extra.from, { text: stylishMessage('Error', [
          { label: 'Message', value: error.message },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
    }
  }
};
