// commands/general/myactivity.js

const { getStats } = require('../../utils/groupstats');
const { stylishMessage } = require('../../lib/stylish');

module.exports = {
    name: 'myactivity',
    aliases: ['mystats', 'mymsgs', 'rank'],
    category: 'general',
    description: 'Check your activity stats for today',
    usage: '.myactivity',
    groupOnly: true,

    async execute(sock, msg, args, extra) {
        try {
            const from = extra.from;
            const sender = extra.sender;
            const stats = getStats(from);

            if (!stats || !stats.users || !stats.users[sender]) {
                return sock.sendMessage(from, { text: stylishMessage('Your Activity Today', [
                { label: 'Status', value: "You haven't sent any messages today yet!" },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
            }

            const userCount = stats.users[sender];
            const totalMessages = stats.total;
            const percentage = ((userCount / totalMessages) * 100).toFixed(1);

            // Calculate rank
            const sortedUsers = Object.entries(stats.users)
                .sort((a, b) => b[1] - a[1]);
            
            const rank = sortedUsers.findIndex(([id]) => id === sender) + 1;

            await sock.sendMessage(from, {
                text: stylishMessage('Your Activity Today', [
                    { label: 'User', value: `@${sender.split('@')[0]}` },
                    { label: 'Messages Sent', value: String(userCount) },
                    { label: 'Your Share', value: `${percentage}%` },
                    { label: 'Rank', value: `#${rank} of ${sortedUsers.length}` },
                    { label: 'Tip', value: 'Keep chatting!' },
                ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*'),
                mentions: [sender]
            }, { quoted: msg });

        } catch (err) {
            console.error('[myactivity cmd] error:', err);
            sock.sendMessage(from, { text: stylishMessage('Error', [
                { label: 'Message', value: 'Error loading your activity stats.' },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
        }
    }
};
