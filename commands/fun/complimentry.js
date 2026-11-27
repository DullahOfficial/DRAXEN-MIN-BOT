/**
 * Compliment - Send a random compliment
 */

const { stylishMessage } = require('../../lib/stylish');

module.exports = {
    name: 'compliment',
    aliases: ['praise'],
    category: 'fun',
    desc: 'Get a random compliment',
    usage: 'compliment [@user]',
    execute: async (sock, msg, args) => {
      try {
        const compliments = [
          "You're an awesome friend! 💙",
          "You light up the room! ✨",
          "You're someone's reason to smile! 😊",
          "You're even better than a unicorn! 🦄",
          "You're a gift to those around you! 🎁",
          "You're a smart cookie! 🍪",
          "You're awesome! 🌟",
          "You have the best laugh! 😄",
          "You're gorgeous! 💖",
          "You're more helpful than you realize! 🤝",
          "You have a great sense of humor! 😂",
          "You're really something special! ⭐",
          "You're an incredible friend! 🫂",
          "Your perspective is refreshing! 🌈",
          "You're making a difference! 🌍",
          "You're stronger than you think! 💪",
          "Your smile is contagious! 😁",
          "You're one of a kind! 💎",
          "You bring out the best in people! 👏",
          "You're inspiring! 🌟"
        ];
        
        const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
        const randomCompliment = compliments[Math.floor(Math.random() * compliments.length)];
        
        await sock.sendMessage(msg.key.remoteJid, {
          text: stylishMessage('Compliment', [
            { label: 'For You', value: randomCompliment },
          ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*'),
          mentions: mentioned,
        }, { quoted: msg });
        
      } catch (error) {
        console.error('Compliment Error:', error);
        await sock.sendMessage(msg.key.remoteJid, {
          text: stylishMessage('Error', [
            { label: 'Message', value: error.message },
          ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*'),
        }, { quoted: msg });
      }
    }
  };
  