'use strict';

/**
 * SetMaxWarn — owner only
 *
 * How many warnings a member may collect before the bot removes them.
 * Read in 13 places across handler.js, the anti-* features, warn.js and the
 * sticker triggers, all of which use `database.getBotSetting('maxWarnings') || 3`.
 *
 * Stored in SQLite so it survives restarts and the loader re-extracting the
 * application directory.
 */

const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

const MIN = 1;
const MAX = 20;

module.exports = {
  name: 'setmaxwarn',
  aliases: ['maxwarn', 'warnlimit', 'setwarnlimit'],
  category: 'owner',
  description: 'Set how many warnings a member gets before being removed',
  usage: '.setmaxwarn <1-20>',
  ownerOnly: true,
  adminOnly: false,
  groupOnly: false,
  botAdminOnly: false,

  async execute(sock, msg, args, extra) {
    try {
      const prefix = database.getBotSetting('prefix') || '.';
      const current = database.getBotSetting('maxWarnings');
      const raw = String(args[0] || '').trim();

      if (!raw) {
        return sock.sendMessage(extra.from, { text: stylishMessage('Warning Limit', [
          { label: 'Current limit', value: `${current} warning${current === 1 ? '' : 's'}` },
          { label: 'Effect', value: 'Members are removed once they reach it.' },
          { label: 'Usage', value: `${prefix}setmaxwarn <${MIN}-${MAX}>` },
          { label: 'Example', value: `${prefix}setmaxwarn 5` }
        ], XD_FOOTER) }, { quoted: msg });
      }

      if (!/^\d+$/.test(raw)) {
        return sock.sendMessage(extra.from, { text: stylishMessage('Warning Limit', [
        { label: 'Error', value: `${raw} is not a number.` },
        { label: 'Tip', value: `Use a whole number from ${MIN} to ${MAX}.` }
      ], XD_FOOTER) }, { quoted: msg });
      }

      const value = parseInt(raw, 10);
      if (value < MIN || value > MAX) {
        return sock.sendMessage(extra.from, { text: stylishMessage('Warning Limit', [
          { label: 'Error', value: 'Out of range.' },
          { label: 'Tip', value: `Choose a value from ${MIN} to ${MAX}.` }
        ], XD_FOOTER) }, { quoted: msg });
      }

      if (value === current) {
        return sock.sendMessage(extra.from, { text: stylishMessage('Warning Limit', [
        { label: 'Status', value: `Already set to ${value}.` }
      ], XD_FOOTER) }, { quoted: msg });
      }

      database.setBotSetting('maxWarnings', value);

      return sock.sendMessage(extra.from, { text: stylishMessage('Warning Limit', [
        { label: 'Status', value: `Warning limit set to ${value}.` },
        { label: 'Effect', value: `Members are now removed after ${value} warning${value === 1 ? '' : 's'}.` },
        { label: 'Was', value: String(current) }
      ], XD_FOOTER) }, { quoted: msg });
    } catch (error) {
      console.error('SetMaxWarn command error:', error);
      return sock.sendMessage(extra.from, { text: stylishMessage('Warning Limit', [
        { label: 'Error', value: 'Failed to update warning limit — ' + error.message }
      ], XD_FOOTER) }, { quoted: msg });
    }
  },
};
