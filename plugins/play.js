import { fileURLToPath } from 'url';
import { cmd } from '../command.js';
import axios from 'axios';

const __filename = fileURLToPath(import.meta.url);

const API_BASE = 'https://qadeer-xtech-apis.vercel.app';

// Small caps font helper
const toSmallCaps = (text) => {
    const map = {
        a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ғ',g:'ɢ',h:'ʜ',
        i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',
        q:'ǫ',r:'ʀ',s:'s',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',
        y:'ʏ',z:'ᴢ'
    };

    return text.split('').map(c => map[c.toLowerCase()] || c).join('');
};

// Extract YouTube ID
function getVideoId(url) {
    const match = url.match(
        /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/
    );

    return match ? match[1] : null;
}

// Search YouTube
async function searchVideo(text) {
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

        if (!result || !result.title) {
            throw new Error('YouTube video not found!');
        }

        return result;
    }

    const search = await yts(text);

    if (!search.videos || !search.videos.length) {
        throw new Error('No results found!');
    }

    return search.videos[0];
}

// Qadeer audio API
async function getAudio(url) {
    const response = await axios.get(
        `${API_BASE}/media/ytmp3`,
        {
            params: { url },
            timeout: 120000
        }
    );

    const data = response.data;

    if (!data?.status || !data?.downloadUrl) {
        throw new Error('Audio download failed!');
    }

    return data;
}

// Qadeer video API
async function getVideo(url) {
    let data = null;

    // First try the documented URL parameter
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
        console.log('Video URL parameter failed:', error.message);
    }

    // Fallback to query parameter used in API tester
    if (!data?.status || !data?.downloadUrl) {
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
    }

    if (!data?.status || !data?.downloadUrl) {
        throw new Error('Video download failed!');
    }

    return data;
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
            return reply('❌ Please provide song name.\nExample: .play Komasava');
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
                `┇๏ *Duration* - ${vid.timestamp}\n` +
                `┇๏ *Views* - ${vid.views?.toLocaleString() || 'N/A'}\n` +
                `┇๏ *Author* - ${vid.author?.name || 'Unknown'}\n` +
                `┇๏ *Status* - Downloading...\n` +
                `╰━━❑━⪼\n` +
                `> Powered by 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ`
        }, { quoted: mek });

        await conn.sendMessage(from, {
            audio: { url: data.downloadUrl },
            mimetype: 'audio/mpeg',
            fileName: `${vid.title}.mp3`,
            ptt: false
        }, { quoted: mek });

        await conn.sendMessage(from, {
            react: { text: '✅', key: m.key }
        });

    } catch (err) {
        console.error('PLAY ERROR:', err);
        reply(`❌ ${err.message || 'Download failed!'}`);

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
            return reply('🎥 Please provide video name or link!\nExample: .video Alone Marshmello');
        }

        await reply('🔎 Searching for your video...');

        const vid = await searchVideo(text);
        const data = await getVideo(vid.url);

        await conn.sendMessage(from, {
            image: { url: vid.thumbnail },
            caption:
                `*🎬 VIDEO DOWNLOADER*\n\n` +
                `🎞️ *Title:* ${vid.title}\n` +
                `📺 *Channel:* ${vid.author?.name || 'Unknown'}\n` +
                `🕒 *Duration:* ${vid.timestamp}\n` +
                `📺 *Quality:* ${data.quality || 360}p\n\n` +
                `*Status:* Downloading Video...\n\n` +
                `> Powered by 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ`
        }, { quoted: mek });

        await conn.sendMessage(from, {
            video: { url: data.downloadUrl },
            mimetype: 'video/mp4',
            fileName: `${vid.title}.mp4`,
            caption: `🎬 *${vid.title}*\n\n> Powered by 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ 💀`
        }, { quoted: mek });

        await conn.sendMessage(from, {
            react: { text: '✅', key: m.key }
        });

    } catch (err) {
        console.error('VIDEO ERROR:', err);
        reply(`❌ ${err.message || 'Video download failed!'}`);

        await conn.sendMessage(from, {
            react: { text: '❌', key: m.key }
        });
    }
});


// ============================================
// COMMAND: SONG - INTERACTIVE AUDIO / VIDEO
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

    try {
        if (!text) {
            return reply(
                '🎶 Please provide a YouTube video name or link.\n\nExample: .song Komasava'
            );
        }

        const vid = await searchVideo(text);

        const caption =
            `*╭┈───〔 ${toSmallCaps('YT Downloader')} 〕┈───⊷*\n` +
            `*├▢ 🎬 Title:* ${vid.title}\n` +
            `*├▢ 📺 Channel:* ${vid.author?.name || 'Unknown'}\n` +
            `*├▢ ⏰ Duration:* ${vid.timestamp}\n` +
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

        const cleanup = () => {
            if (songListener) {
                conn.ev.off('messages.upsert', songListener);
            }

            if (timeout) {
                clearTimeout(timeout);
            }
        };

        songListener = async (msgData) => {
            try {
                const received = msgData.messages?.[0];

                if (!received?.message) return;
                if (received.key.remoteJid !== from) return;

                const context =
                    received.message.extendedTextMessage?.contextInfo;

                const replyToBot = context?.stanzaId === msgId;

                if (!replyToBot || processing) return;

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

                await conn.sendMessage(from, {
                    react: { text: '⬇️', key: received.key }
                });

                if (selected === '1') {
                    // AUDIO DOWNLOAD

                    await conn.sendMessage(from, {
                        text: '🎧 Downloading your audio...'
                    }, { quoted: received });

                    const data = await getAudio(vid.url);

                    await conn.sendMessage(from, {
                        audio: { url: data.downloadUrl },
                        mimetype: 'audio/mpeg',
                        fileName: `${vid.title}.mp3`,
                        ptt: false
                    }, { quoted: received });

                } else {
                    // VIDEO DOWNLOAD

                    await conn.sendMessage(from, {
                        text: '🎬 Downloading your video...'
                    }, { quoted: received });

                    const data = await getVideo(vid.url);

                    await conn.sendMessage(from, {
                        video: { url: data.downloadUrl },
                        mimetype: 'video/mp4',
                        fileName: `${vid.title}.mp4`,
                        caption:
                            `🎬 *${vid.title}*\n\n` +
                            `📺 Quality: ${data.quality || 360}p\n\n` +
                            `> Powered by 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ 💀`
                    }, { quoted: received });
                }

                await conn.sendMessage(from, {
                    react: { text: '✅', key: received.key }
                });

            } catch (error) {
                console.error('SONG DOWNLOAD ERROR:', error);

                await conn.sendMessage(from, {
                    text: `❌ ${error.message || 'Download failed! Please try again.'}`
                }, { quoted: mek });

                await conn.sendMessage(from, {
                    react: { text: '❌', key: m.key }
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
        console.error('SONG ERROR:', err);

        if (songListener) {
            conn.ev.off('messages.upsert', songListener);
        }

        if (timeout) clearTimeout(timeout);

        reply(`❌ ${err.message || 'Something went wrong!'}`);
    }
});
