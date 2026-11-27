const { loadSettings, saveSettings } = require('../../database');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
    name: 'autostatusreact',
    aliases: ['statusreact', 'asr'],
    category: 'owner',
    description: 'Auto-react to WhatsApp statuses',
    usage: '.autostatusreact <on/off/get>',
    ownerOnly: true,

    async execute(sock, msg, args, extra) {
        try {
            const settings = loadSettings();
            const opt = (args[0] || '').toLowerCase();

            if (opt === 'on') {
                settings.react = true;
                saveSettings(settings);
                const emojiInfo = settings.randomEmoji && settings.emojiPool.length
                    ? `🎲 Random pool: ${settings.emojiPool.join('  ')}`
                    : `Emoji: ${settings.emoji}`;
                return await sock.sendMessage(extra.from, { text: stylishMessage('Autostatusreact', [{ label: 'Message', value: `💙 *Status React turned ON*\n${emojiInfo}` }], XD_FOOTER) }, { quoted: msg });
            }

            if (opt === 'off') {
                settings.react = false;
                saveSettings(settings);
                return await sock.sendMessage(extra.from, { text: stylishMessage('Autostatusreact', [{ label: 'Error', value: '❌ *Status React turned OFF*' }], XD_FOOTER) }, { quoted: msg });
            }

            if (opt === 'get') {
                return await sock.sendMessage(extra.from, { text: stylishMessage('Autostatusreact', [{ label: 'Message', value: `${settings.react ? '💙' : '❌'} React: *${settings.react ? 'ON' : 'OFF'}*` }], XD_FOOTER) }, { quoted: msg });
            }

            return await sock.sendMessage(extra.from, { text: stylishMessage('Autostatusreact', [{ label: 'Notice', value: '⚠️ Use .autostatusreact <on/off/get>' }], XD_FOOTER) }, { quoted: msg });
        } catch (error) {
            await sock.sendMessage(extra.from, { text: stylishMessage('Autostatusreact', [{ label: 'Error', value: `❌ Error: ${error.message}` }], XD_FOOTER) }, { quoted: msg });
        }
    }
};
