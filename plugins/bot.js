// 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ💀
import { fileURLToPath } from 'url';
import path from 'path';
import { cmd } from '../command.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

cmd({
    pattern: "bot",
    alias: ["start", "hi", "hello"],
    desc: "Check if bot is active",
    react: "✅",
    category: "main",
    filename: __filename,
},
async (conn, mek, m, { from, reply }) => {
    try {
        const message = `╭━〔 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ💀 〕━⬣
│     *ʙᴏᴛ ɪꜱ ᴀᴄᴛɪᴠᴇ*
│     *ᴜsᴇ 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ*
│     *ᴠᴇʀsɪᴏɴ ᴠ.7*
╰━━━━━━━━━━━━━━━╯

ʜᴇʟʟᴏ! 👋 ɪ ᴀᴍ ᴀ 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ ꜰᴀꜱᴛ & ᴘᴏᴡᴇʀꜰᴜʟ
ᴡʜᴀᴛꜱᴀᴘᴘ ʙᴏᴛ ᴡɪᴛʜ ᴀᴍᴀᴢɪɴɢ ꜰᴇᴀᴛᴜʀᴇꜱ 🚀

╭─☢︎︎ *ᴄᴏᴍᴍᴀɴᴅꜱ* ☢︎︎
│
│ ☠︎︎ ᴛʏᴘᴇ *.ᴍᴇɴᴜ* ➜ ᴀʟʟ ᴄᴏᴍᴍᴀɴᴅꜱ
│ ☠︎︎ ᴛʏᴘᴇ *.ᴘɪɴɢ* ➜ ᴄʜᴇᴄᴋ ꜱᴘᴇᴇᴅ
│ ☠︎︎ ᴛʏᴘᴇ *.ᴜᴘᴅᴀᴛᴇ* ➜ ʟᴀᴛᴇꜱᴛ ᴠᴇʀꜱɪᴏɴ
│
╰─────────────────☻︎
╭━〔 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ 〕━⬣
│┈╱▔╲▂╱╱╱╱▂╱▔╲┈┈
│▕▔╲┈╱▔╲┈┈╱╲╱▔▏┈
│▕▏┈▏╱▉╲┈┈╱▉╲▕▏┈
│┈╲▃▏▔▔▔╲▂▂▂▕╱┈┈
│┈┈┈▏┊┊┳┊╲▂╱┳▏┈┈
│┈┈▕╲▂┊╰━━┻━╱┈┈┈
│┈┈╱┈┈▔▔╲▂▂╱╲┈┈┈
╰━━━━━━━━━━━━━━━╯

> *ᴛʏᴘᴇ .ᴍᴇɴᴜ ᴛᴏ ꜱᴛᴀʀᴛ* 🎉`;

        await conn.sendMessage(from, {
            text: message,
            contextInfo: {
                forwardingScore: 999,
                isForwarded: true,
                forwardedNewsletterMessageInfo: {
                    newsletterJid: '120363402252728845@newsletter',
                    newsletterName: '𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ',
                    serverMessageId: 143
                }
            }
        }, { quoted: mek });

    } catch (error) {
        console.error("Error:", error);
        reply("❌ ᴇʀʀᴏʀ!");
    }
});
