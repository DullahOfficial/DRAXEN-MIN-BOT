const { stylishMessage } = require('../../lib/stylish');

module.exports = {
  name: 'delpp',
  aliases: ['deleteprofile', 'deppf', 'delprofilep', 'removedp'],
  category: 'owner',
  description: 'Remove the bot\'s profile picture',
  usage: '.delpp',

  async execute(sock, msg, args, extra) {
    try {
      if (!extra.isOwner) {
        return sock.sendMessage(extra.from, { text: stylishMessage('Error', [
          { label: 'Message', value: 'This command is only available for the owner!' },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
      }

      await extra.react('⏳');

      const botJid = sock.user?.id || sock.user?.lid;
      if (!botJid) {
        await extra.react('❌');
        return sock.sendMessage(extra.from, { text: stylishMessage('Error', [
          { label: 'Message', value: 'Could not determine bot JID.' },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
      }

      await sock.removeProfilePicture(botJid);

      await extra.react('✅');
      await sock.sendMessage(extra.from, {
        text: stylishMessage('Delete Profile Picture', [
          { label: 'Status', value: 'Successfully removed bot profile picture!' },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*'),
      }, { quoted: msg });
    } catch (error) {
      console.error('Error in delpp command:', error);
      try { await extra.react('❌'); } catch (_) {}
      try { await sock.sendMessage(extra.from, { text: stylishMessage('Error', [
          { label: 'Message', value: `Failed to remove profile picture: ${error.message}` },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg }); } catch (_) {}
    }
  },
};
