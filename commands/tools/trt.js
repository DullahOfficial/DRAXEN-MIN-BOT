const APIs = require('../../utils/api');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
    name: 'translate',
    aliases: ['tr', 'trans'],  // 'trans' carried over from the retired general/translate.js
    category: 'tools',
    description: 'Translate text',
    usage: '.translate <lang_code> <text>',

    async execute(sock, msg, args, extra) {
        const chatId = extra.from;
        if (args.length < 2) {
            return await sock.sendMessage(chatId, {
                text: stylishMessage('Translate', [
                    { label: 'Usage', value: '.translate <lang_code> <text>' },
                    { label: 'Example', value: '.translate es Hello there' }
                ], XD_FOOTER)
            }, { quoted: msg });
        }

        const to = args[0];
        const text = args.slice(1).join(' ');

        try {
            const { translation } = await APIs.translate(text, to);
            await sock.sendMessage(chatId, { text: translation }, { quoted: msg });
        } catch (error) {
            console.error('[translate]', error.message);
            await sock.sendMessage(chatId, { text: stylishMessage('Translate', [
                { label: 'Error', value: 'Translation failed.' }
            ], XD_FOOTER) }, { quoted: msg });
        }
    }
};
