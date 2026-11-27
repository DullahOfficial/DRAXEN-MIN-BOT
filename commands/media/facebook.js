/**
 * Facebook Downloader - Download Facebook videos
 */

const axios = require('axios');
const { getBotNameSync } = require('../../lib/botIdentity');
const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

// Store processed message IDs to prevent duplicates
const processedMessages = new Set();

module.exports = {
    name: 'facebook',
    aliases: ['fb', 'fbdl', 'facebookdl'],
    category: 'media',
    description: 'Download Facebook videos',
    usage: '.facebook <Facebook URL>',

    async execute(sock, msg, args, extra) {
        const chatId = extra.from;

        try {
            // Prevent duplicate processing
            if (processedMessages.has(msg.key.id)) return;
            processedMessages.add(msg.key.id);
            setTimeout(() => processedMessages.delete(msg.key.id), 5 * 60 * 1000);

            const url = args.join(' ').trim();

            if (!url) {
                return await sock.sendMessage(chatId, {
                    text: stylishMessage('Facebook', [{ label: 'Message', value: 'Please provide a Facebook link for the video.' }], XD_FOOTER)},  { quoted: msg });
            }

            const fbPatterns = [
                /https?:\/\/(?:www\.)?facebook\.com\//,
                /https?:\/\/fb\.watch\//,
                /https?:\/\/m\.facebook\.com\//,
                /https?:\/\/web\.facebook\.com\//,
                /https?:\/\/(?:www\.)?facebook\.com\/share\//
            ];

            const isValidUrl = fbPatterns.some(pattern => pattern.test(url));
            if (!isValidUrl) {
                return await sock.sendMessage(chatId, {
                    text: stylishMessage('Facebook', [{ label: 'Message', value: 'That is not a valid Facebook link. Please provide a valid Facebook video link.' }], XD_FOOTER)},  { quoted: msg });
            }

            await sock.sendMessage(chatId, {
                react: { text: '↘️', key: msg.key }
            });

            try {
                const apiResponse = await axios.get(
                    `https://apissupreme.vercel.app/media/facebook?apikey=supreme&url=${encodeURIComponent(url)}`
                );
                const data = apiResponse.data;

                const videoUrl = data?.data?.videos?.hd || data?.data?.videos?.sd;

                if (data && data.status && videoUrl) {
                    const caption = data.data.title
                        ? `${data.data.title}\n\n${getBotNameSync()}`
                        : getBotNameSync();

                    await sock.sendMessage(chatId, {
                        video: { url: videoUrl },
                        mimetype: 'video/mp4',
                        caption: caption
                    }, { quoted: msg });

                    await sock.sendMessage(chatId, {
                        react: { text: '✅', key: msg.key }
                    });

                } else {
                    await sock.sendMessage(chatId, {
                        react: { text: '❌', key: msg.key }
                    });
                    return await sock.sendMessage(chatId, {
                        text: stylishMessage('Facebook', [{ label: 'Message', value: 'Failed to fetch video. Please check the link or try again later.' }], XD_FOOTER)},  { quoted: msg });
                }

            } catch (error) {
                console.error('[facebook]', error.message || error);
                await sock.sendMessage(chatId, {
                    react: { text: '❌', key: msg.key }
                });
                await sock.sendMessage(chatId, {
                    text: stylishMessage('Facebook', [{ label: 'Message', value: 'Failed to download the Facebook video. Please try again later.' }], XD_FOOTER)},  { quoted: msg });
            }

        } catch (error) {
            console.error('[facebook]', error.message || error);
            await sock.sendMessage(chatId, {
                text: stylishMessage('Facebook', [{ label: 'Message', value: 'An unexpected error occurred. Please try again.' }], XD_FOOTER)},  { quoted: msg });
        }
    }
};
