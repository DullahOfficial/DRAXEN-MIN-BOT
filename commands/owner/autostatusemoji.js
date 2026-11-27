const { loadSettings, saveSettings } = require('../../database');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

/**
 * Extract all pictographic emojis from a string, ignoring whatever
 * separators (comma, space, full-width comma, etc.) the user typed.
 */
function extractEmojis(str) {
    const matches = [...str.matchAll(/\p{Extended_Pictographic}(\u200D\p{Extended_Pictographic})*/gu)];
    return matches.map(m => m[0]).filter(Boolean);
}

module.exports = {
    name: 'autostatusemoji',
    aliases: ['statusemoji', 'ase'],
    category: 'owner',
    description: 'Set the emoji(s) used for status reactions',
    usage: '.autostatusemoji 💙 ✅ 💕 💞 🥰  |  <single emoji>  |  random on/off',
    ownerOnly: true,

    async execute(sock, msg, args, extra) {
        try {
            const settings = loadSettings();
            const raw = args.join(' ').trim();
            const opt = (args[0] || '').toLowerCase();

            // ── random on/off ──
            if (opt === 'random') {
                const val = (args[1] || '').toLowerCase();
                if (val === 'on') {
                    if (!settings.emojiPool.length)
                        return await sock.sendMessage(extra.from, { text: stylishMessage('Autostatusemoji', [{ label: 'Notice', value: '⚠️ Set a pool first: .autostatusemoji 💙 ✅ 💕 💞 🥰' }], XD_FOOTER) }, { quoted: msg });
                    settings.randomEmoji = true;
                    saveSettings(settings);
                    return await sock.sendMessage(extra.from, { text: stylishMessage('Autostatusemoji', [{ label: 'Message', value: `🎲 *Random emoji reaction ON*\nPool: ${settings.emojiPool.join('  ')}` }], XD_FOOTER) }, { quoted: msg });
                }
                if (val === 'off') {
                    settings.randomEmoji = false;
                    saveSettings(settings);
                    return await sock.sendMessage(extra.from, { text: stylishMessage('Autostatusemoji', [{ label: 'Message', value: '🎲 *Random emoji reaction OFF*' }], XD_FOOTER) }, { quoted: msg });
                }
                return await sock.sendMessage(extra.from, { text: stylishMessage('Autostatusemoji', [{ label: 'Notice', value: '⚠️ Use: .autostatusemoji random on/off' }], XD_FOOTER) }, { quoted: msg });
            }

            // ── no args: show current settings ──
            if (!raw) {
                return await sock.sendMessage(extra.from, { text: stylishMessage('Autostatusemoji', [{ label: 'Message', value: `🎭 *AUTOSTATUSEMOJI SETTINGS*\n━━━━━━━━━━━━\n` +
                    `Fixed emoji: *${settings.emoji}*\n` +
                    `Random mode: *${settings.randomEmoji ? '🟢 ON' : '🔴 OFF'}*\n` +
                    `Pool: ${settings.emojiPool.length ? settings.emojiPool.join('  ') : '(none)'}\n` +
                    `━━━━━━━━━━━━\n` +
                    ` ✧ .autostatusemoji 💙 ✅ 💕 💞 🥰  → random pool\n` +
                    ` ✧ .autostatusemoji 💙              → single fixed emoji\n` +
                    ` ✧ .autostatusemoji random on/off` }], XD_FOOTER) }, { quoted: msg });
            }

            // ── Extract all emojis from input (any separator works) ──────────
            // This reliably handles: "💙,✅,💕" / "💙 ✅ 💕" / "💙✅💕" etc.
            const pool = extractEmojis(raw);

            if (!pool.length) {
                return await sock.sendMessage(extra.from, { text: stylishMessage('Autostatusemoji', [{ label: 'Notice', value: '⚠️ No valid emojis found.\nExample: .autostatusemoji 💙 ✅ 💕 💞 🥰' }], XD_FOOTER) }, { quoted: msg });
            }

            if (pool.length === 1) {
                // Single emoji → fixed mode, random OFF
                settings.emoji = pool[0];
                settings.randomEmoji = false;
                saveSettings(settings);
                return await sock.sendMessage(extra.from, { text: stylishMessage('Autostatusemoji', [{ label: 'Status', value: `✅ *React emoji set to:* ${pool[0]}\n_(Random mode turned OFF)_` }], XD_FOOTER) }, { quoted: msg });
            }

            // Multiple emojis → pool mode, random ON
            settings.emojiPool = pool;
            settings.randomEmoji = true;
            saveSettings(settings);
            return await sock.sendMessage(extra.from, { text: stylishMessage('Autostatusemoji', [{ label: 'Status', value: `✅ *Emoji pool set & random mode ON*\n` +
                `Pool (${pool.length}): ${pool.join('  ')}\n\n` +
                `Each status will react with a random emoji from this list.` }], XD_FOOTER) }, { quoted: msg });

        } catch (error) {
            await sock.sendMessage(extra.from, { text: stylishMessage('Autostatusemoji', [{ label: 'Error', value: `❌ Error: ${error.message}` }], XD_FOOTER) }, { quoted: msg });
        }
    }
};
