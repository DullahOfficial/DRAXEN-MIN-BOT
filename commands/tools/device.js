/**
 * Device Command - Detect what device a quoted message was sent from
 */

const { getDevice } = require('@whiskeysockets/baileys');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

const DEVICE_LABELS = {
    android: 'Android',
    ios:     'iOS (iPhone/iPad)',
    web:     'WhatsApp Web',
    desktop: 'WhatsApp Desktop',
    unknown: 'Unknown'
};

module.exports = {
    name: 'getdevice',
    aliases: ['device', 'checkdevice'],
    category: 'tools',
    description: 'Detect what device a quoted message was sent from',
    usage: '.device (reply to any message)',

    async execute(sock, msg, args, extra) {
        const { from, reply } = extra;

        // Extract context from any message type that can quote
        const ctx =
            msg.message?.extendedTextMessage?.contextInfo ||
            msg.message?.imageMessage?.contextInfo ||
            msg.message?.videoMessage?.contextInfo ||
            msg.message?.audioMessage?.contextInfo ||
            msg.message?.stickerMessage?.contextInfo ||
            msg.message?.buttonsResponseMessage?.contextInfo ||
            msg.message?.listResponseMessage?.contextInfo;

        if (!ctx?.stanzaId) {
            return sock.sendMessage(from, { text: stylishMessage('Device Checker', [
            { label: 'Usage', value: 'Reply to any message to detect what device it was sent from.' }
        ], XD_FOOTER) }, { quoted: msg });
        }

        const messageId = ctx.stanzaId;
        const device    = getDevice(messageId);
        const label     = DEVICE_LABELS[device] || `${device}`;

        return sock.sendMessage(from, { text: stylishMessage('Device Detected', [
            { label: 'Device', value: label }
        ], XD_FOOTER) }, { quoted: msg });
    }
};
