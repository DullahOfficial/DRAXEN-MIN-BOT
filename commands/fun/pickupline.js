const axios = require('axios');
const { stylishMessage } = require('../../lib/stylish');

module.exports = {
  name: 'pickupline',
  aliases: ['rizz'],
  category: 'fun',
  description: 'Get a random pickup line',
  usage: '.pickupline',

  async execute(sock, msg, args, extra) {
    await extra.react('😏');
    try {
      const { data } = await axios.get('https://api.jcwyt.com/pickup');

      // API returns plain text or { line: "..." }
      const line = typeof data === 'string' ? data : (data.line || data.pickup || JSON.stringify(data));

      await sock.sendMessage(extra.from, { text: stylishMessage('Pickup Line', [
          { label: 'Line', value: line },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(extra.from, { text: stylishMessage('Error', [
          { label: 'Message', value: e.message },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
    }
  }
};
