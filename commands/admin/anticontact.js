/**
 * ╔══════════════════════════════════════════╗
 * ║  FILE    : anticontact.js                ║
 * ║  FEATURE : Anti-Contact Card             ║
 * ║  SCOPE   : Admin — Group Only            ║
 * ║  CMDS    : .anticontact on/off/action    ║
 * ║  ACTIONS : delete | warn | kick          ║
 * ╚══════════════════════════════════════════╝
 */

const database = require(require('path').join(global.__CORE__, 'database'));

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'anticontact',
    aliases: ['nocontact', 'anticard'],
    category: 'admin',
    description: 'Block contact cards shared in group (delete/warn/kick)',
    usage: '.anticontact on | off | action delete|warn|kick',
    groupOnly: true,
    adminOnly: true,
    botAdminNeeded: true,

    async execute(sock, msg, args, extra) {
        const { from, reply } = extra;
        const gs  = database.getGroupSettings(from);
        const sub = (args[0] || '').toLowerCase();

        if (!sub) {
            const action = gs.anticontactAction || 'delete';
            return await sock.sendMessage(from, { text: stylishMessage('Block contact cards shared in group (delete/warn/kick)', [{ label: 'Status', value: gs.anticontact ? 'ON' : 'OFF' }, { label: 'Action', value: (gs.anticontactAction || 'delete').toUpperCase() }, { label: 'Usage', value: '.anticontact on / off / action delete|warn|kick' }], XD_FOOTER) }, { quoted: msg });
        }

        if (sub === 'on') {
            database.updateGroupSettings(from, { anticontact: true });
            const action = gs.anticontactAction || 'delete';
            return await sock.sendMessage(from, { text: stylishMessage('Block contact cards shared in group (delete/warn/kick)', [{ label: 'Status', value: 'Turned ON' }, { label: 'Action', value: (gs.anticontactAction || 'delete').toUpperCase() }], XD_FOOTER) }, { quoted: msg });
        }

        if (sub === 'off') {
            database.updateGroupSettings(from, { anticontact: false });
            return await sock.sendMessage(from, { text: stylishMessage('Block contact cards shared in group (delete/warn/kick)', [{ label: 'Status', value: 'Turned OFF' }], XD_FOOTER) }, { quoted: msg });
        }

        if (sub === 'action') {
            const act = (args[1] || '').toLowerCase();
            if (!['delete', 'warn', 'kick'].includes(act)) {
                return await sock.sendMessage(from, { text: stylishMessage('Block contact cards shared in group (delete/warn/kick)', [{ label: 'Error', value: 'Valid actions: delete | warn | kick' }], XD_FOOTER) }, { quoted: msg });
            }
            database.updateGroupSettings(from, { anticontactAction: act });
            return await sock.sendMessage(from, { text: stylishMessage('Block contact cards shared in group (delete/warn/kick)', [{ label: 'Action', value: `Set to ${act}` }], XD_FOOTER) }, { quoted: msg });
        }

        return await sock.sendMessage(from, { text: stylishMessage('Block contact cards shared in group (delete/warn/kick)', [{ label: 'Usage', value: '.anticontact on / off / action delete|warn|kick' }], XD_FOOTER) }, { quoted: msg });
    }
};
