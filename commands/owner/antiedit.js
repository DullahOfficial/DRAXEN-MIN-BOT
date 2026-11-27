/**
 * AntiEdit — catches message edits and reveals the original content.
 */

const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

// The mode is bot-wide and has one source of truth: SQLite bot_settings.
const getMode = () => database.getAntieditMode();
const setMode = (mode) => database.setAntieditMode(mode);
const getTimezone = () => 'Asia/Karachi';

const messageStore = new Map();

function storeMessage(msg) {
    try {
        if (!msg?.key?.id || !msg.message) return;
        const chatId = msg.key.remoteJid;
        const sender = msg.key.participant || msg.key.remoteJid;
        const inner  = msg.message;

        const text =
            inner.conversation ||
            inner.extendedTextMessage?.text ||
            inner.ephemeralMessage?.message?.conversation ||
            inner.ephemeralMessage?.message?.extendedTextMessage?.text ||
            null;

        if (!text) return;

        if (!messageStore.has(chatId)) messageStore.set(chatId, new Map());
        const chatMap = messageStore.get(chatId);
        chatMap.set(msg.key.id, {
            sender,
            timestamp: msg.messageTimestamp,
            text,
            pushName: msg.pushName || null,
        });
        if (chatMap.size > 300) chatMap.delete(chatMap.keys().next().value);
    } catch (_) {}
}

function botSelfJid(sock) {
    const id = sock.user?.id;
    if (!id) return null;
    return id.includes(':') ? id.split(':')[0] + '@s.whatsapp.net' : id;
}

async function handleAntiEdit(sock, updates) {
    const mode = getMode();
    if (mode === 'off') return;

    const selfJid = botSelfJid(sock);

    for (const { key, update } of updates) {
        try {
            const proto = update?.message?.protocolMessage;
            const newMsg =
                proto?.editedMessage ||
                update?.message?.editedMessage?.message ||
                null;

            if (!newMsg) continue;

            const chatId        = key.remoteJid;
            const originalMsgId = proto?.key?.id || key.id;
            const targetJid     = mode === 'pm' && selfJid ? selfJid : chatId;
            let original        = messageStore.get(chatId)?.get(originalMsgId);
            if (!original) {
                // Durable fallback: the antidelete store (SQLite, mirrored
                // to MongoDB) keeps messages across restarts, so edits of
                // older messages can still be revealed with their original.
                try {
                    const antidelete = require('./antidelete');
                    const entry = antidelete.getStoredEntry?.(chatId, originalMsgId);
                    if (entry?.text) {
                        original = { sender: entry.sender, timestamp: entry.timestamp, text: entry.text, pushName: null };
                    }
                } catch (_) {}
            }
            const originalText  = original?.text || null;

            const rawSender = original?.sender || key.participant || key.remoteJid || '';
            const sender    = rawSender.includes(':')
                ? rawSender.split(':')[0] + '@s.whatsapp.net'
                : rawSender;
            const senderNum = sender.split('@')[0];

            const editedText =
                newMsg.conversation ||
                newMsg.extendedTextMessage?.text ||
                null;

            if (!editedText) continue;
            if (originalText && originalText === editedText) continue;

            const timestamp = original?.timestamp
                ? new Date(original.timestamp * 1000).toLocaleString('en-GB', {
                    hour12: false,
                    timeZone: getTimezone(),
                    day: '2-digit', month: '2-digit', year: 'numeric',
                    hour: '2-digit', minute: '2-digit',
                  })
                : new Date().toLocaleString('en-GB', { timeZone: 'Asia/Karachi' });

            const isGroup   = chatId.endsWith('@g.us');
            const chatLabel = targetJid !== chatId
                ? `\n💬 *${isGroup ? 'Group' : 'DM'}:* ${chatId.split('@')[0]}`
                : '';

            const chatType  = isGroup ? '👥 Group' : '💬 Private Chat';
            const readmore  = String.fromCharCode(8206).repeat(4001);

            const replyText =
                `✏️ *EDITED MESSAGE* ✏️\n` +
                `━━━━━━━━━━━━━━━━━━━━\n` +
                `👤 *Sender:* @${senderNum}\n` +
                `📌 *Chat:* ${chatType}\n` +
                `🕐 *Time:* ${timestamp}` +
                chatLabel + '\n' +
                `━━━━━━━━━━━━━━━━━━━━\n${readmore}\n` +
                `📝 *Original:*\n${originalText || '_Empty_'}\n\n` +
                `📝 *Edited to:*\n${editedText}\n` +
                `━━━━━━━━━━━━━━━━━━━━`;

            await sock.sendMessage(targetJid, {
                text: stylishMessage('Antiedit', [{ label: 'Message', value: replyText }], XD_FOOTER),
                mentions: sender ? [sender] : [],
            });

            const mapEntry = messageStore.get(chatId)?.get(originalMsgId);
            if (mapEntry) mapEntry.text = editedText;
        } catch (e) {
            console.error('[ANTIEDIT] error:', e.message);
        }
    }
}

module.exports = {
    name: 'antiedit',
    aliases: ['antieditmsg', 'editdetect'],
    category: 'owner',
    description: 'Detect and reveal edited messages',
    usage: '.antiedit on | pm | chat | off | status',
    adminOnly: true,

    storeMessage,
    handleAntiEdit,

    async execute(sock, msg, args, extra) {
        const { reply } = extra;
        const sub  = (args[0] || '').toLowerCase();
        const mode = getMode();

        const statusLabel =
            mode === 'chat' ? '✅ ON — Chat' :
            mode === 'pm'   ? '✅ ON — PM'   : '❌ OFF';

        if (!sub || sub === 'status') {
            return await sock.sendMessage(extra.from, { text: stylishMessage('Antiedit', [{ label: 'Status', value: `✏️ Anti-Edit: *${statusLabel}*\n\n.antiedit on | pm | chat | off` }], XD_FOOTER) }, { quoted: msg });
        }

        if (sub === 'on' || sub === 'chat') {
            setMode('chat');
            return await sock.sendMessage(extra.from, { text: stylishMessage('Antiedit', [{ label: 'Status', value: '✏️ Anti-Edit set to *ON* — edits revealed in chat.' }], XD_FOOTER) }, { quoted: msg });
        }

        if (sub === 'pm') {
            setMode('pm');
            return await sock.sendMessage(extra.from, { text: stylishMessage('Antiedit', [{ label: 'Status', value: '✏️ Anti-Edit set to *Private* — edits sent to bot self-chat.' }], XD_FOOTER) }, { quoted: msg });
        }

        if (sub === 'off') {
            setMode('off');
            return await sock.sendMessage(extra.from, { text: stylishMessage('Antiedit', [{ label: 'Status', value: '✏️ Anti-Edit set to *OFF*.' }], XD_FOOTER) }, { quoted: msg });
        }

        return await sock.sendMessage(extra.from, { text: stylishMessage('Antiedit', [{ label: 'Notice', value: '⚠️ Usage: .antiedit on | pm | chat | off | status' }], XD_FOOTER) }, { quoted: msg });
    }
};
