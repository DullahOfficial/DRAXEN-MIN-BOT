const { loadSettings, saveSettings } = require('../../database');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
    name: 'autostatusview',
    aliases: ['asv', 'viewstatus', 'statusview', 'autoviewstatus'],
    category: 'owner',
    description: 'Auto-view WhatsApp statuses',
    usage: '.autostatusview <on/off/get>',
    ownerOnly: true,

    async execute(sock, msg, args, extra) {
        try {
            const settings = loadSettings();
            const opt = (args[0] || '').toLowerCase();

            if (!opt) {
                return await sock.sendMessage(extra.from, { text: stylishMessage('Autostatusview', [{ label: 'Message', value: `👁️ *AUTO STATUS VIEW*\n━━━━━━━━━━━━\n` +
                    `STATUS: ${settings.enabled ? '🟢 ON' : '🔴 OFF'}\n━━━━━━━━━━━━\n` +
                    ` ✧ autostatusview on\n ✧ autostatusview off\n ✧ autostatusview get` }], XD_FOOTER) }, { quoted: msg });
            }

            if (opt === 'on') {
                settings.enabled = true;
                saveSettings(settings);
                return await sock.sendMessage(extra.from, { text: stylishMessage('Autostatusview', [{ label: 'Message', value: '👁️ *Auto Status View turned ON*' }], XD_FOOTER) }, { quoted: msg });
            }

            if (opt === 'off') {
                settings.enabled = false;
                saveSettings(settings);
                return await sock.sendMessage(extra.from, { text: stylishMessage('Autostatusview', [{ label: 'Message', value: '👁️ *Auto Status View turned OFF*' }], XD_FOOTER) }, { quoted: msg });
            }

            if (opt === 'get') {
                return await sock.sendMessage(extra.from, { text: stylishMessage('Autostatusview', [{ label: 'Message', value: `📌 View: *${settings.enabled ? 'ON' : 'OFF'}*` }], XD_FOOTER) }, { quoted: msg });
            }

            return await sock.sendMessage(extra.from, { text: stylishMessage('Autostatusview', [{ label: 'Notice', value: '⚠️ Use .autostatusview <on/off/get>' }], XD_FOOTER) }, { quoted: msg });
        } catch (error) {
            await sock.sendMessage(extra.from, { text: stylishMessage('Autostatusview', [{ label: 'Error', value: `❌ Error: ${error.message}` }], XD_FOOTER) }, { quoted: msg });
        }
    }
};
