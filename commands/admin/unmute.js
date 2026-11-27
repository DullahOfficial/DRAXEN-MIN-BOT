/**
 * Unmute Command
 *
 * .unmute @user  — removes a user's mute so their messages stop being deleted
 * .unmute        — (no mention) reopens the group so all members can talk
 */

const database = require(require('path').join(global.__CORE__, 'database'));

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'unmute',
    aliases: ['unsilence', 'opengroup'],
    category: 'admin',
    description: 'Unmute a user or reopen the group',
    usage: '.unmute @user  OR  .unmute  (opens group)',
    groupOnly: true,
    adminOnly: true,
    botAdminNeeded: true,

    async execute(sock, msg, args, extra) {
        const jid = extra.from;
        try {
            const ctx       = msg.message?.extendedTextMessage?.contextInfo;
            const mentioned = ctx?.mentionedJid || [];
            const quoted    = ctx?.participant && ctx.stanzaId ? ctx.participant : null;
            const target    = mentioned[0] || quoted;

            // ── No target → open whole group ─────────────────────────────────
            if (!target) {
                await sock.groupSettingUpdate(jid, 'not_announcement');
                return await sock.sendMessage(jid, { text: stylishMessage('Unmute a user or reopen the group', [{ label: 'Status', value: 'Group Opened' }, { label: 'Note', value: 'All members can send messages again.' }], XD_FOOTER) }, { quoted: msg });
            }

            // ── Unmute specific user ──────────────────────────────────────────
            const removed = database.unmuteUser(jid, target);
            const num     = target.split('@')[0];

            if (!removed) {
                return await sock.sendMessage(jid, { text: stylishMessage('Unmute a user or reopen the group', [{ label: 'Info', value: `@${num} is not muted.` }], XD_FOOTER) }, { quoted: msg });
            }

            await sock.sendMessage(jid, { text: stylishMessage('Unmute a user or reopen the group', [{ label: 'Unmuted', value: `@${num} has been unmuted.` }, { label: 'Note', value: 'Their messages will no longer be deleted.' }], XD_FOOTER), mentions: [target] }, { quoted: msg });

        } catch (err) {
            console.error('[unmute] error:', err);
            await sock.sendMessage(jid, { text: stylishMessage('Unmute a user or reopen the group', [{ label: 'Error', value: err.message }], XD_FOOTER) }, { quoted: msg });
        }
    }
};
