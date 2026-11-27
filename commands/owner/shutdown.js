const { shutdownNow } = require('../../utils/shutdown');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
  name: 'shutdown',
  aliases: ['stop', 'off', 'kill'],
  category: 'owner',
  description: 'Forces the bot and server to stay offline.',
  ownerOnly: true,

  async execute(sock, msg, args, extra) {
    const { from } = extra;
    console.log('[ BOT ] Shutdown command received. Triggering Nuclear Shutdown...');

    try {
      await sock.sendMessage(from, { text: stylishMessage('Shutdown', [
      { label: 'Status', value: 'Nuclear Shutdown Engaged. Forcing server offline...' }
    ], XD_FOOTER) }, { quoted: msg });
      // Wait 2 seconds so the message finishes sending before the socket closes.
      await new Promise(resolve => setTimeout(resolve, 2000));
    } catch (e) {
      console.error('Error sending shutdown feedback:', e);
    }

    // Standard shutdown: graceful close (socket/queues/keep-alive/SQLite
    // flush+close) → arm the 3-kill chain → exit 44 (utils/shutdown.js).
    await shutdownNow();
  }
};
