const { sendButtons } = require('gifted-btns');
const { getBotNameSync } = require('../../lib/botIdentity');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
const database = require('../../database');

module.exports = {
    name: 'tutorial',
    aliases: ['deploy', 'tut'],
    category: 'tools',
    description: 'Get deployment tutorial links for various hosting platforms',
    usage: '.tutorial',

    async execute(sock, msg, args, extra) {
        try {
            const chatId = extra.from;

            const text = stylishMessage('📚 Deployment Tutorials', [
                { label: 'Note', value: 'Choose a platform below to get the full deployment tutorial' },
                { label: 'Heroku', value: 'https://heroku.com' },
                { label: 'Panels (Pterodactyl)', value: 'https://panel.daki.cc' },
                { label: 'Railway', value: 'https://railway.app' },
                { label: 'Optiklink', value: 'https://optiklink.com' },
                { label: 'Daki.cc', value: 'https://daki.cc' },
                { label: 'Render', value: 'https://render.com' }
            ], XD_FOOTER);

            await sendButtons(sock, chatId, {
                title: '📚 BOT TUTORIALS',
                text,
                footer: `Powered by ${getBotNameSync()}`,
                buttons: [
                    {
                        name: 'cta_url',
                        buttonParamsJson: JSON.stringify({
                            display_text: '☁️ Deploy to Heroku',
                            url: 'https://heroku.com'
                        })
                    },
                    {
                        name: 'cta_url',
                        buttonParamsJson: JSON.stringify({
                            display_text: '🖥️ Deploy to Panels',
                            url: 'https://panel.daki.cc'
                        })
                    },
                    {
                        name: 'cta_url',
                        buttonParamsJson: JSON.stringify({
                            display_text: '🚉 Deploy to Railway',
                            url: 'https://railway.app'
                        })
                    },
                    {
                        name: 'cta_url',
                        buttonParamsJson: JSON.stringify({
                            display_text: '⚡ Deploy to Optiklink',
                            url: 'https://optiklink.com'
                        })
                    },
                    {
                        name: 'cta_url',
                        buttonParamsJson: JSON.stringify({
                            display_text: '🔥 Deploy to Daki.cc',
                            url: 'https://daki.cc'
                        })
                    },
                    {
                        name: 'cta_url',
                        buttonParamsJson: JSON.stringify({
                            display_text: '🟣 Deploy to Render',
                            url: 'https://render.com'
                        })
                    }
                ]
            }, { quoted: msg });

        } catch (error) {
            console.error('[tutorial] error:', error);
            await sock.sendMessage(extra.from, { text: stylishMessage('📚 Deployment Tutorials', [
                { label: 'Error', value: `Error: ${error.message}` }
            ], XD_FOOTER) }, { quoted: msg });
        }
    }
};
