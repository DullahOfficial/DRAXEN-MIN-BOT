/**
 * Mode Command
 * Set bot mode: public | private | group | pm
 */

const botMode = require('../../utils/botMode');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
  name: 'mode',
  aliases: ['botmode', 'setmode'],
  description: 'Set bot operating mode (public / private / group / pm)',
  usage: '.mode <public|private|group|pm>',
  category: 'owner',
  ownerOnly: true,

  async execute(sock, msg, args, extra) {
    try {
      const current = botMode.getMode();

      if (!args[0]) {
        return await sock.sendMessage(extra.from, { text: stylishMessage('Mode', [{ label: 'Message', value: `🤖 *Bot Mode*\n\n` +
          `Current Mode: *${botMode.getModeLabel()}*\n\n` +
          `*Available Modes:*\n` +
          `  🌐 *.mode public*  — everyone can use commands (groups & DMs)\n` +
          `  🔒 *.mode private* — only owner & sudo can use commands\n` +
          `  👥 *.mode group*   — commands work in groups only\n` +
          `  💬 *.mode pm*      — commands work in private chats only` }], XD_FOOTER) }, { quoted: msg });
      }

      const input = args[0].toLowerCase();

      const aliases = {
        pub: 'public',
        priv: 'private',
        silent: 'private',
        restricted: 'private',
        grp: 'group',
        groups: 'group',
        dm: 'pm',
        dms: 'pm',
        inbox: 'pm'
      };

      const mode = aliases[input] || input;

      if (!botMode.VALID_MODES.includes(mode)) {
        return await sock.sendMessage(extra.from, { text: stylishMessage('Mode', [{ label: 'Error', value: `❌ *Invalid mode:* _${input}_\n\n` +
          `Choose one of: *public, private, group, pm*` }], XD_FOOTER) }, { quoted: msg });
      }

      if (mode === current) {
        return await sock.sendMessage(extra.from, { text: stylishMessage('Mode', [{ label: 'Message', value: `ℹ️ Bot is already in *${botMode.getModeLabel()}* mode.` }], XD_FOOTER) }, { quoted: msg });
      }

      botMode.setMode(mode);

      const descriptions = {
        public:  'Everyone can use commands in groups and DMs.',
        private: 'Only owner & sudo users can use commands.',
        group:   'Commands only work inside groups.',
        pm:      'Commands only work in private/DM chats.'
      };

      const icons = { public: '🌐', private: '🔒', group: '👥', pm: '💬' };

      return await sock.sendMessage(extra.from, { text: stylishMessage('Mode', [{ label: 'Message', value: `${icons[mode]} *Bot mode changed to ${mode.toUpperCase()}*\n\n` +
        `${descriptions[mode]}` }], XD_FOOTER) }, { quoted: msg });

    } catch (error) {
      console.error('Mode command error:', error);
      await sock.sendMessage(extra.from, { text: stylishMessage('Mode', [{ label: 'Error', value: '❌ Error changing bot mode.' }], XD_FOOTER) }, { quoted: msg });
    }
  }
};
