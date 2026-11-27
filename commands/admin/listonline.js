const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'listonline',
    aliases: ['listactive', 'activeusers', 'activemembers'],
    category: 'admin',
    description: 'Show most active users in the group by message count',
    usage: '.listonline',
    groupOnly: true,
    adminOnly: true,

    async execute(sock, msg, args, extra) {
        const { from, isGroup, reply, groupName, getActiveUsers } = extra;

        if (!isGroup) return await sock.sendMessage(from, { text: stylishMessage('Show most active users in the group by message count', [{ label: 'Error', value: global.mess?.notgroup || 'This command can only be used in groups.' }], XD_FOOTER) }, { quoted: msg });

        const activeUsers = getActiveUsers(from, 15);

        if (!activeUsers.length) {
            return await sock.sendMessage(from, { text: stylishMessage('Show most active users in the group by message count', [{ label: 'Info', value: 'No active users found in this group.' }, { label: 'Note', value: 'Send some messages first to track activity!' }], XD_FOOTER) }, { quoted: msg });
        }

        let message = `📊 *ACTIVE USERS - ${groupName || 'This Group'}*\n\n`;

        activeUsers.forEach((user, index) => {
            const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '🔹';
            message += `${medal} ${index + 1}. @${user.jid.split('@')[0]} - *${user.count} messages*\n`;
        });

        message += `\n📈 *Total tracked users:* ${activeUsers.length}`;

        await sock.sendMessage(msg.key.remoteJid, { text: stylishMessage('Show most active users in the group by message count', [{ label: 'Group', value: groupName || 'This Group' }, { label: 'Users', value: activeUsers.map((user, index) => `${index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '🔹'} ${index + 1}. @${user.jid.split('@')[0]} - ${user.count} messages`).join('\n') }, { label: 'Total', value: `${activeUsers.length} tracked users` }], XD_FOOTER), mentions: activeUsers.map(u => u.jid) }, { quoted: msg });
    }
};
