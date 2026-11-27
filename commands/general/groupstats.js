// commands/admin/groupstats.js

const { getStats } = require('../../utils/groupstats');
const { stylishMessage } = require('../../lib/stylish');

module.exports = {
    name: 'groupstats',
    aliases: ['stats', 'leaderboard', 'gstats', 'topmembers', 'msgs', 'messagestats'],
    category: 'general',
    description: 'Show today\'s group chat statistics',
    usage: '.groupstats',
    groupOnly: true,

    async execute(sock, msg, args, extra) {
        try {
            const from = extra.from;
            const stats = getStats(from);

            if (!stats)
                return sock.sendMessage(from, { text: stylishMessage('Group Stats', [
                { label: 'Status', value: 'No activity recorded today.' },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });

            const { total, users } = stats;

            // top members
            const sortedUsers = Object.entries(users)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 5);

            let topText = sortedUsers.length
                ? sortedUsers.map(([id, count], i) => `${i + 1}) @${id.split('@')[0]} — ${count} msgs`).join('\n')
                : 'No active users yet.';

            await sock.sendMessage(from, {
                text: stylishMessage('Group Stats — Today', [
                    { label: 'Total Messages', value: String(total) },
                    { label: 'Top Active Members', value: topText },
                    { label: 'Tip', value: 'Type .myactivity to see your stats.' },
                ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*'),
                mentions: sortedUsers.map(u => u[0])
            }, { quoted: msg });

        } catch (err) {
            console.error('[groupstats cmd] error:', err);
            sock.sendMessage(from, { text: stylishMessage('Error', [
                { label: 'Message', value: 'Error loading stats.' },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
        }
    }
};
