/**
 * AntiDemote Command - Prevent unauthorized admin demotions
 *
 * Actions (applied to BOTH demoter and demoted member):
 *   revert  — re-promote the demoted admin (default)
 *   kick    — kick both the demoter and the demoted member
 *   demote  — demote the demoter (victim stays demoted)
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
 * Called from handler.js handleGroupUpdate when action === 'demote'
 */
async function handleDemote(sock, groupId, actor, demotedJid) {
    try {
        const settings = database.getGroupSettings(groupId);
        if (!settings.antidemote) return;

        // Skip bot's own corrective actions
        if (botCorrecting.has(demotedJid)) return;

        // Resolve bot JID — bot must never be included in any update
        const botJid = sock.user?.id || '';

        const action    = settings.antidemoteAction || 'revert';
        const actorNum  = actor       ? actor.split('@')[0]       : 'Unknown';
        const targetNum = demotedJid  ? demotedJid.split('@')[0]  : 'Unknown';
        const timestamp = new Date().toLocaleString('en-GB', {
            timeZone: database.getTimeZone(),
            hour12: false, day: '2-digit', month: '2-digit',
            year: 'numeric', hour: '2-digit', minute: '2-digit'
        });

        markCorrecting(demotedJid);
        if (actor) markCorrecting(actor);

        let actionLine = '';

        if (action === 'revert') {
            // Re-promote the demoted admin (bot is never in this list but guard anyway)
            const targets = excludeBot([demotedJid], botJid);
            if (targets.length) await sock.groupParticipantsUpdate(groupId, targets, 'promote');
            actionLine = `🔄 *Action:* Demotion reversed — admin restored`;

        } else if (action === 'kick') {
            // Kick both the demoter AND the demoted member — never the bot
            const toKick = excludeBot([demotedJid, actor], botJid);
            if (toKick.length) await sock.groupParticipantsUpdate(groupId, toKick, 'remove');
            actionLine = `🚫 *Action:* Both parties kicked from the group`;

        } else if (action === 'demote') {
            // Demote the demoter (actor) — never demote the bot
            const toAct = excludeBot([actor], botJid);
            if (toAct.length) await sock.groupParticipantsUpdate(groupId, toAct, 'demote');
            actionLine = `⬇️ *Action:* Demoter demoted to regular member`;
        }

        await sock.sendMessage(groupId, { text: stylishMessage('AntiDemote Alert', [{ label: 'Demoter', value: `@${actorNum}` }, { label: 'Demoted', value: `@${targetNum}` }, { label: 'Time', value: timestamp }, { label: 'Action', value: actionLine }], XD_FOOTER), mentions: [actor, demotedJid] });

    } catch (err) {
        console.error('[AntiDemote] Error:', err.message);
    }
}

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'antidemote',
    aliases: ['antidm'],
    category: 'admin',
    description: 'Block unauthorized admin demotions with configurable action',
    usage: '.antidemote on | revert | kick | demote | off',
    groupOnly: true,
    adminOnly: true,
    botAdminNeeded: true,

    handleDemote,
    botCorrecting,

    async execute(sock, msg, args, extra) {
        const { from, reply, react } = extra;
        const sub      = args[0]?.toLowerCase();
        const settings = database.getGroupSettings(from);
        const enabled  = !!settings.antidemote;
        const action   = settings.antidemoteAction || 'revert';

        const actionLabel = {
            revert: '🔄 Revert — restore the demoted admin',
            kick:   '🚫 Kick — remove both parties from group',
            demote: '⬇️ Demote — demote the demoter'
        };

        if (!sub) {
            return await sock.sendMessage(from, { text: stylishMessage('AntiDemote', [{ label: 'Status', value: enabled ? 'ON' : 'OFF' }, { label: 'Action', value: enabled ? (actionLabel[action] || action) : '—' }, { label: 'Options', value: '.antidemote revert / kick / demote / on / off' }], XD_FOOTER) }, { quoted: msg });
        }

        if (sub === 'on') {
            database.updateGroupSettings(from, { antidemote: true });
            await react('✅');
            return await sock.sendMessage(from, { text: stylishMessage('AntiDemote', [{ label: 'Status', value: `Enabled — action: ${actionLabel[action] || action}` }], XD_FOOTER) }, { quoted: msg });
        }
        if (sub === 'off') {
            database.updateGroupSettings(from, { antidemote: false });
            await react('✅');
            return await sock.sendMessage(from, { text: stylishMessage('AntiDemote', [{ label: 'Status', value: 'Disabled.' }], XD_FOOTER) }, { quoted: msg });
        }
        if (['revert', 'kick', 'demote'].includes(sub)) {
            database.updateGroupSettings(from, { antidemote: true, antidemoteAction: sub });
            await react('✅');
            return await sock.sendMessage(from, { text: stylishMessage('AntiDemote', [{ label: 'Status', value: 'Enabled' }, { label: 'Action', value: actionLabel[sub] }], XD_FOOTER) }, { quoted: msg });
        }

        return await sock.sendMessage(from, { text: stylishMessage('AntiDemote', [{ label: 'Usage', value: '.antidemote on | revert | kick | demote | off' }], XD_FOOTER) }, { quoted: msg });
    }
};
