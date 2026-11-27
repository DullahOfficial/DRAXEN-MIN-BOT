/**
 * ╔══════════════════════════════════════════╗
 * ║  FILE    : antigif.js                    ║
 * ║  FEATURE : Anti-GIF                      ║
 * ║  SCOPE   : Admin — Group Only            ║
 * ║  CMDS    : .antigif on/off/action        ║
 * ║  ACTIONS : delete | warn | kick          ║
 * ╚══════════════════════════════════════════╝
 */

const database = require(require('path').join(global.__CORE__, 'database'));

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'antigif',
    aliases: ['nogif', 'blockgif'],
    category: 'admin',
    description: 'Block GIFs in group (delete/warn/kick)',
    usage: '.antigif on | off | action delete|warn|kick',
    groupOnly: true,
    adminOnly: true,
    botAdminNeeded: true,

    async execute(sock, msg, args, extra) {
        const { from, reply } = extra;
        const gs  = database.getGroupSettings(from);
        const sub = (args[0] || '').toLowerCase();

        if (!sub) {
            const action = gs.antigifAction || 'delete';
            return await sock.sendMessage(from, { text: stylishMessage('Block GIFs in group (delete/warn/kick)', [{ label: 'Status', value: gs.antigif ? 'ON' : 'OFF' }, { label: 'Action', value: (gs.antigifAction || 'delete').toUpperCase() }, { label: 'Usage', value: '.antigif on / off / action delete|warn|kick' }], XD_FOOTER) }, { quoted: msg });
        }

        if (sub === 'on') {
            database.updateGroupSettings(from, { antigif: true });
            const action = gs.antigifAction || 'delete';
            return await sock.sendMessage(from, { text: stylishMessage('Block GIFs in group (delete/warn/kick)', [{ label: 'Status', value: 'Turned ON' }, { label: 'Action', value: (gs.antigifAction || 'delete').toUpperCase() }], XD_FOOTER) }, { quoted: msg });
        }

        if (sub === 'off') {
            database.updateGroupSettings(from, { antigif: false });
            return await sock.sendMessage(from, { text: stylishMessage('Block GIFs in group (delete/warn/kick)', [{ label: 'Status', value: 'Turned OFF' }], XD_FOOTER) }, { quoted: msg });
        }

        if (sub === 'action') {
            const act = (args[1] || '').toLowerCase();
            if (!['delete', 'warn', 'kick'].includes(act)) {
                return await sock.sendMessage(from, { text: stylishMessage('Block GIFs in group (delete/warn/kick)', [{ label: 'Error', value: 'Valid actions: delete | warn | kick' }], XD_FOOTER) }, { quoted: msg });
            }
            database.updateGroupSettings(from, { antigifAction: act });
            return await sock.sendMessage(from, { text: stylishMessage('Block GIFs in group (delete/warn/kick)', [{ label: 'Action', value: `Set to ${act}` }], XD_FOOTER) }, { quoted: msg });
        }

        return await sock.sendMessage(from, { text: stylishMessage('Block GIFs in group (delete/warn/kick)', [{ label: 'Usage', value: '.antigif on / off / action delete|warn|kick' }], XD_FOOTER) }, { quoted: msg });
    }
};
