/**
 * Approve/Reject Command - Manage group join requests
 */

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'approve',
    aliases: ['acceptjoin', 'approvejoin'],
    category: 'admin',
    description: 'Approve or reject pending group join requests',
    usage: '.approve all | @user | none',
    groupOnly: true,
    adminOnly: true,
    botAdminNeeded: true,

    async execute(sock, msg, args, extra) {
        const { from, reply, react } = extra;
        const sub = args[0]?.toLowerCase();

        // ── Helper: fetch pending requests ────────────────────────────────
        const getPending = async () => {
            try {
                return await sock.groupRequestParticipantsList(from) || [];
            } catch {
                return [];
            }
        };

        // ── No args: show pending list ────────────────────────────────────
        if (!sub) {
            const pending = await getPending();
            if (!pending.length) {
                return await sock.sendMessage(extra.from, { text: stylishMessage('Join Requests', [{ label: 'Pending', value: 'No pending join requests in this group.' }], XD_FOOTER) });
            }
            const list = pending.map((r, i) => `  ${i + 1}. @${r.jid.split('@')[0]}`).join('\n');
            return await sock.sendMessage(from, { text: stylishMessage('Join Requests', [{ label: 'Pending', value: `${pending.length} request(s)` }, { label: 'Usage', value: '.approve all / .approve @user / .approve none' }], XD_FOOTER), mentions: pending });
        }

        // ── approve all ───────────────────────────────────────────────────
        if (sub === 'all') {
            const pending = await getPending();
            if (!pending.length) return await sock.sendMessage(extra.from, { text: stylishMessage('Approve', [{ label: 'Pending', value: 'No pending join requests.' }], XD_FOOTER) });

            const jids = pending.map(r => r.jid);
            await sock.groupRequestParticipantsUpdate(from, jids, 'approve');
            await react('✅');
            return await sock.sendMessage(from, { text: stylishMessage('Approve', [{ label: 'Approved', value: `${jids.length} join request(s)` }], XD_FOOTER) });
        }

        // ── approve none (reject all) ─────────────────────────────────────
        if (sub === 'none') {
            const pending = await getPending();
            if (!pending.length) return await sock.sendMessage(extra.from, { text: stylishMessage('Approve', [{ label: 'Pending', value: 'No pending join requests.' }], XD_FOOTER) });

            const jids = pending.map(r => r.jid);
            await sock.groupRequestParticipantsUpdate(from, jids, 'reject');
            await react('✅');
            return await sock.sendMessage(from, { text: stylishMessage('Approve', [{ label: 'Rejected', value: `${jids.length} join request(s)` }], XD_FOOTER) });
        }

        // ── approve @user ─────────────────────────────────────────────────
        const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
        const quoted    = msg.message?.extendedTextMessage?.contextInfo?.participant;
        let targetJid   = mentioned[0] || quoted || null;

        if (!targetJid && args[0]) {
            const num = args[0].replace(/\D/g, '');
            if (num.length >= 7) targetJid = `${num}@s.whatsapp.net`;
        }

        if (!targetJid) {
            return await sock.sendMessage(extra.from, { text: stylishMessage('Approve', [{ label: 'Usage', value: '.approve all — approve all | .approve @user — approve one | .approve none — reject all' }], XD_FOOTER) });
        }

        await sock.groupRequestParticipantsUpdate(from, [targetJid], 'approve');
        await react('✅');
        const num = targetJid.split('@')[0];
        return await sock.sendMessage(from, { text: stylishMessage('Approve', [{ label: 'Approved', value: `@${num} has been approved to join the group.` }], XD_FOOTER), mentions: [targetJid] });
    }
};
