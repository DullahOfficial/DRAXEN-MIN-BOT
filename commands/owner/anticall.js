'use strict';
const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';


module.exports = {
  name: 'anticall',
  aliases: ['ac'],
  category: 'owner',
  ownerOnly: true,
  description: 'Toggle anti-call system (off/decline/block)',
  usage: '.anticall <off|decline|block|on>',

  async execute(sock, msg, args, extra) {
    const option = args[0]?.toLowerCase().trim();
    const current = database.getDefaultGroupSettings().anticall ? 'enabled' : 'disabled';

    if (!option) {
      return await sock.sendMessage(extra.from, { text: stylishMessage('Anticall', [{ label: 'Message', value: `📵 *Anti-Call System: ${current.toUpperCase()}*\n\n` +
        `*Toggle Commands:*\n` +
        `• \`.anticall off\` - Disable anti-call\n` +
        `• \`.anticall decline\` - Decline calls only\n` +
        `• \`.anticall block\` - Decline & block caller\n` +
        `• \`.anticall on\` - Enable (decline only)\n\n` +
        `_Type \`.anticallmsg\` for all message options._` }], XD_FOOTER) }, { quoted: msg });
    }

    const valid = ['off', 'decline', 'block', 'on'];

    if (!valid.includes(option)) {
      return await sock.sendMessage(extra.from, { text: stylishMessage('Anticall', [{ label: 'Notice', value: '⚠️ Usage: `.anticall off | decline | block | on`' }], XD_FOOTER) }, { quoted: msg });
    }

    const enabled = option !== 'off';
    const action = option === 'block' ? 'block' : 'decline';

    try {
      // Stored in SQLite. This used to rewrite config.js on disk, which the
      // public loader overwrites from the published build on every boot.
      database.setBotSetting('anticall', enabled);
      database.setBotSetting('anticallAction', action);

      const replies = {
        off: {
          emoji: '📵',
          title: 'Anti-Call *OFF*',
          desc: 'Calls will be accepted normally.'
        },
        decline: {
          emoji: '📵',
          title: 'Anti-Call: *Decline Mode*',
          desc: 'Incoming calls will be automatically declined.\n_Manage messages with `.anticallmsg`_'
        },
        block: {
          emoji: '🚫',
          title: 'Anti-Call: *Block Mode*',
          desc: 'Incoming calls will be declined and caller blocked.\n_Customize message with `.anticallmsg set`_'
        },
        on: {
          emoji: '🚫',
          title: 'Anti-Call: *Decline Mode* (Enabled)',
          desc: 'Incoming calls will be automatically declined. The caller will not be blocked.\n_Use `.anticallmsg` to manage messages._'
        }
      };

      const reply = replies[option];
      return await sock.sendMessage(extra.from, { text: stylishMessage('Anticall', [{ label: 'Status', value: `✅ ${reply.emoji} ${reply.title}\n\n${reply.desc}` }], XD_FOOTER) }, { quoted: msg });

    } catch (err) {
      console.error('[anticall]', err.message);
      return await sock.sendMessage(extra.from, { text: stylishMessage('Anticall', [{ label: 'Error', value: '❌ Failed to update anti-call setting.' }], XD_FOOTER) }, { quoted: msg });
    }
  }
};
