const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
    name: 'sudolist',
    aliases: ['modlist', 'listsudo', 'sudos'],
    category: 'owner',
    description: 'List all sudo (moderator) users',
    usage: '.sudolist',
    ownerOnly: true,

    async execute(sock, msg, args, extra) {
        const { from, reply } = extra;

        const mods = database.getModerators();

        if (!mods || mods.length === 0) {
            return sock.sendMessage(from, { text: stylishMessage('Sudo Users', [
            { label: 'Status', value: 'No sudo users have been added yet.' },
            { label: 'Tip', value: 'Use .addsudo to add one.' }
        ], XD_FOOTER) }, { quoted: msg });
        }

        const list = mods.map((num, i) => `${i + 1}. @${num}`).join('\n');
        const mentions = mods.map(num => `${num}@s.whatsapp.net`);

        await sock.sendMessage(from, {
            text: stylishMessage('Sudo Users', [
                { label: 'Count', value: String(mods.length) },
                { label: 'Users', value: list },
                { label: 'Note', value: 'These users can run moderator-level commands.' }
            ], XD_FOOTER),
            mentions
        }, { quoted: msg });
    }
};
