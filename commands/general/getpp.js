const axios = require('axios');
const { stylishMessage } = require('../../lib/stylish');
const { tryFetchProfilePictureUrl, displayUserTag } = require('../../utils/jidHelper');

function toJid(input) {
  if (!input) return null;
  let s = String(input).trim();
  if (s.includes('@')) return s;
  s = s.replace(/[^0-9]/g, '');
  if (!s) return null;
  return `${s}@s.whatsapp.net`;
}

async function downloadBuffer(url, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 30000,
        headers: { 'User-Agent': 'WhatsApp/2.24.6.77 A' }
      });
      return Buffer.from(response.data);
    } catch (e) {
      if (i === retries - 1) throw e;
      await new Promise(r => setTimeout(r, 1000 * (i + 1)));
    }
  }
}

module.exports = {
  name: 'getpp',
  aliases: ['gp', 'getpic', 'getdp', 'profilepic', 'pp', 'pfp'],
  category: 'general',
  description: 'Get profile picture of a user (works in DMs and groups, supports @lid)',
  usage: '.getpp <phone> | reply | tag | (no arg = your own)',

  async execute(sock, msg, args, extra) {
    try {
      let targetUser = null;
      const ctx = msg.message?.extendedTextMessage?.contextInfo
                || msg.message?.imageMessage?.contextInfo
                || msg.message?.videoMessage?.contextInfo
                || {};

      // 1) Mention / tag
      if (Array.isArray(ctx.mentionedJid) && ctx.mentionedJid.length) {
        targetUser = ctx.mentionedJid[0];
      }

      // 2) Phone number / JID argument
      if (!targetUser && args && args.length && args[0] && !args[0].startsWith('@')) {
        targetUser = toJid(args[0]);
      }

      // 3) Reply to a message
      if (!targetUser && ctx.quotedMessage) {
        if (ctx.participant) {
          // Group: participant is the sender of the quoted message
          targetUser = ctx.participant;
        } else if (ctx.remoteJid && ctx.remoteJid.endsWith('@s.whatsapp.net')) {
          // DM: remoteJid is the other person's user JID (not a group)
          targetUser = ctx.remoteJid;
        }
      }

      // 4) Default — sender themselves
      if (!targetUser) {
        targetUser = extra.sender
          || msg.key.participant
          || msg.key.remoteJid;
      }

      if (!targetUser) {
        return sock.sendMessage(extra.from, { text: stylishMessage('Get Profile Picture', [
          { label: 'Message', value: 'Could not identify target user.' },
          { label: 'Usage', value: '.getpp 254798570132\n.getpp @user\nReply to a message with .getpp' },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
      }

      const from = extra.from || msg.key.remoteJid;
      const groupMeta = extra.groupMetadata || null;
      const tag = displayUserTag(targetUser, groupMeta);

      let result;
      try {
        result = await tryFetchProfilePictureUrl(sock, targetUser, groupMeta);
      } catch (e) {
        const code = e?.output?.statusCode;
        const m = (e?.message || '').toLowerCase();
        if (code === 401 || m.includes('forbidden') || m.includes('unauthorized')) {
          return sock.sendMessage(extra.from, { text: stylishMessage('Error', [
          { label: 'Message', value: `@${tag}'s profile picture is private.` },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝙁𝘼𝙇𝘾𝙊𝙉 𝙓𝘿*') }, { quoted: msg });
        }
        if (code === 404 || code === 500 || m.includes('not found') || m.includes('item-not-found')) {
          return sock.sendMessage(extra.from, { text: stylishMessage('Error', [
          { label: 'Message', value: `No profile picture set for @${tag}.` },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
        }
        return sock.sendMessage(extra.from, { text: stylishMessage('Error', [
          { label: 'Message', value: `Could not fetch profile picture for @${tag}.` },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
      }

      if (!result || !result.url) {
        return sock.sendMessage(extra.from, { text: stylishMessage('Error', [
          { label: 'Message', value: `No profile picture found for @${tag}.` },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
      }

      let buffer;
      try {
        buffer = await downloadBuffer(result.url);
      } catch (dlErr) {
        return sock.sendMessage(extra.from, { text: stylishMessage('Error', [
          { label: 'Message', value: `Failed to download profile picture for @${tag}. Try again later.` },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
      }

      await sock.sendMessage(from, {
        image: buffer,
        caption: `👤 Profile picture of @${tag}`,
        mentions: [targetUser, result.jid].filter((v, i, a) => v && a.indexOf(v) === i),
      }, { quoted: msg });

    } catch (error) {
      try { await sock.sendMessage(extra.from, { text: stylishMessage('Error', [
          { label: 'Message', value: 'Profile picture not found for this user.' },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg }); } catch (_) {}
    }
  },
};
