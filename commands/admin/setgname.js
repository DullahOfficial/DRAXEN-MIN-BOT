/**
 * Set Group Name — sock.groupUpdateSubject
 * Admin + bot-admin. Subject is capped at 100 chars (WhatsApp limit).
 */

const MAX_SUBJECT = 100;

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'setgname',
    aliases: ['setsubject', 'setgroupname', 'gname'],
    category: 'admin',
    description: 'Change the group name',
    usage: '.setgname <new name>',
    groupOnly: true,
    adminOnly: true,
    botAdminNeeded: true,

    async execute(sock, msg, args, extra) {
        const current = extra.groupMetadata?.subject || 'this group';
        const name = (args || []).join(' ').trim();

        if (!name) {
            return await sock.sendMessage(extra.from, { text: stylishMessage('Change the group name', [{ label: 'Current', value: current }, { label: 'Usage', value: '.setgname <new name>' }, { label: 'Example', value: '.setgname FALCON XD Hangout' }], XD_FOOTER) }, { quoted: msg });
        }

        if (name.length > MAX_SUBJECT) {
            return await sock.sendMessage(extra.from, { text: stylishMessage('Change the group name', [{ label: 'Error', value: `Group name is too long (${name.length}/${MAX_SUBJECT} characters).` }], XD_FOOTER) }, { quoted: msg });
        }

        try {
            if (extra.react) await extra.react('✏️').catch(() => {});
            await sock.groupUpdateSubject(extra.from, name);
            if (extra.react) await extra.react('✅').catch(() => {});
            await sock.sendMessage(extra.from, { text: stylishMessage('Change the group name', [{ label: 'Done', value: 'Group name updated' }, { label: 'Name', value: `${current} → ${name}` }], XD_FOOTER) }, { quoted: msg });
        } catch (error) {
            console.error('[setgname]', error.message);
            if (extra.react) await extra.react('❌').catch(() => {});
            const denied = /not-authorized|401|403|forbidden/i.test(error.message || '');
            await sock.sendMessage(extra.from, { text: stylishMessage('Change the group name', [{ label: 'Error', value: denied ? 'I do not have permission to change the group name. Make sure the bot is admin and the group is not locked.' : `Failed to update group name: ${error.message}` }], XD_FOOTER) }, { quoted: msg });
        }
    },
};
