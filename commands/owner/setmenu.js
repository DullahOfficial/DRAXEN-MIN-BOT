'use strict';

/**
 * SetMenu Command — owner only
 *
 * Menu presentation settings are stored only in SQLite through database.js.
 */

const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

const MENU_STYLES = {
  '1': 'Document with thumbnail ad reply',
  '2': 'Simple text reply',
  '3': 'Text with external ad reply',
  '4': '𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜 branded image menu',
  '5': 'Interactive native flow message',
  '6': 'Payment request style',
};

const DISPLAY_OPTIONS = {
  memory:   { key: 'showMemory',      label: 'Memory usage' },
  uptime:   { key: 'showUptime',      label: 'Uptime' },
  plugins:  { key: 'showPluginCount', label: 'Command count' },
  progress: { key: 'showProgressBar', label: 'RAM progress bar' },
};

// .getsettings labels these menumemory / menuuptime / menucommands /
// menuprogress, which did not match the keys accepted here. Accept both
// spellings so whatever a user reads in settings also works as a command.
Object.assign(DISPLAY_OPTIONS, {
  menumemory:   DISPLAY_OPTIONS.memory,
  menuuptime:   DISPLAY_OPTIONS.uptime,
  menucommands: DISPLAY_OPTIONS.plugins,
  commands:     DISPLAY_OPTIONS.plugins,
  menuprogress: DISPLAY_OPTIONS.progress,
  ram:          DISPLAY_OPTIONS.progress,
});

const flag = (enabled) => enabled ? '✅ ON' : '❌ OFF';

function detailFields(current) {
  return [
    { label: 'Memory', value: flag(current.showMemory) },
    { label: 'Uptime', value: flag(current.showUptime) },
    { label: 'Commands', value: flag(current.showPluginCount) },
    { label: 'Progress Bar', value: flag(current.showProgressBar) }
  ];
}

module.exports = {
  name: 'setmenu',
  aliases: ['menustyle', 'menuset'],
  category: 'owner',
  description: 'Set menu style and display details',
  usage: '.setmenu <1-6> | .setmenu <memory|uptime|plugins|progress> [on|off] | .setmenu all <on|off>',
  ownerOnly: true,
  adminOnly: false,
  groupOnly: false,
  botAdminOnly: false,

  async execute(sock, msg, args, extra) {
    try {
      const first = String(args[0] || '').trim().toLowerCase();
      const second = String(args[1] || '').trim().toLowerCase();
      const prefix = database.getBotSetting('prefix') || '.';

      if (!first || first === 'status') {
        const current = database.getMenuSettings();
        const styles = Object.entries(MENU_STYLES)
          .map(([style, description]) => `${style}. ${description}${style === current.menuStyle ? ' ✅' : ''}`)
          .join('\n');
        return sock.sendMessage(extra.from, { text: stylishMessage('Menu Style Settings', [
          { label: 'Current Style', value: `${current.menuStyle} — ${MENU_STYLES[current.menuStyle]}` },
          ...detailFields(current),
          { label: 'Available Styles', value: styles },
          { label: 'Style', value: `${prefix}setmenu <1-6>` },
          { label: 'Details', value: `${prefix}setmenu memory on|off` },
          { label: 'Flip one', value: `${prefix}setmenu memory` },
          { label: 'Flip all', value: `${prefix}setmenu all off` },
          { label: 'Options', value: 'memory, uptime, plugins (commands), progress' }
        ], XD_FOOTER) }, { quoted: msg });
      }

      if (database.MENU_STYLE_VALUES.includes(first)) {
        database.updateMenuSettings({ menuStyle: first });
        return sock.sendMessage(extra.from, { text: stylishMessage('Menu Style Settings', [
          { label: 'Status', value: `Menu style set to Style ${first}!` },
          { label: 'Style', value: MENU_STYLES[first] },
          { label: 'Tip', value: `Send ${prefix}menu to preview the new style.` }
        ], XD_FOOTER) }, { quoted: msg });
      }

      // `.setmenu all on|off` — flip every display detail at once.
      if (first === 'all') {
        if (!['on', 'off'].includes(second)) {
          return sock.sendMessage(extra.from, { text: stylishMessage('Menu Style Settings', [
            { label: 'Error', value: 'Choose on or off.' },
            { label: 'Example', value: `${prefix}setmenu all off` }
          ], XD_FOOTER) }, { quoted: msg });
        }
        const enabled = second === 'on';
        const patch = {};
        for (const o of Object.values(DISPLAY_OPTIONS)) patch[o.key] = enabled;
        database.updateMenuSettings(patch);
        return sock.sendMessage(extra.from, { text: stylishMessage('Menu Style Settings', [
          { label: 'Status', value: `All menu details are now ${flag(enabled)}.` },
          ...detailFields(database.getMenuSettings()),
          { label: 'Tip', value: `Send ${prefix}menu to preview the change.` }
        ], XD_FOOTER) }, { quoted: msg });
      }

      const option = DISPLAY_OPTIONS[first];
      if (option) {
        let enabled;
        if (second === 'on' || second === 'off') {
          enabled = second === 'on';
        } else if (!second || second === 'toggle') {
          // Bare `.setmenu memory` flips whatever it is now, so you do not
          // have to check the current state before changing it.
          enabled = !database.getMenuSettings()[option.key];
        } else {
          return sock.sendMessage(extra.from, { text: stylishMessage('Menu Style Settings', [
            { label: 'Error', value: `Choose on or off for ${option.label}.` },
            { label: 'Example', value: `${prefix}setmenu ${first} on` },
            { label: 'Tip', value: `Or just ${prefix}setmenu ${first} to flip it.` }
          ], XD_FOOTER) }, { quoted: msg });
        }

        database.updateMenuSettings({ [option.key]: enabled });
        return sock.sendMessage(extra.from, { text: stylishMessage('Menu Style Settings', [
          { label: 'Status', value: `${option.label} is now ${flag(enabled)}.` },
          ...detailFields(database.getMenuSettings()),
          { label: 'Tip', value: `Send ${prefix}menu to preview the change.` }
        ], XD_FOOTER) }, { quoted: msg });
      }

      return sock.sendMessage(extra.from, { text: stylishMessage('Menu Style Settings', [
        { label: 'Error', value: 'Invalid menu setting!' },
        { label: 'Tip', value: 'Choose a style from 1 to 6, or use one of: memory, uptime, plugins (or commands), progress, all' }
      ], XD_FOOTER) }, { quoted: msg });
    } catch (error) {
      console.error('SetMenu command error:', error);
      await sock.sendMessage(extra.from, { text: stylishMessage('Menu Style Settings', [
        { label: 'Error', value: 'Failed to update menu settings — ' + error.message }
      ], XD_FOOTER) }, { quoted: msg });
    }
  },
};
