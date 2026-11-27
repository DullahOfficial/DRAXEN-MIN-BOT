/**
 * LLaMA Command
 * Chat with Meta's LLaMA AI
 */

const axios = require('axios');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
    name: 'llama',
    aliases: ['llama3'],
    category: 'tools',
    description: 'Chat with LLaMA AI',
    usage: '.llama <question>',

    async execute(sock, msg, args, extra) {
        try {
            const text = args.join(' ').trim();
            if (!text) return sock.sendMessage(extra.from, { text: stylishMessage('🦙 LLaMA', [
                { label: 'Error', value: 'Please type a message.' },
                { label: 'Example', value: '.llama hello' }
            ], XD_FOOTER) }, { quoted: msg });

            await sock.sendMessage(extra.from, { text: stylishMessage('🦙 LLaMA', [
                { label: 'Status', value: 'Asking LLaMA...' }
            ], XD_FOOTER) }, { quoted: msg });

            const response = await axios.get(`https://apiskeith.vercel.app/ai/ilama?q=${encodeURIComponent(text)}`);
            const replyText = response.data?.result;
            if (!replyText) return sock.sendMessage(extra.from, { text: stylishMessage('🦙 LLaMA', [
                { label: 'Error', value: 'No response from LLaMA. Try again later.' }
            ], XD_FOOTER) }, { quoted: msg });

            await sock.sendMessage(extra.from, {
                text: stylishMessage('🦙 LLaMA says', [
                    { label: 'Answer', value: replyText }
                ], XD_FOOTER)
            }, { quoted: msg });

        } catch (error) {
            console.error('LLaMA API Error:', error.message);
            await sock.sendMessage(extra.from, { text: stylishMessage('🦙 LLaMA', [
                { label: 'Error', value: 'API error! Try again later.' }
            ], XD_FOOTER) }, { quoted: msg });
        }
    }
};
