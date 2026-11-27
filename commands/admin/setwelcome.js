/**
 * Set Welcome - Customize welcome message
 */

const db = require(require('path').join(global.__CORE__, 'database'));
const { getBotNameSync } = require('../../lib/botIdentity');

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
  name: 'setwelcome',
  aliases: ['welcometext'],
  category: 'admin',
  desc: 'Set custom welcome/goodbye message or toggle no-profile-photo mode',
  usage: '.setwelcome <message> | .setwelcome nopp | .setwelcome reset',
  groupOnly: true,
  adminOnly: true,
  botAdminNeeded: true,
  execute: async (sock, msg, args) => {
    try {
      const groupId = msg.key.remoteJid;
      const groupSettings = db.getGroupSettings(groupId);

      // No args: show current settings
      if (!args.length) {
        const noppStatus = groupSettings.welcomeNoPP ? '✅ ON (text only)' : '❌ OFF (with profile photo)';
        return await sock.sendMessage(groupId, { text: stylishMessage('Welcome Settings', [{ label: 'Message', value: groupSettings.welcomeMessage }, { label: 'No-photo mode', value: noppStatus }, { label: 'Variables', value: '@user, @group, groupDesc, time, #memberCount, botName' }, { label: 'Commands', value: '.setwelcome <message> | .setwelcome nopp | .setwelcome reset' }], XD_FOOTER) });
      }

      const input = args.join(' ').trim();

      // nopp toggle
      if (input.toLowerCase() === 'nopp') {
        const newNoPP = !groupSettings.welcomeNoPP;
        db.updateGroupSettings(groupId, { welcomeNoPP: newNoPP });
        return await sock.sendMessage(groupId, { text: stylishMessage('Welcome Settings', [{ label: 'No-photo mode', value: newNoPP ? 'ON — welcome & goodbye messages will be sent as text only (no profile photo).' : 'OFF — welcome & goodbye messages will include the member profile photo (or group photo as fallback).' }], XD_FOOTER) });
      }

      // reset to default
      if (input.toLowerCase() === 'reset') {
        db.updateGroupSettings(groupId, { welcomeMessage: db.getDefaultGroupSettings().welcomeMessage });
        return await sock.sendMessage(groupId, { text: stylishMessage('Welcome Settings', [{ label: 'Done', value: 'Welcome message reset to default.' }], XD_FOOTER) });
      }

      // Set custom message
      if (input.length > 500) {
        return await sock.sendMessage(groupId, { text: stylishMessage('Welcome Settings', [{ label: 'Error', value: 'Welcome message is too long! Maximum 500 characters.' }], XD_FOOTER) });
      }

      db.updateGroupSettings(groupId, { welcomeMessage: input });

      const preview = input
        .replace(/@user/g, '@' + (msg.key.participant || msg.key.remoteJid).split('@')[0])
        .replace(/@group/g, 'This Group')
        .replace(/groupDesc/g, 'Group description here')
        .replace(/time/g, new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Karachi' }))
        .replace(/#memberCount/g, '?')
        .replace(/botName/g, getBotNameSync());

      await sock.sendMessage(groupId, { text: stylishMessage('Welcome Updated', [{ label: 'Preview', value: preview }], XD_FOOTER), mentions: [msg.key.participant] });

    } catch (error) {
      console.error('Set Welcome Error:', error);
      await sock.sendMessage(msg.key.remoteJid, { text: stylishMessage('Welcome Settings', [{ label: 'Error', value: error.message }], XD_FOOTER) });
    }
  }
};
