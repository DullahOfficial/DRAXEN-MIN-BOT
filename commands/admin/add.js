/**
 * Add Command
 * Add a member to the group by phone number
 * Usage: .add 255756715126
 */

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
  name: 'add',
  aliases: [],
  category: 'admin',
  description: 'Add a member to the group by phone number',
  usage: '.add <number>  e.g. .add 255756715126',
  groupOnly: true,
  adminOnly: true,
  botAdminNeeded: true,

  async execute(sock, msg, args, extra) {
    try {
      if (!args || args.length === 0) {
        return await sock.sendMessage(extra.from, { text: stylishMessage('Add Member', [{ label: 'Usage', value: '.add 923001234567' }], XD_FOOTER) }, { quoted: msg });
      }

      const raw = args[0].replace(/[^0-9]/g, '');

      if (!raw || raw.length < 7) {
        return await sock.sendMessage(extra.from, { text: stylishMessage('Add Member', [{ label: 'Error', value: 'Invalid phone number. Example: .add 255716945971' }], XD_FOOTER) }, { quoted: msg });
      }

      const jid = `${raw}@s.whatsapp.net`;

      const result = await sock.groupParticipantsUpdate(extra.from, [jid], 'add');

      const status = result && result[0] && result[0].status;

      if (status === '200') {
        await sock.sendMessage(extra.from, { text: stylishMessage('Add Member', [{ label: 'Added', value: `@${raw} has been added to the group!` }], XD_FOOTER), mentions: [jid] }, { quoted: msg });
      } else if (status === '403') {
        await sock.sendMessage(extra.from, { text: stylishMessage('Add Member', [{ label: 'Error', value: `@${raw} cannot be added — their privacy settings prevent being added to groups.` }], XD_FOOTER) }, { quoted: msg });
      } else if (status === '408') {
        await sock.sendMessage(extra.from, { text: stylishMessage('Add Member', [{ label: 'Error', value: `@${raw} is not registered on WhatsApp or the number is invalid.` }], XD_FOOTER) }, { quoted: msg });
      } else if (status === '409') {
        await sock.sendMessage(extra.from, { text: stylishMessage('Add Member', [{ label: 'Error', value: `@${raw} is already a member of this group.` }], XD_FOOTER) }, { quoted: msg });
      } else {
        await sock.sendMessage(extra.from, { text: stylishMessage('Add Member', [{ label: 'Error', value: `Failed to add ${raw}. Make sure the number is correct and I am an admin.` }], XD_FOOTER) }, { quoted: msg });
      }
    } catch (error) {
      console.error('Add command error:', error);
      await sock.sendMessage(extra.from, { text: stylishMessage('Add Member', [{ label: 'Error', value: 'Failed to add member. Make sure I am an admin and the number is valid.' }], XD_FOOTER) }, { quoted: msg });
    }
  }
};
