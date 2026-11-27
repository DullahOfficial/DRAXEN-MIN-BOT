/**
 * IMG Command — powered by api.cod3uchiha.com/downloaders/img
 */

const axios = require('axios');
const { stylishMessage } = require('../../lib/stylish');

const MAX_LIMIT = 10;
const DEFAULT_LIMIT = 5;
const SEND_DELAY = 1500;
const DOWNLOAD_TIMEOUT = 30000;

// ── Helpers ───────────────────────────────────────────────────────────────────

async function react(sock, from, key, emoji) {
    await sock.sendMessage(from, { react: { text: emoji, key } });
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function searchImages(query, limit) {
    const url = `https://api.cod3uchiha.com/downloaders/img?text=${encodeURIComponent(query)}&_limit=${limit}`;
    const { data } = await axios.get(url, { timeout: 30000 });
    if (!data?.status || !data?.result?.images?.length) {
        throw new Error('No images found');
    }
    return data.result;
}

async function downloadImage(imgUrl) {
    try {
        const response = await axios.get(imgUrl, {
            responseType: 'arraybuffer',
            timeout: DOWNLOAD_TIMEOUT,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Referer': 'https://commons.wikimedia.org/',
                'Accept': 'image/*'
            }
        });
        return Buffer.from(response.data);
    } catch (e) {
        console.error('[img] download error:', e.message);
        throw new Error(`Failed to download image: ${e.message}`);
    }
}

// ── Module ────────────────────────────────────────────────────────────────────

module.exports = [
    {
        name: 'img',
        aliases: ['image', 'images', 'imgsearch'],
        category: 'general',
        description: 'Search and send images from the web',
        usage: '.img <query> [limit]',

        async execute(sock, msg, args, extra) {
            const from = extra.from;

            if (!args.length) {
                return sock.sendMessage(from, { text: stylishMessage('Image Search', [
                    { label: 'Usage', value: `.img zoo — search + send ${DEFAULT_LIMIT} images\n.img zoo 8 — search + send up to 8 images (max ${MAX_LIMIT})` },
                ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
            }

            let limit = DEFAULT_LIMIT;
            const lastArg = args[args.length - 1];
            if (/^\d+$/.test(lastArg)) {
                limit = Math.min(Math.max(parseInt(lastArg, 10), 1), MAX_LIMIT);
                args = args.slice(0, -1);
            }

            const query = args.join(' ').trim();
            if (!query) {
                return sock.sendMessage(from, { text: stylishMessage('Image Search', [
                    { label: 'Usage', value: 'Provide a search term.' },
                    { label: 'Example', value: '.img zoo' },
                ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
            }
            if (query.length > 100) {
                return sock.sendMessage(from, { text: stylishMessage('Error', [
                    { label: 'Message', value: 'Search term too long!' },
                    { label: 'Maximum', value: '100 characters' },
                ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
            }

            await react(sock, from, msg.key, '🖼️');

            let result;
            try {
                result = await searchImages(query, limit);
            } catch (e) {
                console.error('[img]', e.message);
                await react(sock, from, msg.key, '❌');
                return sock.sendMessage(from, { text: stylishMessage('Error', [
                    { label: 'Message', value: `Search failed: ${e.message}` },
                ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
            }

            const images = result.images.slice(0, limit);
            let sent = 0;

            for (let i = 0; i < images.length; i++) {
                const img = images[i];

                try {
                    const buffer = await downloadImage(img.url);
                    
                    await sock.sendMessage(from, {
                        image: buffer,
                    }, { quoted: msg });

                    sent++;

                    if (i < images.length - 1) await sleep(SEND_DELAY);

                } catch (e) {
                    console.error('[img] send error:', e.message);
                    // Skip this image and continue
                    continue;
                }
            }

            if (sent === 0) {
                await react(sock, from, msg.key, '❌');
                return await sock.sendMessage(from, {
                    text: stylishMessage('Error', [
                        { label: 'Message', value: 'Failed to download any images.' },
                    ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*'),
                }, { quoted: msg });
            }

            await react(sock, from, msg.key, '✅');

        },
    },
];
