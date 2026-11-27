/**
 * Invite Info — sock.groupGetInviteInfo(code)
 * Inspect a chat.whatsapp.com link without joining.
 */

const { jidUser, resolvePhone, rememberLidMapping } = require('../../utils/jidHelper');
const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');

function extractInviteCode(input) {
    if (!input) return null;
    const text = String(input).trim();
    const match = text.match(/chat\.whatsapp\.com\/(?:invite\/)?([A-Za-z0-9_-]{10,})/i);
    if (match) return match[1];
    if (/^[A-Za-z0-9_-]{10,}$/.test(text)) return text;
    return null;
}

function getQuotedText(msg) {
    const ctx = msg.message?.extendedTextMessage?.contextInfo;
    const quoted = ctx?.quotedMessage;
    if (!quoted) return '';
    return (
        quoted.conversation ||
        quoted.extendedTextMessage?.text ||
        quoted.imageMessage?.caption ||
        quoted.videoMessage?.caption ||
        ''
    );
}

function formatWhen(unix, timeZone) {
    if (!unix) return 'Unknown';
    try {
        return new Date(unix * 1000).toLocaleString('en-GB', {
            timeZone: timeZone || 'UTC',
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    } catch (_) {
        return new Date(unix * 1000).toISOString();
    }
}

function displayId(jid) {
    if (!jid) return 'Unknown';
    return jidUser(jid) || String(jid).split('@')[0];
}

async function preferPn(sock, lidOrPn, fallbackPn) {
    if (fallbackPn) return fallbackPn;
    if (!lidOrPn) return null;
    if (!String(lidOrPn).endsWith('@lid')) return lidOrPn;
    const phone = await resolvePhone(sock, lidOrPn);
    if (phone) {
        rememberLidMapping(lidOrPn, phone);
        return phone.includes('@') ? phone : `${phone}@s.whatsapp.net`;
    }
    return lidOrPn;
}

module.exports = {
    name: 'inviteinfo',
    aliases: ['inspect', 'gclinkinfo', 'linkinfo'],
    category: 'general',
    description: 'Preview a group from its invite link without joining',
    usage: '.inviteinfo https://chat.whatsapp.com/XXXX',

    async execute(sock, msg, args, extra) {
        const blob = [(args || []).join(' '), getQuotedText(msg)].filter(Boolean).join(' ');
        const code = extractInviteCode(blob);

        if (!code) {
            return sock.sendMessage(extra.from, { text: stylishMessage('Invite Info', [
                { label: 'Usage', value: '.inviteinfo https://chat.whatsapp.com/XXXX' },
                { label: 'Tip', value: 'Or reply to a message that contains the link.' },
                { label: 'Note', value: 'Does not join the group.' },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
        }

        try {
            if (extra.react) await extra.react('🔎').catch(() => {});
            const info = await sock.groupGetInviteInfo(code);
            const tz = database.getTimeZone();

            const ownerJid = await preferPn(sock, info.owner, info.ownerPn);
            const subjectOwner = await preferPn(sock, info.subjectOwner, info.subjectOwnerPn);

            const fields = [
                { label: 'Name', value: info.subject || 'Unknown' },
                { label: 'ID', value: info.id || 'Unknown' },
                { label: 'Members', value: String(info.size ?? (info.participants || []).length) },
                { label: 'Created', value: formatWhen(info.creation, tz) },
                { label: 'Owner', value: ownerJid ? '@' + displayId(ownerJid) : 'Unknown' },
            ];
            if (subjectOwner) fields.push({ label: 'Named By', value: `@${displayId(subjectOwner)}` });
            fields.push({ label: 'Announce', value: info.announce ? 'admins only' : 'everyone' });
            fields.push({ label: 'Locked', value: info.restrict ? 'admins change info' : 'anyone can change' });
            fields.push({ label: 'Join Ask', value: info.joinApprovalMode ? 'approval required' : 'open' });
            fields.push({ label: 'Add Mode', value: info.memberAddMode ? 'any member' : 'admins only' });
            if (info.isCommunity) fields.push({ label: 'Type', value: 'community' });
            if (info.linkedParent) fields.push({ label: 'Parent', value: info.linkedParent });
            if (info.ephemeralDuration) {
                const hours = Math.round(info.ephemeralDuration / 3600);
                fields.push({ label: 'Disappear', value: `${hours}h` });
            }
            if (info.desc) {
                const desc = String(info.desc).trim();
                fields.push({ label: 'Description', value: desc.length > 400 ? `${desc.slice(0, 400)}…` : desc });
            }
            fields.push({ label: 'Link', value: `https://chat.whatsapp.com/${code}` });

            const mentions = [ownerJid, subjectOwner].filter(Boolean);
            await sock.sendMessage(extra.from, {
                text: stylishMessage('Invite Info', fields, '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*'),
                mentions,
            }, { quoted: msg });

            if (extra.react) await extra.react('✅').catch(() => {});
        } catch (error) {
            console.error('[inviteinfo]', error.message);
            if (extra.react) await extra.react('❌').catch(() => {});
            const expired = /404|not-found|gone|invalid|item-not-found/i.test(error.message || '');
            await sock.sendMessage(extra.from, { text: stylishMessage('Error', [
                { label: 'Message', value: expired ? 'That invite link is invalid or has been reset.' : `Could not read invite: ${error.message}` },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
        }
    },
};
