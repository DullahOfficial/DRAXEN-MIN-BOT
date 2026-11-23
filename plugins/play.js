

import { fileURLToPath } from 'url';
import { cmd } from '../command.js';
import axios from 'axios';

const __filename = fileURLToPath(import.meta.url);

const AUDIO_API = "https://api.makluxnxx.my.id/v1/download/yt-mp3";
const VIDEO_API = "https://xjawadtech.vercel.app";

// ============================================
// SMALL CAPS FONT
// ============================================

const toSmallCaps = (text) => {
    const map = {
        'a': 'ᴀ', 'b': 'ʙ', 'c': 'ᴄ', 'd': 'ᴅ', 'e': 'ᴇ',
        'f': 'ғ', 'g': 'ɢ', 'h': 'ʜ', 'i': 'ɪ', 'j': 'ᴊ',
        'k': 'ᴋ', 'l': 'ʟ', 'm': 'ᴍ', 'n': 'ɴ', 'o': 'ᴏ',
        'p': 'ᴘ', 'q': 'ǫ', 'r': 'ʀ', 's': 's', 't': 'ᴛ',
        'u': 'ᴜ', 'v': 'ᴠ', 'w': 'ᴡ', 'x': 'x', 'y': 'ʏ', 'z': 'ᴢ'
    };

    return text.split('').map(c => map[c.toLowerCase()] || c).join('');
};

// ============================================
// GET YOUTUBE VIDEO ID
// ============================================

function getVideoId(url) {
    const match = url.match(
        /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/
    );

    return match ? match[1] : null;
}

// ============================================
// YOUTUBE SEARCH
// ============================================

async function searchYouTube(text) {
    const { default: yts } = await import('yt-search');

    if (text.startsWith('http://') || text.startsWith('https://')) {
        if (!text.includes('youtube.com') && !text.includes('youtu.be')) {
            throw new Error('Please provide a valid YouTube URL!');
        }

        const videoId = getVideoId(text);

        if (!videoId) {
            throw new Error('Invalid YouTube URL!');
        }

        const result = await yts({ videoId });

        return {
            vid: result,
            url: text
        };
    }

    const search = await yts(text);

    if (!search.videos || !search.videos.length) {
        throw new Error('No results found!');
    }

    return {
        vid: search.videos[0],
        url: search.videos[0].url
    };
}

// ============================================
// MAKLUX AUDIO API
// ============================================

async function getAudio(url) {
    const response = await axios.get(AUDIO_API, {
        params: {
            url: url
        },
        timeout: 30000
    });

    const data = response.data;

    if (!data?.status || !data?.result?.audio?.url) {
        throw new Error('Audio API failed to return a download link!');
    }

    return {
        url: data.result.audio.url,
        title: data.result.title,
        thumbnail: data.result.thumbnail,
        duration: data.result.duration
    };
}

// ============================================
// DOWNLOAD AUDIO AND SEND BUFFER
// ============================================

async function sendAudio(conn, from, mek, url, title) {
    const audio = await getAudio(url);

    // Download audio using Axios
    const response = await axios.get(audio.url, {
        responseType: 'arraybuffer',
        timeout: 60000,
        maxRedirects: 5,
        headers: {
            'User-Agent': 'Mozilla/5.0'
        }
    });

    const buffer = Buffer.from(response.data);

    if (!buffer.length) {
        throw new Error('Downloaded audio is empty!');
    }

    const cleanTitle = (audio.title || title || 'Draxen-Audio')
        .replace(/[\\/:*?"<>|]/g, '');

    // Send audio buffer to WhatsApp
    await conn.sendMessage(from, {
        audio: buffer,
        mimetype: 'audio/webm; codecs=opus',
        fileName: `${cleanTitle}.webm`,
        ptt: false
    }, {
        quoted: mek
    });
}

// ============================================
// VIDEO API FALLBACK
// ============================================

async function getVideo(url) {
    const videoAPIs = [
        `${VIDEO_API}/ytv1?url=${encodeURIComponent(url)}`,
        `${VIDEO_API}/ytv2?url=${encodeURIComponent(url)}`,
        `${VIDEO_API}/ytv3?url=${encodeURIComponent(url)}`,
        `${VIDEO_API}/ytv4?url=${encodeURIComponent(url)}`
    ];

    for (const apiUrl of videoAPIs) {
        try {
            const response = await axios.get(apiUrl, {
                timeout: 20000
            });

            const videoUrl = response.data?.status
                ? response.data?.download?.url
                : null;

            if (videoUrl) {
                return videoUrl;
            }

        } catch (error) {
            console.log('VIDEO API ERROR:', error.message);
        }
    }

    return null;
}

// ============================================
// SEND VIDEO
// ============================================

async function sendVideo(conn, from, mek, url, title) {
    const videoUrl = await getVideo(url);

    if (!videoUrl) {
        throw new Error('All video sources failed!');
    }

    await conn.sendMessage(from, {
        video: {
            url: videoUrl
        },
        caption: `🎬 *${title}*

> Powered by 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ💀`
    }, {
        quoted: mek
    });
}

// ============================================
// COMMAND: PLAY
// ============================================

cmd({
    pattern: "play",
    alias: ["music", "audio"],
    desc: "Download YouTube audio",
    category: "download",
    react: "🎧",
    filename: __filename
}, async (conn, mek, m, { from, text, reply }) => {
    try {
        if (!text) {
            return reply(
                "❌ Please provide song name\nExample: .play Shape of You"
            );
        }

        const { vid, url } = await searchYouTube(text);

        if (!vid) {
            return reply("❌ No results found!");
        }

        await conn.sendMessage(from, {
            image: {
                url: vid.thumbnail
            },
            caption: `- *AUDIO DOWNLOADER 🎧*
╭━━❐━⪼
┇๏ *Title* - ${vid.title}
┇๏ *Duration* - ${vid.timestamp}
┇๏ *Views* - ${vid.views?.toLocaleString() || 'N/A'}
┇๏ *Author* - ${vid.author?.name || 'Unknown'}
┇๏ *Status* - Downloading...
╰━━❑━⪼
> Powered by 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ`
        }, {
            quoted: mek
        });

        await sendAudio(conn, from, mek, url, vid.title);

        await conn.sendMessage(from, {
            react: {
                text: '✅',
                key: m.key
            }
        });

    } catch (err) {
        console.error("PLAY ERROR:", err);

        await reply(`❌ ${err.message || 'Audio download failed!'}`);

        await conn.sendMessage(from, {
            react: {
                text: '❌',
                key: m.key
            }
        });
    }
});

// ============================================
// COMMAND: VIDEO
// ============================================

cmd({
    pattern: "video",
    alias: ["ytv", "ytmp4", "vd"],
    desc: "Download YouTube video",
    category: "download",
    react: "📹",
    filename: __filename
}, async (conn, mek, m, { from, text, reply }) => {
    try {
        if (!text) {
            return reply(
                "🎥 Please provide a video name or link!\n\nExample: `.video Alone Marshmello`"
            );
        }

        const { vid, url } = await searchYouTube(text);

        if (!vid) {
            return reply("❌ No results found!");
        }

        await conn.sendMessage(from, {
            image: {
                url: vid.thumbnail
            },
            caption: `*🎬 VIDEO DOWNLOADER*

🎞️ *Title:* ${vid.title}
📺 *Channel:* ${vid.author?.name || 'Unknown'}
🕒 *Duration:* ${vid.timestamp}

*Status:* Downloading Video...

> Powered by 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ`
        }, {
            quoted: mek
        });

        await sendVideo(conn, from, mek, url, vid.title);

        await conn.sendMessage(from, {
            react: {
                text: '✅',
                key: m.key
            }
        });

    } catch (err) {
        console.error("VIDEO ERROR:", err);

        await reply(`❌ ${err.message || 'Video download failed!'}`);

        await conn.sendMessage(from, {
            react: {
                text: '❌',
                key: m.key
            }
        });
    }
});

// ============================================
// COMMAND: SONG - AUDIO OR VIDEO
// ============================================

cmd({
    pattern: "song",
    alias: ["yt", "ytdl"],
    desc: "Download YouTube song or video",
    category: "download",
    react: "🎧",
    filename: __filename
}, async (conn, mek, m, { from, text, reply }) => {
    try {
        if (!text) {
            return reply(
                "🎶 Please provide a YouTube video name or link.\n\nExample: `.song Alone - Alan Walker`"
            );
        }

        const { vid, url } = await searchYouTube(text);

        if (!vid) {
            return reply("❌ No results found!");
        }

        const caption = `*╭┈───〔 ${toSmallCaps('YT Downloader')} 〕┈───⊷*
*├▢ 🎬 Title:* ${vid.title}
*├▢ 📺 Channel:* ${vid.author?.name || 'Unknown'}
*├▢ ⏰ Duration:* ${vid.timestamp}
*├▢ 👀 Views:* ${vid.views?.toLocaleString() || 'N/A'}
*╰───────────────────⊷*
*╭───⬡ ${toSmallCaps('Select Format')} ⬡───*
*┋ ⬡ 1* 🎧 ${toSmallCaps('Audio (MP3)')}
*┋ ⬡ 2* 📹 ${toSmallCaps('Video (MP4)')}
*╰───────────────────⊷*

> Powered by 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ`;

        const sent = await conn.sendMessage(from, {
            image: {
                url: vid.thumbnail
            },
            caption
        }, {
            quoted: mek
        });

        const msgId = sent.key.id;

        const songListener = async (msgData) => {
            try {
                const received = msgData.messages[0];

                if (!received?.message) return;

                if (received.key.remoteJid !== from) return;

                const selected =
                    received.message.conversation ||
                    received.message.extendedTextMessage?.text;

                const replyToBot =
                    received.message.extendedTextMessage?.contextInfo?.stanzaId === msgId;

                if (!replyToBot) return;

                conn.ev.off("messages.upsert", songListener);

                await conn.sendMessage(from, {
                    react: {
                        text: '⬇️',
                        key: received.key
                    }
                });

                if (selected !== "1" && selected !== "2") {
                    return await conn.sendMessage(from, {
                        text: `❌ *Invalid selection!*

Please reply with:
1️⃣ for Audio
2️⃣ for Video`
                    }, {
                        quoted: received
                    });
                }

                if (selected === "1") {
                    await sendAudio(
                        conn,
                        from,
                        received,
                        url,
                        vid.title
                    );
                }

                if (selected === "2") {
                    await sendVideo(
                        conn,
                        from,
                        received,
                        url,
                        vid.title
                    );
                }

                await conn.sendMessage(from, {
                    react: {
                        text: '✅',
                        key: received.key
                    }
                });

            } catch (error) {
                console.error("SONG LISTENER ERROR:", error);

                await conn.sendMessage(from, {
                    text: `❌ ${error.message || 'Download failed!'}`
                }, {
                    quoted: mek
                });
            }
        };

        conn.ev.on("messages.upsert", songListener);

        setTimeout(() => {
            conn.ev.off("messages.upsert", songListener);
        }, 20000);

    } catch (err) {
        console.error("SONG ERROR:", err);

        reply(`❌ ${err.message || 'An error occurred!'}`);

        await conn.sendMessage(from, {
            react: {
                text: '❌',
                key: m.key
            }
        });
    }
});