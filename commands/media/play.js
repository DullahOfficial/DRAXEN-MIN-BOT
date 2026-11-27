const yts = require('yt-search');
const APIs = require('../../utils/api');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
    name: 'play2',
    aliases: ['song2', 'yta2'],
    category: 'media',
    description: 'Download audio from YouTube (audio format)',
    usage: '.play2 <song name or URL>',

    async execute(sock, msg, args, extra) {
        try {
            const chatId = extra.from;
            const searchQuery = args.join(' ').trim();

            if (!searchQuery) {
                return await sock.sendMessage(chatId, {
                    text: stylishMessage('Play2', [{ label: 'Message', value: '🎵 Please provide a song name or YouTube URL.' }], XD_FOOTER)},  { quoted: msg });
            }

            await sock.sendMessage(chatId, {
                react: { text: '🎼', key: msg.key }
            });

            const isUrl = searchQuery.startsWith('http://') || searchQuery.startsWith('https://');
            let videoUrl = searchQuery;
            let title = searchQuery;
            let duration = '';
            let views = '';
            let thumbnail = '';
            let author = '';

            // --- Metadata extraction ---
            if (!isUrl) {
                const { videos } = await yts(searchQuery);
                if (!videos || videos.length === 0) {
                    return await sock.sendMessage(chatId, {
                        text: stylishMessage('Play2', [{ label: 'Error', value: '❌ No songs found for that search.' }], XD_FOOTER)},  { quoted: msg });
                }
                const found = videos[0];
                videoUrl = found.url;
                title = found.title;
                duration = found.timestamp || '';
                views = found.views ? found.views.toLocaleString() : '';
                thumbnail = found.thumbnail || '';
                author = found.author?.name || '';
            } else {
                try {
                    const ytId = (videoUrl.match(/(?:youtu\.be\/|v=)([a-zA-Z0-9_-]{11})/) || [])[1];
                    if (ytId) {
                        const result = await yts({ videoId: ytId });
                        if (result && result.title) {
                            title = result.title;
                            duration = result.timestamp || '';
                            views = result.views ? result.views.toLocaleString() : '';
                            thumbnail = result.thumbnail || '';
                            author = result.author?.name || '';
                        }
                    }
                } catch (e) {}
            }

            // --- Audio download ---
            // Tries each API in order, stops at first success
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
                    text: stylishMessage('Play2', [{ label: 'Error', value: '❌ Failed to fetch audio. Please try again later.' }], XD_FOOTER)},  { quoted: msg });
            }

            // Use title from API if yts didn't find one
            const finalTitle = audioData.title || title;

            // --- Send "Downloading" status first ---
            await sock.sendMessage(chatId, {
                text: stylishMessage('Play2', [{ label: 'Message', value: `_${finalTitle}_` }], XD_FOOTER)});

            // --- Send as playable AUDIO only ---
            await sock.sendMessage(chatId, {
                audio: { url: audioData.download },
                mimetype: 'audio/mpeg',
                ptt: false
            }, { quoted: msg });

        } catch (error) {
            console.error('Error in play2/song2 command:', error);
            await sock.sendMessage(msg.key.remoteJid, {
                text: stylishMessage('Play2', [{ label: 'Error', value: '❌ Download failed. Please try again later.' }], XD_FOOTER)},  { quoted: msg });
        }
    }
};
