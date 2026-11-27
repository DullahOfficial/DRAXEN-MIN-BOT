/**
 * SSWeb - Screenshot Website Command
 */

const APIs = require('../../utils/api');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
  name: 'ssweb',
  aliases: ['screenshot', 'ss', 'webss'],
  category: 'general',
  description: 'Take a screenshot of a website',
  usage: '.ssweb <url>',
  
  async execute(sock, msg, args, extra) {
    try {
      if (args.length === 0) {
        return await sock.sendMessage(extra.from, { text: stylishMessage('Ssweb', [{ label: 'Error', value: '❌ Please provide a website URL!\n\nExample: .ssweb https://github.com' }], XD_FOOTER) }, { quoted: msg });
      }
      
      const url = args.join(' ');
      
      // Validate URL
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
        return await sock.sendMessage(extra.from, { text: stylishMessage('Ssweb', [{ label: 'Error', value: '❌ Please provide a valid URL starting with http:// or https://' }], XD_FOOTER) }, { quoted: msg });
      }
      
      await sock.sendMessage(extra.from, {
        react: { text: '📥', key: msg.key }
      });
      
      const screenshotData = await APIs.screenshotWebsite(url);
      const imagePayload = typeof screenshotData === 'string'
        ? { url: screenshotData }
        : screenshotData;

      await sock.sendMessage(extra.from, {
        image: imagePayload,
      }, { quoted: msg });
      
    } catch (error) {
      console.error('SSWeb command error:', error);
      await sock.sendMessage(extra.from, { text: stylishMessage('Ssweb', [{ label: 'Error', value: `❌ Failed to screenshot website: ${error.message}` }], XD_FOOTER) }, { quoted: msg });
    }
  }
};

