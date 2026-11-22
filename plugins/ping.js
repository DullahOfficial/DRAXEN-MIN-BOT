// 𝐆ʜᴏsᴛ-𝐌ᴅ💀🚩
import { fileURLToPath } from 'url';
import path from 'path';
import config from '../config.js';
import { cmd } from '../command.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const botName = "𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ💀";

cmd({
    pattern: "ping",
    alias: ["speed", "pong", "latency"],
    use: '.ping',
    desc: "Check bot's response time with progressive edit.",
    category: "main",
    react: "💎",
    filename: __filename
},

async (conn, mek, m, { from, quoted, sender, reply }) => {
    try {
        const start = new Date().getTime();

        // 1st Message - Ghost-MD
        let msg = await conn.sendMessage(from, {
            text: `╭┈─〔 ${botName} 〕┈─⊷
┋⋄ ➠ 𝐏ɪɴɢ...
╰──────────────────⊷`
        }, { quoted: mek });

        await new Promise(resolve => setTimeout(resolve, 500));

        // 2nd Edit - Mafia Adeel
        await conn.sendMessage(from, {
            text: `╭┈─〔 ${botName} 〕┈─⊷
┋⋄ ➠ 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ👑
╰──────────────────⊷`,
            edit: msg.key
        });

        await new Promise(resolve => setTimeout(resolve, 500));

        const end = new Date().getTime();
        const responseTime = ((end - start) / 1000).toFixed(2);

        // Final Edit - Full Speed Result
        await conn.sendMessage(from, {
            text: `╭┈──〔 ${botName} 〕┈──⊷
┋⋄ ➠ 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ👑
┋⋄ ➠ Տᑭᗴᗴᗪ : ${responseTime} ᴍs
┋⋄ ➠ ՏTᗩTᑌՏ : Online
╰───────────────────⊷`,
            edit: msg.key,
            contextInfo: {
                mentionedJid: [sender],
                forwardingScore: 999,
                isForwarded: true,
                forwardedNewsletterMessageInfo: {
                    newsletterJid: '120363402252728845@newsletter',
                    newsletterName: "𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ",
                    serverMessageId: 143
                }
            }
        });

    } catch (e) {
        console.error("Error in ping command:", e);
        reply(`*An error occurred:* \`\`\`${e.message}\`\`\``);
    }
});
