/**
 * My Groups — lists every group the bot is in.
 * .mygroups         → full list (one message)
 * .mygroups <n>     → full details of group #n
 * Owner only
 */

const { sendButtons } = require('gifted-btns');
const { getBotNameSync } = require('../../lib/botIdentity');
const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
    name: 'mygroups',
    aliases: ['groups', 'grouplist', 'listgroups'],
    category: 'owner',
    description: 'List all groups the bot is in. Reply with a number for group details.',
    usage: '.mygroups | .mygroups <number>',
    ownerOnly: true,

    async execute(sock, msg, args, extra) {
        const jid = extra.from;

        try {
            // ── Owner guard ───────────────────────────────────────────────
            const sender = msg.key.participant || msg.key.remoteJid;
            const ownerNumbers = Array.isArray(database.getOwners())
                ? database.getOwners()
                : [database.getOwners()];

            // Allow if sender is owner OR if the message is from the bot itself
            if (!ownerNumbers.includes(sender) && !msg.key.fromMe) {
                await sock.sendMessage(jid, { react: { text: '❌', key: msg.key } });
                return await sock.sendMessage(extra.from, { text: stylishMessage('Mygroups', [{ label: 'Error', value: '❌ This command is restricted to bot owners.' }], XD_FOOTER) }, { quoted: msg });
            }

            await sock.sendMessage(jid, { react: { text: '🔄', key: msg.key } });

            // Fetch and sort all groups
            const groupsObj = await sock.groupFetchAllParticipating();
            const groups = Object.values(groupsObj)
                .sort((a, b) => (a.subject || '').localeCompare(b.subject || ''));

            if (!groups.length) {
                await sock.sendMessage(jid, { react: { text: '❌', key: msg.key } });
                return await sock.sendMessage(extra.from, { text: stylishMessage('Mygroups', [{ label: 'Error', value: '❌ The bot is not in any groups.' }], XD_FOOTER) }, { quoted: msg });
            }

            const total = groups.length;

            // ── Detail view (when number argument is given) ──────────────────
            const numArg = args[0];
            if (numArg && /^\d+$/.test(numArg)) {
                const idx = parseInt(numArg) - 1;
                if (idx < 0 || idx >= total) {
                    return await sock.sendMessage(extra.from, { text: stylishMessage('Mygroups', [{ label: 'Error', value: `❌ Pick a number between 1 and ${total}.` }], XD_FOOTER) }, { quoted: msg });
                }

                const g = groups[idx];
                const members    = g.participants || [];
                const admins     = members.filter(p => p.admin).map(p => `@${p.id.split('@')[0].split(':')[0]}`);
                const memberCount = members.length;
                const groupJid   = g.id;
                const name       = g.subject || '(no name)';
                const desc       = g.desc ? g.desc.trim() : 'No description';
                const createdAt  = g.creation
                    ? new Date(g.creation * 1000).toLocaleString('en-GB', { timeZone: 'Asia/Karachi' })
                    : 'Unknown';
                const botMeta    = members.find(p => {
                    const phone = (sock.user?.id || '').split('@')[0].split(':')[0];
                    return p.id.split('@')[0].split(':')[0] === phone;
                });
                const botRole    = botMeta?.admin === 'superadmin' ? '👑 Super Admin' : botMeta?.admin ? '🔰 Admin' : '👤 Member';

                const detail =
`━━━━━━━━━━━━━━━━━━━
📋 *Group Details — #${numArg}*
━━━━━━━━━━━━━━━━━━━

🏷️  *Name:* ${name}
👥  *Members:* ${memberCount}
🤖  *Bot role:* ${botRole}
📅  *Created:* ${createdAt}
🧩  *GroupJid:* ${groupJid}
📝  *Description:*
${desc}

━━━━━━━━━━━━━━━━━━━`;

                await sendButtons(sock, jid, {
                    text: detail,
                    footer: `> Powered by ${getBotNameSync()}`,
                    buttons: [
                        {
                            name: 'cta_copy',
                            buttonParamsJson: JSON.stringify({
                                display_text: '📋 Copy JID',
                                copy_code: groupJid
                            })
                        }
                    ]
                }, { quoted: msg });

                await sock.sendMessage(jid, { react: { text: '✅', key: msg.key } });
                return;
            }

            // ── List view — all groups in one message (no pagination) ────────
            let text = `📋 *Group List — ${total} group${total !== 1 ? 's' : ''}*\n\n`;

            groups.forEach((g, idx) => {
                const num = idx + 1;
                const name = g.subject || '(no name)';
                const members = g.participants?.length ?? '?';
                text += `*${num}.* ${name}\n`;
                text += `   👥 ${members} member${members !== 1 ? 's' : ''}\n\n`;
            });

            text += `_Total: ${total} group${total !== 1 ? 's' : ''}_\n\n`;
            text += `💡 *Reply to this message with* \`.mygroups <number>\` *for group details + copy JID.*`;

            await sock.sendMessage(jid, { text: stylishMessage('Mygroups', [{ label: 'Result', value: text }], XD_FOOTER) },  { quoted: msg });
            await sock.sendMessage(jid, { react: { text: '✅', key: msg.key } });

        } catch (error) {
            console.error('[mygroups] error:', error);
            await sock.sendMessage(jid, { react: { text: '❌', key: msg.key } });
            await sock.sendMessage(extra.from, { text: stylishMessage('Mygroups', [{ label: 'Error', value: `❌ Failed to fetch groups: ${error.message}` }], XD_FOOTER) }, { quoted: msg });
        }
    }
};
