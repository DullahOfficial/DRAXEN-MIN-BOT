/**
 * AntiPromote Command - Prevent unauthorized admin promotions
 *
 * Actions (applied to BOTH promoter and promoted member):
 *   revert  — demote the promoted member back (default)
 *   kick    — kick both the promoter and the promoted member
 *   demote  — demote the promoter (and revert the promoted member)
 */

const database = require(require('path').join(global.__CORE__, 'database'));

// Guard — prevents echo loop when the bot itself makes changes
const botCorrecting = new Set();
function markCorrecting(jid) {
    botCorrecting.add(jid);
    setTimeout(() => botCorrecting.delete(jid), 6000);
}

/** Strip bot's own JID from any list before acting — bot never acts on itself */
function excludeBot(jids, botJid) {
    const botNum = botJid.includes(':') ? botJid.split(':')[0] : botJid.split('@')[0];
    return jids.filter(j => {
        if (!j) return false;
        const num = j.split(':')[0].split('@')[0];
        return num !== botNum && j !== botJid;
    });
}

/**
 * Called from handler.js handleGroupUpdate when action === 'promote'
 */
async function handlePromote(sock, groupId, actor, promotedJid) {
    try {
        const settings = database.getGroupSettings(groupId);
        if (!settings.antipromote) return;

        // Skip bot's own corrective actions
        if (botCorrecting.has(promotedJid)) return;

        // Resolve bot JID — bot must never be included in any update
        const botJid = sock.user?.id || '';

        const action    = settings.antipromoteAction || 'revert';
        const actorNum  = actor       ? actor.split('@')[0]       : 'Unknown';
        const targetNum = promotedJid ? promotedJid.split('@')[0] : 'Unknown';
        const timestamp = new Date().toLocaleString('en-GB', {
            timeZone: database.getTimeZone(),
            hour12: false, day: '2-digit', month: '2-digit',
            year: 'numeric', hour: '2-digit', minute: '2-digit'
        });

        markCorrecting(promotedJid);
        if (actor) markCorrecting(actor);

        let actionLine = '';

        if (action === 'revert') {
            // Demote the promoted member back — never the bot
            const targets = excludeBot([promotedJid], botJid);
            if (targets.length) await sock.groupParticipantsUpdate(groupId, targets, 'demote');
            actionLine = `🔄 *Action:* Promotion reversed — member demoted back`;

        } else if (action === 'kick') {
            // Kick both the promoter AND the promoted member — never the bot
            const toKick = excludeBot([promotedJid, actor], botJid);
            if (toKick.length) await sock.groupParticipantsUpdate(groupId, toKick, 'remove');
            actionLine = `🚫 *Action:* Both parties kicked from the group`;

        } else if (action === 'demote') {
            // Revert the promoted member AND demote the promoter — never the bot
            const toAct = excludeBot([promotedJid, actor], botJid);
            if (toAct.length) await sock.groupParticipantsUpdate(groupId, toAct, 'demote');
            actionLine = `⬇️ *Action:* Promoted member reverted + promoter demoted`;
        }

        await sock.sendMessage(groupId, { text: stylishMessage('AntiPromote Alert', [{ label: 'Promoter', value: `@${actorNum}` }, { label: 'Promoted', value: `@${targetNum}` }, { label: 'Time', value: timestamp }, { label: 'Action', value: actionLine }], XD_FOOTER), mentions: [actor, promotedJid] });

    } catch (err) {
        console.error('[AntiPromote] Error:', err.message);
    }
}

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'antipromote',
    aliases: ['antipm'],
    category: 'admin',
    description: 'Block unauthorized admin promotions with configurable action',
    usage: '.antipromote on | revert | kick | demote | off',
    groupOnly: true,
    adminOnly: true,
    botAdminNeeded: true,

    handlePromote,
    botCorrecting,

    async execute(sock, msg, args, extra) {
        const { from, reply, react } = extra;
        const sub      = args[0]?.toLowerCase();
        const settings = database.getGroupSettings(from);
        const enabled  = !!settings.antipromote;
        const action   = settings.antipromoteAction || 'revert';

        const actionLabel = {
            revert: '🔄 Revert — demote the promoted member back',
            kick:   '🚫 Kick — remove both parties from group',
            demote: '⬇️ Demote — demote both promoter and promoted'
        };

        if (!sub) {
            return await sock.sendMessage(from, { text: stylishMessage('AntiPromote', [{ label: 'Status', value: enabled ? 'ON' : 'OFF' }, { label: 'Action', value: enabled ? (actionLabel[action] || action) : '—' }, { label: 'Options', value: '.antipromote revert / kick / demote / on / off' }], XD_FOOTER) }, { quoted: msg });
        }

        if (sub === 'on') {
            database.updateGroupSettings(from, { antipromote: true });
            await react('✅');
            return await sock.sendMessage(from, { text: stylishMessage('AntiPromote', [{ label: 'Status', value: `Enabled — action: ${actionLabel[action] || action}` }], XD_FOOTER) }, { quoted: msg });
        }
        if (sub === 'off') {
            database.updateGroupSettings(from, { antipromote: false });
            await react('✅');
            return await sock.sendMessage(from, { text: stylishMessage('AntiPromote', [{ label: 'Status', value: 'Disabled.' }], XD_FOOTER) }, { quoted: msg });
        }
        if (['revert', 'kick', 'demote'].includes(sub)) {
            database.updateGroupSettings(from, { antipromote: true, antipromoteAction: sub });
            await react('✅');
            return await sock.sendMessage(from, { text: stylishMessage('AntiPromote', [{ label: 'Status', value: 'Enabled' }, { label: 'Action', value: actionLabel[sub] }], XD_FOOTER) }, { quoted: msg });
        }

        return await sock.sendMessage(from, { text: stylishMessage('AntiPromote', [{ label: 'Usage', value: '.antipromote on | revert | kick | demote | off' }], XD_FOOTER) }, { quoted: msg });
    }
};
