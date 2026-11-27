/**
 * QR Code Generator Command
 */

const qrcode = require('qrcode');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
  name: 'qr',
  aliases: ['qrcode'],
  category: 'general',
  description: 'Generate QR code from text',
  usage: '.qr <text>',
  
  async execute(sock, msg, args, extra) {
    try {
      if (args.length === 0) {
        return await sock.sendMessage(extra.from, { text: stylishMessage('Qr', [{ label: 'Error', value: '❌ Usage: .qr <text>\n\nExample: .qr https://google.com' }], XD_FOOTER) }, { quoted: msg });
      }
      
      const text = args.join(' ');
      
      const qrBuffer = await qrcode.toBuffer(text, {
        type: 'png',
        width: 500,
        margin: 2
      });
      
      await sock.sendMessage(extra.from, {
        image: qrBuffer,
        caption: `✅ QR Code Generated!\n\n📝 Text: ${text}`
      }, { quoted: msg });
      
    } catch (error) {
      await sock.sendMessage(extra.from, { text: stylishMessage('Qr', [{ label: 'Error', value: `❌ Error: ${error.message}` }], XD_FOOTER) }, { quoted: msg });
    }
  }
};
