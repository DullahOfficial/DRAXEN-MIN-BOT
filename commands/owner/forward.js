const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

// ─── resolve quoted message ───────────────────────────────────────────────
function resolveQuotedMsg(msg) {
    const ctx = msg.message?.extendedTextMessage?.contextInfo;
    if (!ctx?.quotedMessage) return null;
    return {
        key: {
            remoteJid: msg.key.remoteJid,
            id: ctx.stanzaId,
            participant: ctx.participant,
        },
        message: ctx.quotedMessage,
    };
}

function getMediaType(msgObj) {
    const m = msgObj?.message || {};
    if (m.imageMessage)   return { type: 'image',   key: 'image' };
    if (m.videoMessage)   return { type: 'video',   key: 'video' };
    if (m.audioMessage)   return { type: 'audio',   key: 'audio' };
    if (m.documentMessage) return { type: 'document', key: 'document' };
    if (m.stickerMessage) return { type: 'sticker', key: 'sticker' };
    return null;
}

function toJid(input) {
    if (!input) return null;
    let s = String(input).trim().replace(/[^0-9]/g, '');
    if (!s) return null;
    return `${s}@s.whatsapp.net`;
}

module.exports = {
    name: 'forward',
    aliases: ['fwd', 'sendto'],
    category: 'owner',
    description: 'Forward a message or quoted media to another number',
    usage: '.forward <number> [custom text] — reply to a message to forward it',
    ownerOnly:true,

    async execute(sock, msg, args, extra) {
        try {
            const from = extra.from || msg.key.remoteJid;

            if (!args || args.length < 1) {
                return await sock.sendMessage(from, { text: stylishMessage('Forward', [{ label: 'Error', value: `❌ *Usage:* .forward <number> [custom text]\n\n` +
                    `*Reply* to any message to forward it to the given number.\n\n` +
                    `Examples:\n` +
                    `• .forward 923300005253\n` +
                    `• .forward 255756715126 Hello check this out` }], XD_FOOTER) }, { quoted: msg });
            }

            const targetJid = toJid(args[0]);
            if (!targetJid) {
                return await sock.sendMessage(from, { text: stylishMessage('Forward', [{ label: 'Error', value: '❌ Invalid phone number. Please provide a valid number.' }], XD_FOOTER) }, { quoted: msg });
            }

            // Custom text from remaining args
            const customText = args.slice(1).join(' ').trim() || undefined;

            // Check if there's a quoted message
            const quoted = resolveQuotedMsg(msg);
            const mediaInfo = quoted ? getMediaType(quoted) : null;

            if (quoted && mediaInfo) {
                // ── Forward quoted media ───────────────────────────────────
                await sock.sendMessage(from, { text: stylishMessage('Forward', [{ label: 'Status', value: `🔄` }], XD_FOOTER) }, { quoted: msg });

                let buffer;
                try {
                    buffer = await downloadMediaMessage(
                        quoted,
                        'buffer',
                        {},
                        { logger: undefined, reuploadRequest: sock.updateMediaMessage }
                    );
                } catch (e) {
                    return await sock.sendMessage(from, { text: stylishMessage('Forward', [{ label: 'Error', value: `❌ Failed to download media: ${e.message}` }], XD_FOOTER) }, { quoted: msg });
                }

                if (!buffer || buffer.length === 0) {
                    return await sock.sendMessage(from, { text: stylishMessage('Forward', [{ label: 'Error', value: '❌ Media download returned empty buffer.' }], XD_FOOTER) }, { quoted: msg });
                }

                const sendObj = {};
                sendObj[mediaInfo.key] = buffer;
                if (customText) {
                    sendObj.caption = customText;
                } else {
                    // Try to preserve original caption
                    const origCaption = quoted.message?.[mediaInfo.type + 'Message']?.caption;
                    if (origCaption) sendObj.caption = origCaption;
                }

                await sock.sendMessage(targetJid, sendObj);
                return await sock.sendMessage(from, { text: stylishMessage('Forward', [{ label: 'Status', value: `✅ Media forwarded to ${args[0]}.` }], XD_FOOTER) }, { quoted: msg });

            } else if (quoted) {
                // ── Forward quoted text ────────────────────────────────────
                const quotedText =
                    quoted.message?.extendedTextMessage?.text ||
                    quoted.message?.conversation ||
                    quoted.message?.[Object.keys(quoted.message)[0]]?.text ||
                    '';

                const textToSend = customText || quotedText || '';
                if (!textToSend) {
                    return await sock.sendMessage(from, { text: stylishMessage('Forward', [{ label: 'Error', value: '❌ Could not extract text from the quoted message.' }], XD_FOOTER) }, { quoted: msg });
                }

                await sock.sendMessage(targetJid, { text: stylishMessage('Forward', [{ label: 'Message', value: textToSend }], XD_FOOTER)});
                return await sock.sendMessage(from, { text: stylishMessage('Forward', [{ label: 'Status', value: `✅ Message forwarded to ${args[0]}.` }], XD_FOOTER) }, { quoted: msg });

            } else {
                // ── No quoted message — forward plain text if provided ────
                if (customText) {
                    await sock.sendMessage(targetJid, { text: stylishMessage('Forward', [{ label: 'Message', value: customText }], XD_FOOTER)});
                    return await sock.sendMessage(from, { text: stylishMessage('Forward', [{ label: 'Status', value: `✅ Message sent to ${args[0]}.` }], XD_FOOTER) }, { quoted: msg });
                }

                return await sock.sendMessage(from, { text: stylishMessage('Forward', [{ label: 'Error', value: `❌ Please *reply* to a message to forward it, or provide text after the number.\n\n` +
                    `Usage: .forward <number> [text]` }], XD_FOOTER) }, { quoted: msg });
            }
        } catch (error) {
            try {
                await sock.sendMessage(from, { text: stylishMessage('Forward', [{ label: 'Error', value: `❌ Forward failed: ${error.message || 'Unknown error'}` }], XD_FOOTER) }, { quoted: msg });
            } catch (_) {}
        }
    },
};
