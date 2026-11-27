/**
 * .stealth — make the bot completely invisible.
 * When ON: no presence updates (typing/recording/online) and no read
 * receipts leave the socket, and the bot connects without the "online" mark.
 * autotyping / autorecording / alwaysonline / autoread settings are not
 * changed — they are simply muted while stealth is on.
 */
'use strict';
const stealthMode = require('../../utils/stealthMode');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
  name: 'stealth',
  aliases: ['stealthmode', 'ghost', 'ghostmode'],
  category: 'owner',
  ownerOnly: true,
  description: 'Toggle complete stealth (no presence, no read receipts)',
  usage: '.stealth <on|off>',

  async execute(sock, msg, args, extra) {
    try {
      const opt = (args[0] || '').toLowerCase().trim();

      if (!opt || !['on', 'off'].includes(opt)) {
        const on = stealthMode.isEnabled();
        return sock.sendMessage(extra.from, { text: stylishMessage('Stealth Mode', [
          { label: 'Status', value: on ? 'ON ✅' : 'OFF ❌' },
          { label: 'Usage', value: '.stealth <on|off>' },
          { label: 'Blocks', value: 'All presence updates (typing, recording, online, last seen) and all read receipts (chats and statuses); bot connects without the "online" mark' },
          { label: 'While ON', value: 'No "typing…" indicator, no "online" status, chats stay grey-ticked (no blue doubles)' },
          { label: 'Note', value: 'autotyping, autorecording, alwaysonline and autoread are muted while stealth is on — their settings are kept and resume when you turn stealth off.' }
        ], XD_FOOTER) }, { quoted: msg });
      }

      const turnOn = opt === 'on';
      stealthMode.setEnabled(turnOn);

      if (turnOn) {
        // 'unavailable' is the one presence stealth lets through — use it
        // to go dark immediately, without waiting for the next reconnect.
        try { await sock.sendPresenceUpdate('unavailable'); } catch (_) {}
        return sock.sendMessage(extra.from, { text: stylishMessage('Stealth Mode', [
          { label: 'Status', value: 'ON — Bot is now completely invisible' },
          { label: 'Blocks', value: 'No presence updates, no read receipts' },
          { label: 'Tip', value: 'Use .stealth off when you want presence again.' }
        ], XD_FOOTER) }, { quoted: msg });
      }

      return sock.sendMessage(extra.from, { text: stylishMessage('Stealth Mode', [
        { label: 'Status', value: 'OFF' },
        { label: 'Enabled', value: 'Presence updates, read receipts' },
        { label: 'Note', value: 'autotyping / autorecording / alwaysonline / autoread resume their own settings now.' }
      ], XD_FOOTER) }, { quoted: msg });
    } catch (err) {
      await sock.sendMessage(extra.from, { text: stylishMessage('Stealth Mode', [
      { label: 'Error', value: err.message }
    ], XD_FOOTER) }, { quoted: msg });
    }
  },
};
