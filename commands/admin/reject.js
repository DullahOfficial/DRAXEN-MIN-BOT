/**
 * Reject Command - Reject pending group join requests
 */

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'reject',
    aliases: ['rejectjoin', 'declinejoin', 'decline'],
    category: 'admin',
    description: 'Reject pending group join requests',
    usage: '.reject all | @user',
    groupOnly: true,
    adminOnly: true,
    botAdminNeeded: true,

    async execute(sock, msg, args, extra) {
        const { from, reply, react } = extra;
        const sub = args[0]?.toLowerCase();

        const getPending = async () => {
            try {
                return await sock.groupRequestParticipantsList(from) || [];
            } catch {
                return [];
            }
        };

        // ── reject all ────────────────────────────────────────────────────
        if (sub === 'all') {
            const pending = await getPending();
            if (!pending.length) return await sock.sendMessage(extra.from, { text: stylishMessage('Reject', [{ label: 'Pending', value: 'No pending join requests.' }], XD_FOOTER) });

            const jids = pending.map(r => r.jid);
            await sock.groupRequestParticipantsUpdate(from, jids, 'reject');
            await react('✅');
            return await sock.sendMessage(from, { text: stylishMessage('Reject', [{ label: 'Rejected', value: `${jids.length} join request(s)` }], XD_FOOTER) });
        }

        // ── reject @user ──────────────────────────────────────────────────
        const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
        const quoted    = msg.message?.extendedTextMessage?.contextInfo?.participant;
        let targetJid   = mentioned[0] || quoted || null;

        if (!targetJid && args[0]) {
            const num = args[0].replace(/\D/g, '');
            if (num.length >= 7) targetJid = `${num}@s.whatsapp.net`;
        }

        if (!targetJid) {
            return await sock.sendMessage(extra.from, { text: stylishMessage('Reject', [{ label: 'Usage', value: '.reject all — reject all | .reject @user — reject one person' }], XD_FOOTER) });
        }

        await sock.groupRequestParticipantsUpdate(from, [targetJid], 'reject');
        await react('✅');
        const num = targetJid.split('@')[0];
        return await sock.sendMessage(from, { text: stylishMessage('Reject', [{ label: 'Rejected', value: `@${num} join request has been rejected.` }], XD_FOOTER), mentions: [targetJid] });
    }
};
