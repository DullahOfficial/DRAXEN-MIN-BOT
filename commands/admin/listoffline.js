const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'listoffline',
    aliases: ['listinactive', 'inactiveusers', 'inactivemembers'],
    category: 'admin',
    description: 'Show inactive users who have not sent any messages in the group',
    usage: '.listoffline',
    groupOnly: true,
    adminOnly: true,

    async execute(sock, msg, args, extra) {
        const { from, isGroup, reply, groupName, getInactiveUsers } = extra;

        if (!isGroup) return await sock.sendMessage(from, { text: stylishMessage('Show inactive users who have not sent any messages in the group', [{ label: 'Error', value: global.mess?.notgroup || 'This command can only be used in groups.' }], XD_FOOTER) }, { quoted: msg });

        try {
            const metadata = await sock.groupMetadata(from);
            const allParticipants = metadata.participants.map(p => p.id);
            const inactiveUsers = getInactiveUsers(from, allParticipants);

            if (!inactiveUsers.length) {
                return await sock.sendMessage(from, { text: stylishMessage('Show inactive users who have not sent any messages in the group', [{ label: 'Info', value: 'No inactive users found in this group!' }, { label: 'Note', value: 'All participants have sent messages.' }], XD_FOOTER) }, { quoted: msg });
            }

            let message = `⚠️ *INACTIVE USERS - ${groupName || 'This Group'}*\n\n`;
            message += `_Users who haven't sent any messages:_\n\n`;
            message += inactiveUsers.map((user, i) => `🔹 ${i + 1}. @${user.split('@')[0]}`).join('\n');
            message += `\n\n📊 *Total inactive:* ${inactiveUsers.length}`;

            await sock.sendMessage(msg.key.remoteJid, { text: stylishMessage('Show inactive users who have not sent any messages in the group', [{ label: 'Group', value: groupName || 'This Group' }, { label: 'Users', value: inactiveUsers.map((user, i) => `${i + 1}. @${user.split('@')[0]}`).join('\n') }, { label: 'Total', value: `${inactiveUsers.length} inactive` }], XD_FOOTER), mentions: inactiveUsers }, { quoted: msg });

        } catch (error) {
            console.error('Error in listoffline command:', error);
            await sock.sendMessage(from, { text: stylishMessage('Show inactive users who have not sent any messages in the group', [{ label: 'Error', value: 'Error fetching group data!' }], XD_FOOTER) }, { quoted: msg });
        }
    }
};
