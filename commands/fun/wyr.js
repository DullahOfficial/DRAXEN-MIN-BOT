const axios = require('axios');
const { stylishMessage } = require('../../lib/stylish');

module.exports = {
  name: 'wyr',
  aliases: ['wouldyourather'],
  category: 'fun',
  description: 'Would you rather question',
  usage: '.wyr',

  async execute(sock, msg, args, extra) {
    await extra.react('🤔');
    try {
      const { data } = await axios.get('https://api.truthordarebot.xyz/v1/wyr');

      const question = data.question;

      // The question comes as "Option A or Option B"
      const parts = question.split(' or ');
      const optA = parts[0]?.trim() || question;
      const optB = parts.slice(1).join(' or ')?.trim() || '';

      await sock.sendMessage(extra.from, { text: stylishMessage('Would You Rather', optB ? [
        { label: 'Option A', value: optA },
        { label: 'Option B', value: optB },
      ] : [
        { label: 'Question', value: question },
      ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝙁𝘼𝙇𝘾𝙊𝙉 𝙓𝘿*') }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(extra.from, { text: stylishMessage('Error', [
        { label: 'Message', value: e.message },
      ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝙁𝘼𝙇𝘾𝙊𝙉 𝙓𝘿*') }, { quoted: msg });
    }
  }
};
