/**
 * AntiVideo — deletes, warns, or kicks members who send videos in a group.
 *
 * Actions:
 *   delete  → silently removes the video (default)
 *   warn    → issues a warning; auto-kicks at max warnings
 *   kick    → immediately removes the sender
 *
 * Admins and the bot owner are always exempt.
 * Bot must be admin to delete messages / kick members.
 */

const database = require(require('path').join(global.__CORE__, 'database'));

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'antivideo',
    aliases: ['novideo', 'antivid'],
    category: 'admin',
    description: 'Block videos in group — delete, warn, or kick the sender',
    usage: '.antivideo on | off | action delete|warn|kick',
    groupOnly: true,
    adminOnly: true,

    async execute(sock, msg, args, extra) {
        const { from, reply } = extra;
        const gs  = database.getGroupSettings(from);
        const sub = (args[0] || '').toLowerCase();

        if (!sub) {
            const action = gs.antivideoAction || 'delete';
            return await sock.sendMessage(from, { text: stylishMessage('Block videos in group — delete, warn, or kick the sender', [{ label: 'Status', value: gs.antivideo ? 'ON' : 'OFF' }, { label: 'Action', value: (gs.antivideoAction || 'delete').toUpperCase() }, { label: 'Usage', value: '.antivideo on / off / action delete|warn|kick' }], XD_FOOTER) }, { quoted: msg });
        }

        if (sub === 'on') {
            database.updateGroupSettings(from, { antivideo: true });
            const action = gs.antivideoAction || 'delete';
            return await sock.sendMessage(from, { text: stylishMessage('Block videos in group — delete, warn, or kick the sender', [{ label: 'Status', value: 'Turned ON' }, { label: 'Action', value: (gs.antivideoAction || 'delete').toUpperCase() }], XD_FOOTER) }, { quoted: msg });
        }

        if (sub === 'off') {
            database.updateGroupSettings(from, { antivideo: false });
            return await sock.sendMessage(from, { text: stylishMessage('Block videos in group — delete, warn, or kick the sender', [{ label: 'Status', value: 'Turned OFF' }], XD_FOOTER) }, { quoted: msg });
        }

        if (sub === 'action') {
            const act = (args[1] || '').toLowerCase();
            if (!['delete', 'warn', 'kick'].includes(act)) {
                return await sock.sendMessage(from, { text: stylishMessage('Block videos in group — delete, warn, or kick the sender', [{ label: 'Error', value: 'Valid actions: delete | warn | kick' }], XD_FOOTER) }, { quoted: msg });
            }
            database.updateGroupSettings(from, { antivideoAction: act });
            return await sock.sendMessage(from, { text: stylishMessage('Block videos in group — delete, warn, or kick the sender', [{ label: 'Action', value: `Set to ${act}` }], XD_FOOTER) }, { quoted: msg });
        }

        return await sock.sendMessage(from, { text: stylishMessage('Block videos in group — delete, warn, or kick the sender', [{ label: 'Usage', value: '.antivideo on / off / action delete|warn|kick' }], XD_FOOTER) }, { quoted: msg });
    }
};
