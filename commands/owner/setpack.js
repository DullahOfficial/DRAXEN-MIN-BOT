'use strict';

/**
 * SetPack — owner only
 *
 * Sticker pack metadata. Stored in SQLite via database.js, so it survives
 * restarts and the loader re-extracting the application directory.
 *
 * `author` and `stickerAuthor` are written together. They are the same idea —
 * take.js prefers stickerAuthor and falls back to author, while sticker.js and
 * circlesticker.js read author only — so keeping them in step avoids stickers
 * being credited differently depending on which command produced them.
 */

const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

const shown = (v) => (v === undefined || v === null || v === '') ? 'not set' : v;

function statusFields(prefix) {
  return [
    { label: 'Pack name', value: shown(database.getBotSetting('packname')) },
    { label: 'Author', value: shown(database.getBotSetting('author')) },
    { label: 'Set name', value: `${prefix}setpack name <text>` },
    { label: 'Set author', value: `${prefix}setpack author <text>` },
    { label: 'Reset', value: `${prefix}setpack reset` }
  ];
}

module.exports = {
  name: 'setpack',
  aliases: ['setpackname', 'stickerpack', 'setstickerpack'],
  category: 'owner',
  description: 'Set the sticker pack name and author used on every sticker the bot makes',
  usage: '.setpack name <text> | .setpack author <text> | .setpack reset',
  ownerOnly: true,
  adminOnly: false,
  groupOnly: false,
  botAdminOnly: false,

  async execute(sock, msg, args, extra) {
    try {
      const prefix = database.getBotSetting('prefix') || '.';
      const sub = String(args[0] || '').trim().toLowerCase();
      const value = args.slice(1).join(' ').trim();

      if (!sub || sub === 'status') {
        return sock.sendMessage(extra.from, { text: stylishMessage('Sticker Pack', statusFields(prefix), XD_FOOTER) }, { quoted: msg });
      }

      if (sub === 'reset') {
        const d = database.BOT_SETTINGS_DEFAULTS;
        database.setBotSetting('packname', d.packname);
        database.setBotSetting('author', d.author);
        database.setBotSetting('stickerAuthor', d.stickerAuthor);
        return sock.sendMessage(extra.from, { text: stylishMessage('Sticker Pack', [
          { label: 'Status', value: 'Reset to defaults.' },
          ...statusFields(prefix).slice(0, 2)
        ], XD_FOOTER) }, { quoted: msg });
      }

      if (sub !== 'name' && sub !== 'author') {
        return sock.sendMessage(extra.from, { text: stylishMessage('Sticker Pack', [
          { label: 'Error', value: 'Unknown option.' },
          { label: 'Tip', value: 'Use name, author or reset.' },
          { label: 'Example', value: `${prefix}setpack name My Pack` }
        ], XD_FOOTER) }, { quoted: msg });
      }

      if (!value) {
        return sock.sendMessage(extra.from, { text: stylishMessage('Sticker Pack', [
          { label: 'Error', value: 'Provide a value.' },
          { label: 'Example', value: `${prefix}setpack ${sub} ${sub === 'name' ? 'My Pack' : 'My Name'}` }
        ], XD_FOOTER) }, { quoted: msg });
      }

      if (value.length > 60) {
        return sock.sendMessage(extra.from, { text: stylishMessage('Sticker Pack', [
          { label: 'Error', value: 'Too long. Maximum 60 characters.' }
        ], XD_FOOTER) }, { quoted: msg });
      }

      if (sub === 'name') {
        database.setBotSetting('packname', value);
      } else {
        // keep both in step — see the note at the top of this file
        database.setBotSetting('author', value);
        database.setBotSetting('stickerAuthor', value);
      }

      return sock.sendMessage(extra.from, { text: stylishMessage('Sticker Pack', [
        { label: 'Status', value: `${sub === 'name' ? 'Pack name' : 'Author'} updated.` },
        ...statusFields(prefix).slice(0, 2),
        { label: 'Tip', value: 'Make a sticker to see the change.' }
      ], XD_FOOTER) }, { quoted: msg });
    } catch (error) {
      console.error('SetPack command error:', error);
      return sock.sendMessage(extra.from, { text: stylishMessage('Sticker Pack', [
        { label: 'Error', value: 'Failed to update sticker pack — ' + error.message }
      ], XD_FOOTER) }, { quoted: msg });
    }
  },
};
