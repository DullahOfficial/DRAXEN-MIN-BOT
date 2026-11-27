const fs = require('fs');
const path = require('path');
const os = require('os');
const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const { toAudio } = require('../../utils/converter');
const { webp2mp4 } = require('../../utils/webp2mp4');

const TEMP_DIR = path.join(os.tmpdir(), 'teddy-xmd-ultra-conv');
if (!fs.existsSync(TEMP_DIR)) fs.mkdirSync(TEMP_DIR, { recursive: true });

async function downloadQuoted(sock, msg) {
    const ctx = msg.message?.extendedTextMessage?.contextInfo;
    if (!ctx?.quotedMessage) return null;
    const fullQuoted = {
        key: {
            remoteJid: ctx.remoteJid || msg.key.remoteJid,
            fromMe: false,
            id: ctx.stanzaId,
            participant: ctx.participant
        },
        message: ctx.quotedMessage
    };
    return {
        buffer: await downloadMediaMessage(fullQuoted, 'buffer', {}, { logger: undefined }),
        quotedMsg: ctx.quotedMessage
    };
}

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = [
    {
        name: 'tomp3',
        aliases: ['toaudio', 'extractaudio', 'mp3'],
        category: 'convert',
        description: 'Extract audio from a video and send as MP3',
        usage: '.tomp3 (reply to video)',

        async execute(sock, msg, args, { reply, react }) {
            const chatId = msg.key.remoteJid;
            const ctx = msg.message?.extendedTextMessage?.contextInfo;
            if (!ctx?.quotedMessage?.videoMessage) {
                return await sock.sendMessage(chatId, { text: stylishMessage('Extract Audio', [{ label: 'Usage', value: 'Reply to a video to extract its audio.' }], XD_FOOTER) }, { quoted: msg });
            }
            await react('🎵');
            try {
                const { buffer } = await downloadQuoted(sock, msg);
                if (!buffer || !buffer.length) throw new Error('Download failed');
                const converted = await toAudio(buffer, 'mp4');
                await sock.sendMessage(chatId, {
                    audio: converted,
                    mimetype: 'audio/mpeg',
                    fileName: 'audio.mp3'
                }, { quoted: msg });
            } catch (e) {
                await sock.sendMessage(chatId, { text: stylishMessage('Extract Audio', [{ label: 'Error', value: `Conversion failed: ${e.message}` }], XD_FOOTER) }, { quoted: msg });
            }
        }
    },

    {
        name: 'tovideo',
        aliases: ['stickervideo', 'webptomp4', 'stickertomp4'],
        category: 'convert',
        description: 'Convert an animated WebP sticker to an MP4 video',
        usage: '.tovideo (reply to animated sticker)',

        async execute(sock, msg, args, { reply, react }) {
            const chatId = msg.key.remoteJid;
            const ctx = msg.message?.extendedTextMessage?.contextInfo;
            if (!ctx?.quotedMessage?.stickerMessage) {
                return await sock.sendMessage(chatId, { text: stylishMessage('To Video', [{ label: 'Usage', value: 'Reply to an animated sticker to convert it to video.' }], XD_FOOTER) }, { quoted: msg });
            }
            await react('🎬');
            try {
                const { buffer } = await downloadQuoted(sock, msg);
                if (!buffer || !buffer.length) throw new Error('Download failed');
                const mp4Buffer = await webp2mp4(buffer);
                if (!mp4Buffer || !mp4Buffer.length) throw new Error('Conversion returned empty output');
                await sock.sendMessage(chatId, {
                    video: mp4Buffer,
                    mimetype: 'video/mp4',
                    fileName: 'sticker.mp4'
                }, { quoted: msg });
            } catch (e) {
                await sock.sendMessage(chatId, { text: stylishMessage('To Video', [{ label: 'Error', value: `Conversion failed: ${e.message}` }], XD_FOOTER) }, { quoted: msg });
            }
        }
    }
];
