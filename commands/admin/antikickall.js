/**
 * AntiKickAll — Protects the group from destruction commands.
 *
 * Blocked commands (when enabled): kickall · removeall · killgc · killgroup · killall
 *
 * Punishment on attempt (non-owner):
 *   1. Delete their message
 *   2. Demote them (if admin)
 *   3. Issue a warning
 *   4. Kick them from the group
 *
 * Config stored per-group in the database: antikickall (bool)
 */

const database = require(require('path').join(global.__CORE__, 'database'));

const BLOCKED_CMDS = new Set(['kickall', 'removeall', 'killgc', 'killgroup', 'killall']);

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'antikickall',
    aliases: ['antikick', 'protectgroup', 'groupprotect'],
    category: 'admin',
    description: 'Block anyone from running group-destruction commands (kickall, removeall, killgroup…)',
    usage: '.antikickall on | off | status',
    groupOnly: true,
    adminOnly: true,
    botAdminNeeded: true,

    BLOCKED_CMDS,

    async execute(sock, msg, args, extra) {
        const { from, reply } = extra;
        const gs  = database.getGroupSettings(from);
        const sub = (args[0] || '').toLowerCase();

        const blockedList = [...BLOCKED_CMDS].map(c => `  • .${c}`).join('\n');

        if (!sub || sub === 'status') {
            return await sock.sendMessage(from, { text: stylishMessage('Block anyone from running group-destruction commands', [{ label: 'Status', value: gs.antikickall ? 'ON' : 'OFF' }, { label: 'Usage', value: '.antikickall on / off' }], XD_FOOTER) }, { quoted: msg });
        }

        if (sub === 'on') {
            database.updateGroupSettings(from, { antikickall: true });
            return await sock.sendMessage(from, { text: stylishMessage('Block anyone from running group-destruction commands', [{ label: 'Status', value: 'Turned ON' }], XD_FOOTER) }, { quoted: msg });
        }

        if (sub === 'off') {
            database.updateGroupSettings(from, { antikickall: false });
            return await sock.sendMessage(from, { text: stylishMessage('Block anyone from running group-destruction commands', [{ label: 'Status', value: 'Turned OFF' }], XD_FOOTER) }, { quoted: msg });
        }

        return await sock.sendMessage(from, { text: stylishMessage('Block anyone from running group-destruction commands', [{ label: 'Usage', value: '.antikickall on / off' }], XD_FOOTER) }, { quoted: msg });
    }
};
