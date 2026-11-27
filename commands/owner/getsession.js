const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
/**
 * GetSession Command - Owner only
 * Shows THIS number's session status. Multi-session: auth lives in
 * local files (session/session_<number>/) backed up to MongoDB —
 * there is no 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜 Session ID anymore.
 */

module.exports = {
  name: 'getsession',
  aliases: ['sessionid', 'mysession', 'session'],
  category: 'owner',
  description: 'Show this number\'s session status',
  usage: '.getsession',
  ownerOnly: true,
  adminOnly: false,
  groupOnly: false,
  botAdminOnly: false,

  async execute(sock, msg, args, extra) {
    try {
      const botNumber = String(sock.user?.id || '').split(':')[0].split('@')[0].replace(/\D/g, '') || 'unknown';
      const serverId = process.env.SERVER_ID || process.env.HEROKU_APP_NAME || 'teddy-xmd-mini';
      const pairUrl = (process.env.APP_URL || '').replace(/\/$/, '') || 'this server';
      return await sock.sendMessage(extra.from, { text: stylishMessage('Getsession', [{ label: 'Message', value: `\u256d\u2501\u2501╔ *Session (active)* ╗\u2501\u2501\u256e\n\n` +
        `\u260e\ufe0f Number: \`+${botNumber}\`\n` +
        `\ud83d\udd12 Auth: local files + MongoDB backup\n` +
        `\ud83d\udda5\ufe0f Server: \`${serverId}\`\n` +
        `\ud83d\udccd Status: connected\n\n` +
        `\ud83d\udccc Pair a new number at:\n${pairUrl === 'this server' ? 'this server\'s /pair page' : pairUrl + '/pair'}\n` +
        `\u2570\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u256f` }], XD_FOOTER) }, { quoted: msg });
    } catch (error) {
      console.log('GetSession command error:', error.message);
      await sock.sendMessage(extra.from, { text: stylishMessage('Getsession', [{ label: 'Message', value: `\u274c Failed to read session status: ${error.message}` }], XD_FOOTER) }, { quoted: msg });
    }
  }
};
