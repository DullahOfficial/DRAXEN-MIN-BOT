/**
 * Set Bot Name Command — PER-NUMBER (𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜).
 * Each number keeps its own bot name (bot_settings `botName_<digits>`),
 * so one number's .setbotname never changes another number's name.
 *   .setbotname <name>       — set THIS number's name
 *   .setbotname reset        — clear this number's name (falls back to the server-wide name)
 *   .setbotname all <name>   — set the server-wide name (the fallback for numbers that never set their own)
 *   .setbotname all reset    — server-wide name back to the default
 * Names survive restarts and re-pairing (bot_settings mirror to MongoDB).
 */
const db = require('../../database');
const { stylishMessage } = require('../../lib/stylish');
const { getBotNameSync, resolveNumber, perNumberNameKey } = require('../../lib/botIdentity');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

const DEFAULT_BOT_NAME = '𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜';

module.exports = {
  name: 'setbotname',
  aliases: ['setname', 'botname'],
  category: 'owner',
  description: 'Change this number\'s bot name (use "reset" to fall back to the server-wide name)',
  usage: '.setbotname <new name> | .setbotname reset | .setbotname all <name>',
  ownerOnly: true,

  async execute(sock, msg, args, extra) {
    try {
      // The bot number is the socket's own number — the number the owner
      // is talking to. (If it cannot be derived, fall back to the old
      // server-wide behaviour instead of writing a nameless key.)
      const botNumber = resolveNumber(sock);
      const ownKey = perNumberNameKey(botNumber);
      const serverName = (db.getBotSetting('botName') || '').trim() || DEFAULT_BOT_NAME;
      const currentName = getBotNameSync(botNumber);

      const firstArg = (args[0] || '').toLowerCase();
      const isAll = firstArg === 'all';
      const rest = isAll ? args.slice(1) : args;
      const restFirst = (rest[0] || '').toLowerCase();

      // ── Show current names ──
      if (!rest.length && !isAll) {
        return sock.sendMessage(extra.from, { text: stylishMessage('Set Bot Name', [
          { label: 'This number', value: currentName },
          { label: 'Server-wide name', value: serverName },
          { label: 'Usage', value: '.setbotname <new name>' },
          { label: 'Reset', value: '.setbotname reset — back to the server-wide name' },
          { label: 'All numbers', value: '.setbotname all <name> — set the server-wide name' },
          { label: 'Tip', value: 'Or reply to a message with .setbotname' }
        ], XD_FOOTER) }, { quoted: msg });
      }

      let newBotName = '';
      let isReset = false;

      if (restFirst === 'reset' || restFirst === 'default' || restFirst === 'restore') {
        isReset = true;
        newBotName = isAll ? DEFAULT_BOT_NAME : serverName;
      } else {
        // Check if message is a reply
        const quotedMsg = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
        if (quotedMsg) {
          const quotedText = quotedMsg.conversation ||
                            quotedMsg.extendedTextMessage?.text ||
                            quotedMsg.imageMessage?.caption ||
                            quotedMsg.videoMessage?.caption ||
                            '';
          newBotName = quotedText.trim();
        } else {
          newBotName = rest.join(' ').trim();
        }
      }

      // Validate
      if (!newBotName) {
        return sock.sendMessage(extra.from, { text: stylishMessage('Set Bot Name', [
          { label: 'Error', value: 'Give a name: .setbotname <new name>' }
        ], XD_FOOTER) }, { quoted: msg });
      }

      if (newBotName.length > 50) {
        return sock.sendMessage(extra.from, { text: stylishMessage('Set Bot Name', [
          { label: 'Error', value: 'Bot name must be 50 characters or less!' }
        ], XD_FOOTER) }, { quoted: msg });
      }

      // Persist: per-number key for this number, server-wide key for `all`.
      // Reset clears the per-number key (null = not set -> falls back to
      // the server-wide name); the mirror carries the null the same way
      // setBotSetting('loginMethod', null) already does elsewhere.
      let headline;
      if (isAll) {
        db.setBotSetting('botName', newBotName);
        headline = isReset
          ? `✅ Server-wide name reset to default: *${newBotName}*`
          : `✅ Server-wide name changed to: *${newBotName}*`;
      } else if (isReset) {
        if (ownKey) db.setBotSetting(ownKey, null);
        headline = `✅ This number's name cleared — now showing the server-wide name: *${newBotName}*`;
      } else {
        if (ownKey) db.setBotSetting(ownKey, newBotName);
        else db.setBotSetting('botName', newBotName);
        headline = `✅ This number's bot name changed to: *${newBotName}*`;
      }

      await sock.sendMessage(extra.from, { text: stylishMessage('Set Bot Name', [
        { label: 'Status', value: headline.replace(/[*]/g, '') },
        { label: 'Note', value: isAll
          ? 'Server-wide name: numbers that never set their own name show this.'
          : 'This number only — other numbers keep their own name.' }
      ], XD_FOOTER) }, { quoted: msg });

    } catch (error) {
      console.error('Setbotname command error:', error);
      await sock.sendMessage(extra.from, { text: stylishMessage('Set Bot Name', [
        { label: 'Error', value: error.message }
      ], XD_FOOTER) }, { quoted: msg });
    }
  }
};
