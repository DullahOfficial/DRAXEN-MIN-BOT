/**
 * Flirt - Get a random flirty message from API
 */

const axios = require('axios');
const { stylishMessage } = require('../../lib/stylish');

module.exports = {
    name: 'flirt',
    aliases: ['pickup'],
    category: 'fun',
    desc: 'Get a random flirty pickup line',
    usage: 'flirt [@user]',
    execute: async (sock, msg, args, extra) => {
      try {
        // Fetch flirt message from API
        const response = await axios.get('https://api.shizo.top/quote/flirt?apikey=shizo');
        
        if (!response.data || !response.data.status || !response.data.result) {
          throw new Error('Invalid API response');
        }
        
        const flirtText = response.data.result;
        
        const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
        
        await sock.sendMessage(extra.from, {
          text: stylishMessage('Flirt', [
            { label: 'Line', value: flirtText },
          ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*'),
          mentions: mentioned,
        }, { quoted: msg });
        
      } catch (error) {
        console.error('Flirt Error:', error);
        await sock.sendMessage(extra.from, { text: stylishMessage('Error', [
          { label: 'Message', value: error.message },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
      }
    }
  };
  