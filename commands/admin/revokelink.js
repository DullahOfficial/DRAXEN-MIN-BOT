/**
 * Revoke Link — sock.groupRevokeInvite
 * Kills the current invite and returns the new code.
 */

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'revokelink',
    aliases: ['resetlink', 'revoke', 'newlink'],
    category: 'admin',
    description: 'Reset the group invite link (old links stop working)',
    usage: '.revokelink',
    groupOnly: true,
    adminOnly: true,
    botAdminNeeded: true,

    async execute(sock, msg, args, extra) {
        try {
            if (extra.react) await extra.react('🔁').catch(() => {});

            const code = await sock.groupRevokeInvite(extra.from);
            if (!code) throw new Error('WhatsApp did not return a new invite code.');

            const link = `https://chat.whatsapp.com/${code}`;
            const name = extra.groupMetadata?.subject || 'this group';

            if (extra.react) await extra.react('✅').catch(() => {});
            await sock.sendMessage(extra.from, { text: stylishMessage('Reset the group invite link (old links stop working)', [{ label: 'Group', value: name }, { label: 'Link', value: link }, { label: 'Warning', value: 'Every old link for this group is now dead.' }], XD_FOOTER) }, { quoted: msg });
        } catch (error) {
            console.error('[revokelink]', error.message);
            if (extra.react) await extra.react('❌').catch(() => {});
            const denied = /not-authorized|401|403|forbidden/i.test(error.message || '');
            await sock.sendMessage(extra.from, { text: stylishMessage('Reset the group invite link (old links stop working)', [{ label: 'Error', value: denied ? 'I cannot reset the link. Make sure the bot is an admin.' : `Failed to reset link: ${error.message}` }], XD_FOOTER) }, { quoted: msg });
        }
    },
};
