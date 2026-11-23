

import { fileURLToPath } from 'url';
import { cmd } from '../command.js';
import axios from 'axios';

const __filename = fileURLToPath(import.meta.url);

const AUDIO_API = "https://api.makluxnxx.my.id/v1/download/yt-mp3?url=https%3A%2F%2Fyoutu.be%2FRpZRtX2mQdc%3Fsi%3DoNM0uF-PgoRcUjqT";
const VIDEO_API = "https://xjawadtech.vercel.app";

// ============================================
// SMALL CAPS FONT
// ============================================

const toSmallCaps = (text) => {
    const map = {
        'a': 'ᴀ', 'b': 'ʙ', 'c': 'ᴄ', 'd': 'ᴅ',
        'e': 'ᴇ', 'f': 'ғ', 'g': 'ɢ', 'h': 'ʜ',
        'i': 'ɪ', 'j': 'ᴊ', 'k': 'ᴋ', 'l': 'ʟ',
        'm': 'ᴍ', 'n': 'ɴ', 'o': 'ᴏ', 'p': 'ᴘ',
        'q': 'ǫ', 'r': 'ʀ', 's': 's', 't': 'ᴛ',
        'u': 'ᴜ', 'v': 'ᴠ', 'w': 'ᴡ', 'x': 'x',
        'y': 'ʏ', 'z': 'ᴢ'
    };

    return text.split('').map(c => map[c.toLowerCase()] || c).join('');
};

// ============================================
// YOUTUBE VIDEO ID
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
    try {
        console.log('[MAKLUX] Requesting audio API...');

        const response = await axios.get(AUDIO_API, {
            params: {
                url: url
            },
            timeout: 60000,
            headers: {
                'User-Agent': 'Mozilla/5.0',
                'Accept': 'application/json'
            }
        });

        console.log('[MAKLUX] HTTP STATUS:', response.status);

        const data = response.data;

        if (!data?.status || !data?.result?.audio?.url) {
            console.log('[MAKLUX] INVALID RESPONSE:', data);
            throw new Error('Maklux returned no audio download URL!');
        }

        console.log('[MAKLUX] Audio URL received successfully.');

        return {
            url: data.result.audio.url,
            title: data.result.title,
            thumbnail: data.result.thumbnail,
            duration: data.result.duration
        };

    } catch (error) {
        console.error('[MAKLUX API ERROR]');
        console.error('Status:', error.response?.status);
        console.error('Message:', error.message);
        console.error('Response:', error.response?.data);

        throw new Error(
            `Maklux API failed: ${error.response?.status || error.message}`
        );
    }
}

// ============================================
// DOWNLOAD AUDIO
// ============================================

async function downloadAudio(audioUrl) {
    try {
        console.log('[AUDIO] Downloading Googlevideo stream...');

        const response = await axios.get(audioUrl, {
            responseType: 'arraybuffer',
            timeout: 120000,
            maxRedirects: 5,
            headers: {
                'User-Agent': 'Mozilla/5.0',
                'Accept': '*/*'
            }
        });

        console.log('[AUDIO] HTTP STATUS:', response.status);

        const buffer = Buffer.from(response.data);

        if (!buffer.length) {
            throw new Error('Downloaded audio is empty!');
        }

        console.log('[AUDIO] Download completed.');
        console.log('[AUDIO] Buffer size:', buffer.length);

        return buffer;

    } catch (error) {
        console.error('[GOOGLEVIDEO DOWNLOAD ERROR]');
        console.error('Status:', error.response?.status);
        console.error('Message:', error.message);
        console.error('Response:', error.response?.data);

        throw new Error(
            `Googlevideo download failed: ${error.response?.status || error.message}`
        );
    }
}

// ============================================
// SEND AUDIO
// ============================================

async function sendAudio(conn, from, mek, url, title) {
    const audio = await getAudio(url);

    const buffer = await downloadAudio(audio.url);

    const cleanTitle = (audio.title || title || 'Draxen-Audio')
        .replace(/[\\/:*?"<>|]/g, '');

    console.log('[AUDIO] Sending audio to WhatsApp...');

    await conn.sendMessage(from, {
        audio: buffer,
        mimetype: 'audio/webm; codecs=opus',
        fileName: `${cleanTitle}.webm`,
        ptt: false
    }, {
        quoted: mek
    });

    console.log('[AUDIO] Audio sent successfully.');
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
            console.log('[VIDEO] Trying:', apiUrl);

            const response = await axios.get(apiUrl, {
                timeout: 30000
            });

            const videoUrl = response.data?.status
                ? response.data?.download?.url
                : null;

            if (videoUrl) {
                console.log('[VIDEO] Download URL received.');
                return videoUrl;
            }

        } catch (error) {
            console.log('[VIDEO API ERROR]:', error.response?.status || error.message);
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

    console.log('[VIDEO] Sending video to WhatsApp...');

    await conn.sendMessage(from, {
        video: {
            url: videoUrl
        },
        caption: `🎬 *${title}*

> Powered by 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ💀`
    }, {
        quoted: mek
    });

    console.log('[VIDEO] Video sent successfully.');
}

// ============================================
// COMMAND: PLAY - AUDIO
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
        console.error('[PLAY ERROR]:', err);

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
        console.error('[VIDEO ERROR]:', err);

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

    let songListener;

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

        songListener = async (msgData) => {
            try {
                const received = msgData.messages?.[0];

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
                console.error('[SONG LISTENER ERROR]:', error);

                await conn.sendMessage(from, {
                    text: `❌ ${error.message || 'Download failed!'}`
                }, {
                    quoted: mek
                });
            }
        };

        conn.ev.on("messages.upsert", songListener);

        setTimeout(() => {
            if (songListener) {
                conn.ev.off("messages.upsert", songListener);
            }
        }, 20000);

    } catch (err) {
        console.error('[SONG ERROR]:', err);

        reply(`❌ ${err.message || 'An error occurred!'}`);

        await conn.sendMessage(from, {
            react: {
                text: '❌',
                key: m.key
            }
        });
    }
});