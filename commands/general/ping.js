/* by supreme */
const { stylishMessage } = require('../../lib/stylish');
const database = require('../../database');

const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
    name: 'ping',
    aliases: ['pong', 'p'],
    category: 'general',
    description: 'Check bot response speed with high precision (edits message)',
    usage: '.ping',

    async execute(sock, msg, args, extra) {
        try {
            const chatId = extra.from;

            const start = performance.now();
            const sentMsg = await sock.sendMessage(chatId, {
                text: stylishMessage('Ping', [{ label: 'Status', value: 'pong!...' }], XD_FOOTER)
            }, { quoted: msg });

            const ping = (performance.now() - start).toFixed(3);
            const response = stylishMessage('Ping', [{ label: 'Speed', value: `${ping} ms` }], XD_FOOTER);

            await sock.sendMessage(chatId, {
                text: response,
                edit: sentMsg.key
            }, { quoted: msg });

        } catch (error) {
            console.error('[ping]', error.message);
            await sock.sendMessage(extra.from, { text: stylishMessage('Ping', [{ label: 'Error', value: '❌ Failed to measure speed.' }], XD_FOOTER) }, { quoted: msg });
        }
    }
};
