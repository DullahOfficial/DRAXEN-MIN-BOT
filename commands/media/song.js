const yts = require('yt-search');
const APIs = require('../../utils/api');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
    name: 'play',
    aliases: ['song', 'yta'],
    category: 'media',
    description: 'Download audio from YouTube',
    usage: '.play <song name or URL>',

    async execute(sock, msg, args, extra) {
        try {
            const chatId = extra.from;
            const searchQuery = args.join(' ').trim();

            if (!searchQuery) {
                return await sock.sendMessage(chatId, {
                    text: stylishMessage('Play', [{ label: 'Message', value: '🎵 Please provide a song name or YouTube URL.' }], XD_FOOTER)},  { quoted: msg });
            }

            await sock.sendMessage(chatId, {
                react: { text: '🎼', key: msg.key }
            });

            const isUrl = searchQuery.startsWith('http://') || searchQuery.startsWith('https://');
            let videoUrl = searchQuery;
            let title = null;

            // --- Metadata extraction (yts, best-effort) ---
            if (!isUrl) {
                const { videos } = await yts(searchQuery);
                if (!videos || videos.length === 0) {
                    return await sock.sendMessage(chatId, {
                        text: stylishMessage('Play', [{ label: 'Error', value: '❌ No songs found for that search.' }], XD_FOOTER)},  { quoted: msg });
                }
                const found = videos[0];
                videoUrl = found.url;
                title = found.title;
            } else {
                try {
                    const ytId = APIs.extractYouTubeId(videoUrl);
                    if (ytId) {
                        const result = await yts({ videoId: ytId });
                        if (result && result.title) {
                            title = result.title;
                        }
                    }
                } catch (e) {}
            }

            // --- Audio download ---
            // Tries each API in order, stops at first success.
            // VajiraOfc first (verified live 2026-11-25), own API second,
            // then the old fallbacks. New downloaders fail fast (20s, no retry).
            const apiFns = [
                () => APIs.getVajiraYtmp3ByUrl(videoUrl),
                () => APIs.getQadeerYtmp3ByUrl(videoUrl),
                () => APIs.getIzumiDownloadByUrl(videoUrl),
                () => APIs.getEliteProTechDownloadByUrl(videoUrl),
                () => APIs.getIzumiDownloadByQuery(searchQuery),
            ];

            let audioData = null;
            for (const fn of apiFns) {
                try {
                    const result = await fn();
                    if (result && result.download) {
                        audioData = result;
                        break;
                    }
                } catch (e) {
                    continue;
                }
            }

            if (!audioData || !audioData.download) {
                return await sock.sendMessage(chatId, {
                    text: stylishMessage('Play', [{ label: 'Error', value: '❌ Failed to fetch audio. Please try again later.' }], XD_FOOTER)},  { quoted: msg });
            }

            // Use title from API if yts didn't find one
            const finalTitle = title || audioData.title || 'Unknown Title';
            const safeTitle = finalTitle.replace(/[^\w\s\-()]/g, '').trim() || 'audio';

            // --- Send title/status first ---
            await sock.sendMessage(chatId, {
                text: stylishMessage('Play', [{ label: 'Message', value: `_${finalTitle}_` }], XD_FOOTER)});

            // --- Send as AUDIO (playable in-chat player) ---
            // Tries the main link, then the raw CDN fallback link if there is one
            const sources = [...new Set([audioData.download, audioData.fallback].filter(Boolean))];
            let workingUrl = null;
            let lastErr;

            for (const src of sources) {
                try {
                    await sock.sendMessage(chatId, {
                        audio: { url: src },
                        mimetype: 'audio/mpeg',
                        fileName: `${safeTitle}.mp3`,
                        ptt: false
                    }, { quoted: msg });
                    workingUrl = src;
                    break;
                } catch (err) {
                    lastErr = err;
                }
            }

            if (!workingUrl) throw lastErr || new Error('audio send failed');

            // --- Send as DOCUMENT (downloadable file) using the link that worked ---
            await sock.sendMessage(chatId, {
                document: { url: workingUrl },
                mimetype: 'audio/mpeg',
                fileName: `${safeTitle}.mp3`
            }, { quoted: msg });

        } catch (error) {
            console.error('Error in play/song command:', error);
            await sock.sendMessage(msg.key.remoteJid, {
                text: stylishMessage('Play', [{ label: 'Error', value: '❌ Download failed. Please try again later.' }], XD_FOOTER)},  { quoted: msg });
        }
    }
};
