const axios = require('axios');
const { stylishMessage } = require('../../lib/stylish');

module.exports = {
  name: 'quotes',
  aliases: ['quote'],
  category: 'fun',
  description: 'Get a random fact or quote',
  usage: '.fact',

  async execute(sock, msg, args, extra) {
    await extra.react('💡');
    try {
      const { data } = await axios.get('https://api.shizo.top/quote/quotes?apikey=shizo');

      if (!data.status || !data.result) {
        throw new Error('No result returned.');
      }

      await sock.sendMessage(extra.from, { text: stylishMessage('Random Quote', [
          { label: 'Quote', value: data.result },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });

      await extra.react('✅');
    } catch (e) {
      await extra.react('❌');
      await sock.sendMessage(extra.from, { text: stylishMessage('Error', [
          { label: 'Message', value: e.message },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
    }
  }
};
