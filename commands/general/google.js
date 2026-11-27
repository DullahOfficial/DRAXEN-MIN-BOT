/**
 * Google Search Command
 */

const fetchJSON = async (url) => (await fetch(url)).json();

const { stylishMessage } = require('../../lib/stylish');

const react = (sock, msg, emoji) =>
    sock.sendMessage(msg.key.remoteJid, { react: { text: emoji, key: msg.key } });

const send = (sock, msg, text) =>
    sock.sendMessage(msg.key.remoteJid, { text }, { quoted: msg });

// ── Config ────────────────────────────────────────────────────────────────────

// Free Google Search API — no key needed
const BASE = 'https://api.giftedtech.co.ke/api/search/googlesearch?apikey=gifted&q=';

// ── Commands ──────────────────────────────────────────────────────────────────

module.exports = [

    {
        name: 'google',
        aliases: ['search', 'g', 'gsearch'],
        category: 'general',
        description: 'Search Google and get top results',
        usage: '.google <query>',

        async execute(sock, msg, args, extra) {
            const query = args.join(' ').trim();
            if (!query) return sock.sendMessage(extra.from, { text: stylishMessage('Google Search', [
                { label: 'Usage', value: '.google <query>' },
                { label: 'Example', value: '.google How to learn JavaScript' },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });

            await react(sock, msg, '🔍');
            await sock.sendMessage(extra.from, { text: stylishMessage('Google Search', [
                { label: 'Status', value: 'Searching Google...' },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });

            try {
                const data = await fetchJSON(`${BASE}${encodeURIComponent(query)}`);

                if (!data.success || !data.results?.length) {
                    await react(sock, msg, '❌');
                    return sock.sendMessage(extra.from, { text: stylishMessage('Error', [
                { label: 'Message', value: `No results found for \"${query}\"` },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
                }

                const results = data.results.slice(0, 5);
                const fields = [{ label: 'Query', value: query }];
                results.forEach((r, i) => {
                    fields.push({ label: `${i + 1}. ${r.title || 'No Title'}`, value: `${r.description || r.snippet || 'No description available.'}\n${r.url || r.link || 'N/A'}` });
                });

                await sock.sendMessage(extra.from, { text: stylishMessage('Google Search', fields, '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
                await react(sock, msg, '✅');
            } catch (err) {
                console.error('[google]', err.message);
                await react(sock, msg, '❌');
                sock.sendMessage(extra.from, { text: stylishMessage('Error', [
                { label: 'Message', value: 'Search failed. Please try again later.' },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
            }
        },
    },

    {
        name: 'image2',
        aliases: ['imagesearch2', 'img2', 'gimage'],
        category: 'general',
        description: 'Search Google Images and get top result',
        usage: '.image <query>',

        async execute(sock, msg, args, extra) {
            const query = args.join(' ').trim();
            if (!query) return sock.sendMessage(extra.from, { text: stylishMessage('Google Images', [
                { label: 'Usage', value: '.image <query>' },
                { label: 'Example', value: '.image sunset over mountains' },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });

            await react(sock, msg, '🖼️');
            await sock.sendMessage(extra.from, { text: stylishMessage('Google Images', [
                { label: 'Status', value: 'Searching Google Images...' },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });

            try {
                const data = await fetchJSON(
                    `https://api.giftedtech.co.ke/api/search/googleimagesearch?apikey=gifted&q=${encodeURIComponent(query)}`
                );

                if (!data.success || !data.results?.length) {
                    await react(sock, msg, '❌');
                    return sock.sendMessage(extra.from, { text: stylishMessage('Error', [
                { label: 'Message', value: `No images found for \"${query}\"` },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
                }

                const images  = data.results.slice(0, 4);
                let   sent    = 0;

                for (const img of images) {
                    const url = img.image || img.url || img.thumbnail;
                    if (!url) continue;

                    try {
                        await sock.sendMessage(
                            msg.key.remoteJid,
                            {
                                image:   { url },
                                caption: sent === 0
                                    ? `🖼️ *Google Images*\n🔍 Query: *${query}*\n\n_Result ${sent + 1} of ${images.length}_`
                                    : `_Result ${sent + 1} of ${images.length}_`,
                            },
                            { quoted: sent === 0 ? msg : undefined }
                        );
                        sent++;
                    } catch {
                        // skip broken image URLs silently
                    }
                }

                if (sent === 0) {
                    await react(sock, msg, '❌');
                    return sock.sendMessage(extra.from, { text: stylishMessage('Error', [
                { label: 'Message', value: 'Could not load any images. Please try again.' },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
                }

                await react(sock, msg, '✅');
            } catch (err) {
                console.error('[image]', err.message);
                await react(sock, msg, '❌');
                sock.sendMessage(extra.from, { text: stylishMessage('Error', [
                { label: 'Message', value: 'Image search failed. Please try again later.' },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
            }
        },
    },

    {
        name: 'define',
        aliases: ['meaning', 'definition', 'dict'],
        category: 'general',
        description: 'Search Google for the definition of a word',
        usage: '.define <word>',

        async execute(sock, msg, args, extra) {
            const word = args.join(' ').trim();
            if (!word) return sock.sendMessage(extra.from, { text: stylishMessage('Define', [
                { label: 'Usage', value: '.define <word>' },
                { label: 'Example', value: '.define photosynthesis' },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });

            await react(sock, msg, '📖');

            try {
                // Use free dictionary API
                const data = await fetchJSON(
                    `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`
                );

                if (!Array.isArray(data) || !data.length) {
                    await react(sock, msg, '❌');
                    return sock.sendMessage(extra.from, { text: stylishMessage('Error', [
                { label: 'Message', value: `No definition found for \"${word}\"` },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
                }

                const entry    = data[0];
                const phonetic = entry.phonetic || entry.phonetics?.find(p => p.text)?.text || '';

                const fields = [{ label: 'Word', value: phonetic ? `${entry.word} (${phonetic})` : entry.word }];
                entry.meanings?.slice(0, 3).forEach((m) => {
                    let value = '';
                    m.definitions?.slice(0, 2).forEach((d, i) => {
                        value += `${i + 1}. ${d.definition}\n`;
                        if (d.example) value += `"${d.example}"\n`;
                    });
                    if (m.synonyms?.length) value += `Synonyms: ${m.synonyms.slice(0, 5).join(', ')}\n`;
                    if (m.antonyms?.length) value += `Antonyms: ${m.antonyms.slice(0, 5).join(', ')}\n`;
                    fields.push({ label: m.partOfSpeech || 'Meaning', value: value.trim() });
                });

                await sock.sendMessage(extra.from, { text: stylishMessage('Define', fields, '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
                await react(sock, msg, '✅');
            } catch (err) {
                console.error('[define]', err.message);
                await react(sock, msg, '❌');
                sock.sendMessage(extra.from, { text: stylishMessage('Error', [
                { label: 'Message', value: 'Definition lookup failed. Please try again later.' },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
            }
        },
    },

    {
        name: 'news2',
        aliases: ['gnews', 'latestnews'],
        category: 'general',
        description: 'Search Google News for latest articles',
        usage: '.news <topic>',

        async execute(sock, msg, args, extra) {
            const query = args.join(' ').trim();
            if (!query) return sock.sendMessage(extra.from, { text: stylishMessage('Google News', [
                { label: 'Usage', value: '.news <topic>' },
                { label: 'Example', value: '.news Kenya elections' },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });

            await react(sock, msg, '📰');
            await sock.sendMessage(extra.from, { text: stylishMessage('Google News', [
                { label: 'Status', value: 'Fetching latest news...' },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });

            try {
                const data = await fetchJSON(
                    `https://api.giftedtech.co.ke/api/search/googlenews?apikey=gifted&q=${encodeURIComponent(query)}`
                );

                if (!data.success || !data.results?.length) {
                    await react(sock, msg, '❌');
                    return sock.sendMessage(extra.from, { text: stylishMessage('Error', [
                { label: 'Message', value: `No news found for \"${query}\"` },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
                }

                const articles = data.results.slice(0, 5);
                const fields = [{ label: 'Topic', value: query }];
                articles.forEach((a, i) => {
                    fields.push({ label: `${i + 1}. ${a.title || 'No Title'}`, value: `${a.source || 'Unknown Source'}\n${a.date || a.published || 'N/A'}\n${a.url || a.link || 'N/A'}` });
                });

                await sock.sendMessage(extra.from, { text: stylishMessage('Google News', fields, '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
                await react(sock, msg, '✅');
            } catch (err) {
                console.error('[news]', err.message);
                await react(sock, msg, '❌');
                sock.sendMessage(extra.from, { text: stylishMessage('Error', [
                { label: 'Message', value: 'News search failed. Please try again later.' },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
            }
        },
    },

];
