/**
 * Joke Command - Send random jokes
 */

const APIs = require('../../utils/api');
const { stylishMessage } = require('../../lib/stylish');

module.exports = {
  name: 'joke',
  aliases: ['jokes'],
  category: 'fun',
  description: 'Get random joke',
  usage: '.joke',
  
  async execute(sock, msg, args, extra) {
    try {
      const joke = await APIs.getJoke();
      
      await sock.sendMessage(extra.from, { text: stylishMessage('Joke', [
        { label: 'Setup', value: joke.setup },
        { label: 'Punchline', value: joke.punchline },
      ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
      
    } catch (error) {
      await sock.sendMessage(extra.from, { text: stylishMessage('Error', [
        { label: 'Message', value: error.message },
      ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
    }
  }
};
