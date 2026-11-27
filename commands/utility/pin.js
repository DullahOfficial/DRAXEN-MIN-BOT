/**
 * Pin / Unpin / Star Message Commands
 */

// ── Shared helpers ────────────────────────────────────────────────────────────

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

const react = (sock, msg, emoji) =>
    sock.sendMessage(msg.key.remoteJid, { react: { text: emoji, key: msg.key } });

const sendBox = (sock, msg, title, fields) =>
    sock.sendMessage(msg.key.remoteJid, { text: stylishMessage(title, fields, XD_FOOTER) }, { quoted: msg });

// ── Extract quoted message key ────────────────────────────────────────────────

function getQuotedKey(sock, msg, jid) {
    const ctx =
        msg.message?.extendedTextMessage?.contextInfo ||
        msg.message?.imageMessage?.contextInfo ||
        msg.message?.videoMessage?.contextInfo ||
        msg.message?.audioMessage?.contextInfo ||
        msg.message?.documentMessage?.contextInfo ||
        msg.message?.stickerMessage?.contextInfo ||
        null;

    if (!ctx?.stanzaId) return null;

    // Determine fromMe: compare quoted sender with bot's own JID
    const botNumber = sock.user?.id?.split(':')[0] || sock.user?.id?.split('@')[0];
    const quotedParticipant = ctx.participant || '';
    const fromMe = quotedParticipant
        ? quotedParticipant.split('@')[0] === botNumber
        : msg.key.fromMe; // fallback for private chats

    return {
        id: ctx.stanzaId,
        remoteJid: jid,
        fromMe,
        participant: ctx.participant || undefined,
    };
}

// ── Commands ──────────────────────────────────────────────────────────────────

module.exports = [

    {
        name: 'pin',
        aliases: ['pinchat'],
        category: 'utility',
        description: 'Pin the current chat',
        usage: '.pin',

        async execute(sock, msg, args, extra) {
            const jid = extra.from;

            await react(sock, msg, '📌');

            try {
                await sock.chatModify({ pin: true }, jid);

                await sendBox(sock, msg, '📌 Chat Pinned', [
                    { label: 'Status', value: 'This chat has been pinned successfully.' },
                    { label: 'Tip', value: 'Use .unpin to unpin this chat.' }
                ]);

                await react(sock, msg, '✅');
            } catch (err) {
                console.error('[pin]', err.message);
                await react(sock, msg, '❌');
                const hint = err.message?.includes('App state key not present')
                    ? 'Cannot pin chat — your session does not have app state keys. Chat pinning requires a full WhatsApp session (not just a SESSION_ID string). This is a Baileys limitation.'
                    : `Failed to pin chat: ${err.message}`;
                await sendBox(sock, msg, '📌 Chat Pinned', [
                    { label: 'Error', value: hint }
                ]);
            }
        },
    },

    {
        name: 'unpin',
        aliases: ['unpinchat'],
        category: 'utility',
        description: 'Unpin the current chat',
        usage: '.unpin',

        async execute(sock, msg, args, extra) {
            const jid = extra.from;

            await react(sock, msg, '📌');

            try {
                await sock.chatModify({ pin: false }, jid);

                await sendBox(sock, msg, '📌 Chat Unpinned', [
                    { label: 'Status', value: 'This chat has been unpinned successfully.' },
                    { label: 'Tip', value: 'Use .pin to pin this chat again.' }
                ]);

                await react(sock, msg, '✅');
            } catch (err) {
                console.error('[unpin]', err.message);
                await react(sock, msg, '❌');
                const hint = err.message?.includes('App state key not present')
                    ? 'Cannot unpin chat — your session does not have app state keys. Chat unpinning requires a full WhatsApp session (not just a SESSION_ID string). This is a Baileys limitation.'
                    : `Failed to unpin chat: ${err.message}`;
                await sendBox(sock, msg, '📌 Chat Unpinned', [
                    { label: 'Error', value: hint }
                ]);
            }
        },
    },

    {
        name: 'pinmsg',
        aliases: ['pinmessage'],
        category: 'utility',
        description: 'Pin a quoted message in a chat or group',
        usage: '.pinmsg [24h|7d|30d] (reply to a message)',

        async execute(sock, msg, args, extra) {
            const jid = extra.from;
            const duration = args[0];

            // ── Duration options ──────────────────────────────────────────────
            const durations = {
                '24h':  86400,       // 1 day
                '7d':   604800,      // 7 days
                '30d':  2592000,     // 30 days
            };

            const pinTime = durations[duration] || 604800; // default 7 days

            // ── Check quoted message ──────────────────────────────────────────
            const quotedKey = getQuotedKey(sock, msg, jid);

            if (!quotedKey) {
                return sendBox(sock, msg, '📌 Pin Message', [
                    { label: 'Error', value: 'Please reply to a message to pin it.' },
                    { label: 'Usage', value: '.pinmsg' },
                    { label: 'Durations', value: '.pinmsg 24h → Pin for 24 hours; .pinmsg 7d → Pin for 7 days (default); .pinmsg 30d → Pin for 30 days' }
                ]);
            }

            await react(sock, msg, '📌');

            try {
                // Correct Baileys API: pin = key, type and time are top-level
                await sock.sendMessage(jid, {
                    pin: quotedKey,
                    type: 1,
                    time: pinTime,
                });

                const label =
                    duration === '24h' ? '24 hours' :
                    duration === '30d' ? '30 days' :
                    '7 days';

                await sendBox(sock, msg, '📌 Message Pinned', [
                    { label: 'Duration', value: label },
                    { label: 'Tip', value: 'Use .unpinmsg (reply to the same message) to unpin.' }
                ]);

                await react(sock, msg, '✅');
            } catch (err) {
                console.error('[pinmsg]', err.message);
                await react(sock, msg, '❌');
                await sendBox(sock, msg, '📌 Pin Message', [
                    { label: 'Error', value: 'Failed to pin message. Make sure the bot is an admin in groups.' }
                ]);
            }
        },
    },

    {
        name: 'unpinmsg',
        aliases: ['unpinmessage'],
        category: 'utility',
        description: 'Unpin a quoted message in a chat or group',
        usage: '.unpinmsg (reply to the pinned message)',

        async execute(sock, msg, args, extra) {
            const jid = extra.from;

            // ── Check quoted message ──────────────────────────────────────────
            const quotedKey = getQuotedKey(sock, msg, jid);

            if (!quotedKey) {
                return sendBox(sock, msg, '📌 Unpin Message', [
                    { label: 'Error', value: 'Please reply to the pinned message to unpin it.' },
                    { label: 'Usage', value: '.unpinmsg (reply to the pinned message)' }
                ]);
            }

            await react(sock, msg, '📌');

            try {
                // Correct Baileys API: pin = key, type 2 = unpin
                await sock.sendMessage(jid, {
                    pin: quotedKey,
                    type: 2,
                    time: 0,
                });

                await sendBox(sock, msg, '📌 Message Unpinned', [
                    { label: 'Status', value: 'The message has been unpinned successfully.' },
                    { label: 'Tip', value: 'Use .pinmsg (reply to a message) to pin again.' }
                ]);

                await react(sock, msg, '✅');
            } catch (err) {
                console.error('[unpinmsg]', err.message);
                await react(sock, msg, '❌');
                await sendBox(sock, msg, '📌 Unpin Message', [
                    { label: 'Error', value: 'Failed to unpin message. Make sure the bot is an admin in groups.' }
                ]);
            }
        },
    },

    {
        name: 'starmsg',
        aliases: ['star', 'starmesg', 'starmessage'],
        category: 'utility',
        description: 'Star or unstar a quoted message',
        usage: '.starmsg (reply to a message) | .starmsg unstar (reply to unstar)',

        async execute(sock, msg, args, extra) {
            const jid = extra.from;
            const shouldUnstar = args[0]?.toLowerCase() === 'unstar';

            // ── Check quoted message ──────────────────────────────────────────
            const quotedKey = getQuotedKey(sock, msg, jid);

            if (!quotedKey) {
                return sendBox(sock, msg, '⭐ Star Message', [
                    { label: 'Error', value: 'Please reply to a message to star it.' },
                    { label: 'Usage', value: '.starmsg → Star the quoted message; .starmsg unstar → Unstar the quoted message' }
                ]);
            }

            await react(sock, msg, shouldUnstar ? '✖️' : '⭐');

            try {
                await sock.star(jid, [{ id: quotedKey.id, fromMe: quotedKey.fromMe }], !shouldUnstar);

                if (shouldUnstar) {
                    await sendBox(sock, msg, '✖️ Message Unstarred', [
                        { label: 'Status', value: 'The message has been removed from your starred messages.' },
                        { label: 'Tip', value: 'Use .starmsg (reply to a message) to star it again.' }
                    ]);
                } else {
                    await sendBox(sock, msg, '⭐ Message Starred', [
                        { label: 'Status', value: 'The message has been added to your starred messages.' },
                        { label: 'Tip', value: 'Use .starmsg unstar (reply to the message) to unstar.' }
                    ]);
                }

                await react(sock, msg, '✅');
            } catch (err) {
                console.error('[starmsg]', err.message);
                await react(sock, msg, '❌');
                await sendBox(sock, msg, '⭐ Star Message', [
                    { label: 'Error', value: `Failed to ${shouldUnstar ? 'unstar' : 'star'} message. Please try again.` }
                ]);
            }
        },
    },

];
