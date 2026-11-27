/**
 * Short URL Command
 * Create a short URL from any link using TinyURL
 */

const axios = require('axios');
const { getBotNameSync } = require('../../lib/botIdentity');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
const { sendButtons } = require('gifted-btns');
const database = require('../../database');

module.exports = {
    name: 'shorturl',
    aliases: ['shortlink'],
    category: 'tools',
    description: 'Create a short URL from a long link',
    usage: '.shorturl <url>',

    async execute(sock, msg, args, extra) {
        try {
            const url = args.join(' ').trim();
            if (!url) return sock.sendMessage(extra.from, { text: stylishMessage('🔗 Short URL', [
                { label: 'Error', value: 'Please provide a link to shorten!' },
                { label: 'Example', value: '.shorturl https://google.com' }
            ], XD_FOOTER) }, { quoted: msg });

            await sock.sendMessage(extra.from, { react: { text: 'â³', key: msg.key } });

            const { data: shortUrl } = await axios.get(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(url)}`);

            await sock.sendMessage(extra.from, { react: { text: 'âœ…', key: msg.key } });

            const responseText = stylishMessage('🔗 Short URL Created', [
                { label: 'Original', value: url },
                { label: 'Shortened', value: shortUrl }
            ], XD_FOOTER);

            await sendButtons(sock, extra.from, {
                text: responseText,
                footer: `> Powered by ${getBotNameSync()}`,
                buttons: [
                    {
                        name: 'cta_url',
                        buttonParamsJson: JSON.stringify({
                            display_text: 'Open Link',
                            url: shortUrl
                        })
                    },
                    {
                        name: 'cta_copy',
                        buttonParamsJson: JSON.stringify({
                            display_text: '‹ Copy URL',
                            copy_code: shortUrl
                        })
                    }
                ]
            }, { quoted: msg });

        } catch (error) {
            console.error('SHORTLINK ERROR:', error);
            await sock.sendMessage(extra.from, { react: { text: 'âŒ', key: msg.key } });
            await sock.sendMessage(extra.from, { text: stylishMessage('🔗 Short URL', [
                { label: 'Error', value: 'Failed to create shortlink: ' + (error.message || error) }
            ], XD_FOOTER) }, { quoted: msg });
        }
    }
};
