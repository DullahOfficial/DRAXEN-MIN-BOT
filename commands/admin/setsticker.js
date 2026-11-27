const database = require(require('path').join(global.__CORE__, 'database'));

const VALID_ACTIONS = ['promote', 'demote', 'kick', 'warn', 'add', 'tagall', 'mute'];

const ACTION_DESC = {
  promote: 'Promotes the quoted member to admin',
  demote:  'Demotes the quoted admin to member',
  kick:    'Removes the quoted member from the group',
  warn:    'Warns the quoted member (kicks on max warns)',
  add:     'Re-adds the quoted member to the group',
  tagall:  'Tags all group members',
  mute:    'Mutes the quoted member (bot ignores them)',
};

// Keys that must be skipped when looking for the real message type
const SKIP_KEYS = ['messageContextInfo', 'protocolMessage', 'senderKeyDistributionMessage'];

const WRAPPERS = [
  'ephemeralMessage',
  'viewOnceMessage',
  'viewOnceMessageV2',
  'viewOnceMessageV2Extension',
  'documentWithCaptionMessage',
];

function resolveContent(message) {
  if (!message) return null;
  const keys = Object.keys(message).filter(k => !SKIP_KEYS.includes(k));
  const top = keys[0];
  if (!top) return null;
  if (WRAPPERS.includes(top)) return message[top]?.message || null;
  return message;
}

function extractContextInfo(msg) {
  const content = resolveContent(msg.message);
  if (!content) return null;
  // Find the real message type, skipping protocol/meta keys
  const keys = Object.keys(content).filter(k => !SKIP_KEYS.includes(k));
  const top = keys[0];
  if (!top) return null;
  return content[top]?.contextInfo || null;
}

function toBase64Hash(raw) {
  if (!raw) return null;
  if (Buffer.isBuffer(raw)) return raw.toString('base64');
  if (typeof raw === 'object') return Buffer.from(Object.values(raw)).toString('base64');
  return null;
}

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
  name: 'setsticker',
  aliases: ['stickeraction', 'stickertrigger'],
  category: 'admin',
  description: 'Set a sticker to trigger a group action on the quoted member when sent',
  usage: '.setsticker <action> — reply to a sticker\n.setsticker list\n.setsticker clear <action>',
  groupOnly: true,
  adminOnly: true,

  async execute(sock, msg, args, extra) {
    try {
      const sub = args[0]?.toLowerCase();

      if (!sub) {
        const actionLines = VALID_ACTIONS.map(a => `  • *${a}* — ${ACTION_DESC[a]}`).join('\n');
        return await sock.sendMessage(extra.from, { text: stylishMessage('Set a sticker to trigger a group action on the quoted member when sent', [{ label: 'Usage', value: '.setsticker <action> — reply to a sticker' }, { label: 'Actions', value: actionLines }, { label: 'Other', value: '.setsticker list | .setsticker clear <action>' }], XD_FOOTER) }, { quoted: msg });
      }

      const groupSettings = database.getGroupSettings(extra.from);
      const stickerActions = groupSettings.stickerActions || {};

      if (sub === 'list') {
        const entries = Object.entries(stickerActions);
        if (!entries.length) return await sock.sendMessage(extra.from, { text: stylishMessage('Set a sticker to trigger a group action on the quoted member when sent', [{ label: 'Info', value: 'No sticker triggers set for this group.' }], XD_FOOTER) }, { quoted: msg });
        const lines = entries.map(([action]) => `  • *${action}* → ${ACTION_DESC[action]} ✅`).join('\n');
        return await sock.sendMessage(extra.from, { text: stylishMessage('Set a sticker to trigger a group action on the quoted member when sent', [{ label: 'Triggers', value: lines }, { label: 'Note', value: "Reply to a member's message with the set sticker to trigger the action." }], XD_FOOTER) }, { quoted: msg });
      }

      if (sub === 'clear') {
        const toClear = args[1]?.toLowerCase();
        if (!toClear || !VALID_ACTIONS.includes(toClear)) {
          return await sock.sendMessage(extra.from, { text: stylishMessage('Set a sticker to trigger a group action on the quoted member when sent', [{ label: 'Error', value: 'Specify a valid action to clear:' }, { label: 'Valid', value: VALID_ACTIONS.join(', ') }], XD_FOOTER) }, { quoted: msg });
        }
        if (!stickerActions[toClear]) {
          return await sock.sendMessage(extra.from, { text: stylishMessage('Set a sticker to trigger a group action on the quoted member when sent', [{ label: 'Error', value: `No sticker trigger set for *${toClear}*.` }], XD_FOOTER) }, { quoted: msg });
        }
        delete stickerActions[toClear];
        database.updateGroupSettings(extra.from, { stickerActions });
        return await sock.sendMessage(extra.from, { text: stylishMessage('Set a sticker to trigger a group action on the quoted member when sent', [{ label: 'Done', value: `Sticker trigger for *${toClear}* cleared.` }], XD_FOOTER) }, { quoted: msg });
      }

      if (!VALID_ACTIONS.includes(sub)) {
        return await sock.sendMessage(extra.from, { text: stylishMessage('Set a sticker to trigger a group action on the quoted member when sent', [{ label: 'Error', value: 'Invalid action.' }, { label: 'Valid', value: VALID_ACTIONS.join(', ') }], XD_FOOTER) }, { quoted: msg });
      }

      const ctx = extractContextInfo(msg);
      const quotedSticker = ctx?.quotedMessage?.stickerMessage;

      if (!quotedSticker) {
        return await sock.sendMessage(extra.from, { text: stylishMessage('Set a sticker to trigger a group action on the quoted member when sent', [{ label: 'Error', value: 'Please *reply to a sticker* to set it as the trigger!' }], XD_FOOTER) }, { quoted: msg });
      }

      // Use fileSha256 as primary, fileEncSha256 as fallback
      const hash = toBase64Hash(quotedSticker.fileSha256) || toBase64Hash(quotedSticker.fileEncSha256);
      if (!hash) return await sock.sendMessage(extra.from, { text: stylishMessage('Set a sticker to trigger a group action on the quoted member when sent', [{ label: 'Error', value: 'Could not read sticker fingerprint. Try a different sticker.' }], XD_FOOTER) }, { quoted: msg });

      // Store both hashes so the trigger can match on either
      stickerActions[sub] = {
        fileSha256:    toBase64Hash(quotedSticker.fileSha256)    || null,
        fileEncSha256: toBase64Hash(quotedSticker.fileEncSha256) || null,
      };
      database.updateGroupSettings(extra.from, { stickerActions });

      return await sock.sendMessage(extra.from, { text: stylishMessage('Set a sticker to trigger a group action on the quoted member when sent', [{ label: 'Done', value: 'Sticker trigger set!' }, { label: 'Action', value: sub }, { label: 'Details', value: ACTION_DESC[sub] }, { label: 'Note', value: `When an admin replies to a member's message with this sticker, *${sub}* will be applied to the quoted member.` }], XD_FOOTER) }, { quoted: msg });

    } catch (error) {
      await sock.sendMessage(extra.from, { text: stylishMessage('Set a sticker to trigger a group action on the quoted member when sent', [{ label: 'Error', value: error.message }], XD_FOOTER) }, { quoted: msg });
    }
  }
};
