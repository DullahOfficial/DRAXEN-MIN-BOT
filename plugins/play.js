import { fileURLToPath } from 'url';
import { cmd } from '../command.js';
import axios from 'axios';

const __filename = fileURLToPath(import.meta.url);

const API_BASE = 'https://qadeer-xtech-apis.vercel.app';

// ============================================
// SMALL CAPS
// ============================================

const toSmallCaps = (text) => {
const map = {
a:'ᴀ', b:'ʙ', c:'ᴄ', d:'ᴅ', e:'ᴇ',
f:'ғ', g:'ɢ', h:'ʜ', i:'ɪ', j:'ᴊ',
k:'ᴋ', l:'ʟ', m:'ᴍ', n:'ɴ', o:'ᴏ',
p:'ᴘ', q:'ǫ', r:'ʀ', s:'s', t:'ᴛ',
u:'ᴜ', v:'ᴠ', w:'ᴡ', x:'ᴡ', y:'ʏ', z:'ᴢ'
};

return String(text)
    .split('')
    .map(c => map[c.toLowerCase()] || c)
    .join('');

};

// ============================================
// VALIDATE URL
// ============================================

function isValidHttpUrl(value) {
try {
const parsed = new URL(value);
return parsed.protocol === 'http:' || parsed.protocol === 'https:';
} catch {
return false;
}
}

// ============================================
// YOUTUBE VIDEO ID
// ============================================

function getVideoId(url) {
try {
const parsed = new URL(url);
const hostname = parsed.hostname.toLowerCase();

    if (hostname === 'youtu.be' || hostname.endsWith('.youtu.be')) {
        return parsed.pathname.split('/').filter(Boolean)[0] || null;
    }

    if (
        hostname === 'youtube.com' ||
        hostname.endsWith('.youtube.com')
    ) {
        const id = parsed.searchParams.get('v');

        if (id) return id;

        const parts = parsed.pathname.split('/').filter(Boolean);

        if (['shorts', 'embed', 'live', 'v'].includes(parts[0])) {
            return parts[1] || null;
        }
    }

    return null;
} catch {
    return null;
}

}

// ============================================
// SEARCH YOUTUBE
// ============================================

async function searchVideo(text) {
const { default: yts } = await import('yt-search');

if (/^https?:\/\//i.test(text)) {
    const videoId = getVideoId(text);

    if (!videoId) {
        throw new Error('Please provide a valid YouTube URL!');
    }

    const result = await yts({ videoId });

    const video = result?.videos?.[0] || result;

    if (!video?.title) {
        throw new Error('YouTube video not found!');
    }

    return {
        ...video,
        url: video.url || `https://www.youtube.com/watch?v=${videoId}`
    };
}

const search = await yts(text);

if (!search?.videos?.length) {
    throw new Error('No YouTube results found!');
}

return search.videos[0];

}

// ============================================
// AUDIO API
// ============================================

async function getAudio(url) {
if (!url || !isValidHttpUrl(url)) {
throw new Error("Invalid YouTube URL: ${url || 'Missing URL'}");
}

const response = await axios.get(
    `${API_BASE}/media/ytmp3`,
    {
        params: { url },
        timeout: 120000
    }
);

const data = response.data;

if (!data?.status || !data?.downloadUrl) {
    throw new Error(
        data?.message || 'Audio API failed to return a download link!'
    );
}

if (!isValidHttpUrl(data.downloadUrl)) {
    throw new Error('Audio API returned an invalid download link!');
}

return data;

}

// ============================================
// VIDEO API
// ============================================

async function getVideo(url) {
if (!url || !isValidHttpUrl(url)) {
throw new Error("Invalid YouTube URL: ${url || 'Missing URL'}");
}

let data = null;

// First try query parameter
try {
    const response = await axios.get(
        `${API_BASE}/media/video`,
        {
            params: {
                query: url,
                quality: 360
            },
            timeout: 120000
        }
    );

    data = response.data;

} catch (error) {
    console.log('Video query request failed:', error.message);
}

// Fallback to URL parameter
if (!data?.status || !data?.downloadUrl) {
    try {
        const response = await axios.get(
            `${API_BASE}/media/video`,
            {
                params: {
                    url,
                    quality: 360
                },
                timeout: 120000
            }
        );

        data = response.data;

    } catch (error) {
        console.log('Video URL request failed:', error.message);
    }
}

if (!data?.status || !data?.downloadUrl) {
    throw new Error(
        data?.message || 'Video API failed to return an MP4 link!'
    );
}

if (!isValidHttpUrl(data.downloadUrl)) {
    throw new Error('Video API returned an invalid download link!');
}

// Download actual MP4
const videoResponse = await axios.get(data.downloadUrl, {
    responseType: 'arraybuffer',
    timeout: 180000,
    maxRedirects: 5,
    maxContentLength: Infinity,
    maxBodyLength: Infinity
});

const buffer = Buffer.from(videoResponse.data);

// Check MP4 signature
if (
    buffer.length < 12 ||
    buffer.toString('ascii', 4, 8) !== 'ftyp'
) {
    throw new Error('Downloaded file is not a valid MP4 video!');
}

return {
    ...data,
    buffer
};

}

// ============================================
// FILE NAME HELPER
// ============================================

function safeFileName(name) {
return String(name || 'Draxen-Mini')
.replace(/[<>:"/\|?*\x00-\x1F]/g, '')
.substring(0, 100);
}

// ============================================
// COMMAND: PLAY - AUDIO ONLY
// ============================================

cmd({
pattern: 'play',
alias: ['audio'],
desc: 'Download YouTube audio',
category: 'download',
react: '🎧',
filename: __filename
}, async (conn, mek, m, { from, text, reply }) => {

try {
    if (!text) {
        return reply(
            '❌ Please provide song name.\nExample: .play Komasava'
        );
    }

    await reply('🔎 Searching for your song...');

    const vid = await searchVideo(text);
    const data = await getAudio(vid.url);

    await conn.sendMessage(from, {
        image: { url: vid.thumbnail },
        caption:
            `- *AUDIO DOWNLOADER 🎧*\n` +
            `╭━━❐━⪼\n` +
            `┇๏ *Title* - ${vid.title}\n` +
            `┇๏ *Duration* - ${vid.timestamp || 'N/A'}\n` +
            `┇๏ *Views* - ${vid.views?.toLocaleString() || 'N/A'}\n` +
            `┇๏ *Author* - ${vid.author?.name || 'Unknown'}\n` +
            `┇๏ *Status* - Downloading...\n` +
            `╰━━❑━⪼\n` +
            `> Powered by 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ`
    }, { quoted: mek });

    await conn.sendMessage(from, {
        audio: { url: data.downloadUrl },
        mimetype: 'audio/mpeg',
        fileName: `${safeFileName(vid.title)}.mp3`,
        ptt: false
    }, { quoted: mek });

    await conn.sendMessage(from, {
        react: { text: '✅', key: m.key }
    });

} catch (err) {
    console.error('PLAY ERROR:', err.stack || err);

    await reply(`❌ ${err.message || 'Audio download failed!'}`);

    await conn.sendMessage(from, {
        react: { text: '❌', key: m.key }
    });
}

});

// ============================================
// COMMAND: VIDEO - VIDEO ONLY
// ============================================

cmd({
pattern: 'video',
alias: ['ytv', 'ytmp4', 'vd'],
desc: 'Download YouTube video',
category: 'download',
react: '📹',
filename: __filename
}, async (conn, mek, m, { from, text, reply }) => {

try {
    if (!text) {
        return reply(
            '🎥 Please provide video name or link!\nExample: .video Komasava'
        );
    }

    await reply('🔎 Searching for your video...');

    const vid = await searchVideo(text);
    const data = await getVideo(vid.url);

    await conn.sendMessage(from, {
        video: data.buffer,
        mimetype: 'video/mp4',
        fileName: `${safeFileName(vid.title)}.mp4`,
        caption:
            `🎬 *${vid.title}*\n\n` +
            `📺 *Channel:* ${vid.author?.name || 'Unknown'}\n` +
            `🕒 *Duration:* ${vid.timestamp || 'N/A'}\n` +
            `📹 *Quality:* ${data.quality || 360}p\n\n` +
            `> Powered by 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ 💀`
    }, { quoted: mek });

    await conn.sendMessage(from, {
        react: { text: '✅', key: m.key }
    });

} catch (err) {
    console.error('VIDEO ERROR:', err.stack || err);

    await reply(`❌ ${err.message || 'Video download failed!'}`);

    await conn.sendMessage(from, {
        react: { text: '❌', key: m.key }
    });
}

});

// ============================================
// COMMAND: SONG - AUDIO / VIDEO
// ============================================

cmd({
pattern: 'song',
alias: ['yt', 'ytdl'],
desc: 'Download YouTube song or video',
category: 'download',
react: '🎧',
filename: __filename
}, async (conn, mek, m, { from, text, reply }) => {

let songListener;
let timeout;

const cleanup = () => {
    if (songListener) {
        conn.ev.off('messages.upsert', songListener);
        songListener = null;
    }

    if (timeout) {
        clearTimeout(timeout);
        timeout = null;
    }
};

try {
    if (!text) {
        return reply(
            '🎶 Please provide a YouTube video name or link.\n\nExample: .song Komasava'
        );
    }

    await reply('🔎 Searching for your song...');

    const vid = await searchVideo(text);

    const caption =
        `*╭┈───〔 ${toSmallCaps('YT Downloader')} 〕┈───⊷*\n` +
        `*├▢ 🎬 Title:* ${vid.title}\n` +
        `*├▢ 📺 Channel:* ${vid.author?.name || 'Unknown'}\n` +
        `*├▢ ⏰ Duration:* ${vid.timestamp || 'N/A'}\n` +
        `*├▢ 👀 Views:* ${vid.views?.toLocaleString() || 'N/A'}\n` +
        `*╰───────────────────⊷*\n` +
        `*╭───⬡ ${toSmallCaps('Select Format')} ⬡───*\n` +
        `*┋ ⬡ 1* 🎧 ${toSmallCaps('Audio (MP3)')}\n` +
        `*┋ ⬡ 2* 📹 ${toSmallCaps('Video (MP4)')}\n` +
        `*╰───────────────────⊷*\n\n` +
        `Reply with 1 or 2.\n` +
        `⏳ You have 20 seconds.\n\n` +
        `> Powered by 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ`;

    const sent = await conn.sendMessage(from, {
        image: { url: vid.thumbnail },
        caption
    }, { quoted: mek });

    const msgId = sent.key.id;

    let processing = false;

    songListener = async (msgData) => {
        const received = msgData.messages?.[0];

        if (!received?.message) return;
        if (received.key.remoteJid !== from) return;

        const context =
            received.message.extendedTextMessage?.contextInfo;

        if (context?.stanzaId !== msgId || processing) return;

        const selected = (
            received.message.conversation ||
            received.message.extendedTextMessage?.text ||
            ''
        ).trim();

        if (selected !== '1' && selected !== '2') {
            await conn.sendMessage(from, {
                text:
                    `❌ *Invalid selection!*\n\n` +
                    `Reply to the downloader message with:\n` +
                    `1️⃣ for Audio (MP3)\n` +
                    `2️⃣ for Video (MP4)`
            }, { quoted: received });

            return;
        }

        processing = true;
        cleanup();

        try {
            await conn.sendMessage(from, {
                react: { text: '⬇️', key: received.key }
            });

            if (selected === '1') {
                await conn.sendMessage(from, {
                    text: '🎧 Downloading your audio...'
                }, { quoted: received });

                const data = await getAudio(vid.url);

                await conn.sendMessage(from, {
                    audio: { url: data.downloadUrl },
                    mimetype: 'audio/mpeg',
                    fileName: `${safeFileName(vid.title)}.mp3`,
                    ptt: false
                }, { quoted: received });

            } else {
                await conn.sendMessage(from, {
                    text: '🎬 Downloading your video...'
                }, { quoted: received });

                const data = await getVideo(vid.url);

                await conn.sendMessage(from, {
                    video: data.buffer,
                    mimetype: 'video/mp4',
                    fileName: `${safeFileName(vid.title)}.mp4`,
                    caption:
                        `🎬 *${vid.title}*\n\n` +
                        `📹 Quality: ${data.quality || 360}p\n\n` +
                        `> Powered by 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ 💀`
                }, { quoted: received });
            }

            await conn.sendMessage(from, {
                react: { text: '✅', key: received.key }
            });

        } catch (error) {
            console.error('SONG DOWNLOAD ERROR:', error.stack || error);

            await conn.sendMessage(from, {
                text: `❌ ${error.message || 'Download failed! Please try again.'}`
            }, { quoted: received });

            await conn.sendMessage(from, {
                react: { text: '❌', key: received.key }
            });
        }
    };

    conn.ev.on('messages.upsert', songListener);

    timeout = setTimeout(async () => {
        cleanup();

        await conn.sendMessage(from, {
            text: '⌛ *Selection expired!*\nPlease use .song again.'
        }, { quoted: mek });

    }, 20000);

} catch (err) {
    console.error('SONG ERROR:', err.stack || err);

    cleanup();

    await reply(`❌ ${err.message || 'Something went wrong!'}`);
}

});