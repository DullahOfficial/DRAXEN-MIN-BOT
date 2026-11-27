/**
 * Mute Command
 *
 * .mute @user   — silences a specific user (bot deletes their messages automatically)
 * .mute         — (no mention) locks the entire group so only admins can talk
 */

const database = require(require('path').join(global.__CORE__, 'database'));

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'mute',
    aliases: ['silence', 'closegroup'],
    category: 'admin',
    description: 'Mute a user (auto-deletes their messages) or lock the whole group',
    usage: '.mute @user  OR  .mute  (locks group)',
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

            // ── No target → lock whole group ─────────────────────────────────
            if (!target) {
                await sock.groupSettingUpdate(jid, 'announcement');
                return await sock.sendMessage(jid, { text: stylishMessage('Mute a user (auto-deletes their messages) or lock the whole group', [{ label: 'Status', value: 'Group Locked' }, { label: 'Note', value: 'Only admins can send messages now. Use `.unmute` to reopen.' }], XD_FOOTER) }, { quoted: msg });
            }

            // ── Validate target ───────────────────────────────────────────────
            const botId = sock.user?.id ? sock.user.id.split(':')[0] + '@s.whatsapp.net' : null;
            if (botId && (target === botId || target === sock.user?.id)) {
                return await sock.sendMessage(jid, { text: stylishMessage('Mute a user (auto-deletes their messages) or lock the whole group', [{ label: 'Error', value: 'I cannot mute myself!' }], XD_FOOTER) }, { quoted: msg });
            }

            const isTargetAdmin = extra.groupMetadata?.participants?.some(
                p => (p.id === target || p.lid === target) &&
                     (p.admin === 'admin' || p.admin === 'superadmin')
            );
            if (isTargetAdmin) {
                return await sock.sendMessage(jid, { text: stylishMessage('Mute a user (auto-deletes their messages) or lock the whole group', [{ label: 'Error', value: 'Cannot mute a group admin!' }], XD_FOOTER) }, { quoted: msg });
            }

            // ── Mute the user ─────────────────────────────────────────────────
            database.muteUser(jid, target);
            database.clearWarnings(jid, target);   // wipe their warns too

            const num = target.split('@')[0];
            await sock.sendMessage(jid, { text: stylishMessage('Mute a user (auto-deletes their messages) or lock the whole group', [{ label: 'Muted', value: `@${num} has been muted.` }, { label: 'Note', value: 'Their messages will be automatically deleted. Their warnings have been cleared.' }, { label: 'Usage', value: 'Use .unmute @user to restore their access.' }], XD_FOOTER), mentions: [target] }, { quoted: msg });

        } catch (err) {
            console.error('[mute] error:', err);
            await sock.sendMessage(jid, { text: stylishMessage('Mute a user (auto-deletes their messages) or lock the whole group', [{ label: 'Error', value: err.message }], XD_FOOTER) }, { quoted: msg });
        }
    }
};
