const axios = require('axios');
const { stylishMessage } = require('../../lib/stylish');

module.exports = {
  name: 'paranoia',
  aliases: [],
  category: 'fun',
  description: 'Get a random paranoia question',
  usage: '.paranoia',

  async execute(sock, msg, args, extra) {
    await extra.react('😱');
    try {
      const { data } = await axios.get('https://api.truthordarebot.xyz/v1/paranoia');

      const question = data.question || data.result || JSON.stringify(data);

      await sock.sendMessage(extra.from, { text: stylishMessage('Paranoia', [
          { label: 'Question', value: question },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(extra.from, { text: stylishMessage('Error', [
          { label: 'Message', value: e.message },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
    }
  }
};
