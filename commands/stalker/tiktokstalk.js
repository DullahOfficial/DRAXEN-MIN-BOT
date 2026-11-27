const axios = require('axios');
const APIs = require('../../utils/api');
const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');

const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
    name: 'tiktokstalk',
    aliases: ['ttstalk', 'tikstalk', 'tiktokinfo'],
    description: 'Stalk a TikTok user profile',
    category: 'Stalker Commands',

    async execute(sock, m, args, extra) {
        const jid = m.key.remoteJid;
        const prefix = database.getBotSetting('prefix') || '.';

        if (!args || !args[0]) {
            return sock.sendMessage(jid, {
                text: stylishMessage('🔍 TikTok Stalker', [
                    { label: 'Command', value: `${prefix}tiktokstalk <username>` },
                    { label: 'Usage', value: 'Stalk a TikTok profile' },
                    { label: 'Example', value: `${prefix}tiktokstalk tiktokuser` }
                ], XD_FOOTER)
            }, { quoted: m });
        }

        const username = args[0].replace('@', '').trim();
        await sock.sendMessage(jid, { react: { text: '🔍', key: m.key } });

        try {
            const d = await APIs.stalkTikTok(username);

            let avatarBuffer = null;
            if (d.avatar) {
                try {
                    const imgRes = await axios.get(d.avatar, { responseType: 'arraybuffer', timeout: 10000 });
                    if (imgRes.data.length > 500) avatarBuffer = Buffer.from(imgRes.data);
                } catch {}
            }

            const fields = [
                { label: 'Name', value: d.name },
                { label: 'Username', value: `@${d.username}` },
                { label: 'Bio', value: d.bio },
                { label: 'Followers', value: Number(d.followers).toLocaleString() },
                { label: 'Following', value: Number(d.following).toLocaleString() },
                { label: 'Likes', value: Number(d.likes).toLocaleString() }
            ];
            if (d.videos !== null) fields.push({ label: 'Videos', value: d.videos });
            fields.push({ label: 'Verified', value: d.verified ? 'Yes ✔️' : 'No' });
            fields.push({ label: 'Private', value: d.private ? 'Yes' : 'No' });
            if (d.profileUrl) fields.push({ label: 'Profile', value: d.profileUrl });

            const caption = stylishMessage('🎵 TikTok Profile', fields, XD_FOOTER);

            if (avatarBuffer) {
                await sock.sendMessage(jid, { image: avatarBuffer, caption }, { quoted: m });
            } else {
                await sock.sendMessage(jid, { text: caption }, { quoted: m });
            }

            await sock.sendMessage(jid, { react: { text: '✅', key: m.key } });

        } catch (error) {
            console.error('❌ [TIKTOKSTALK] Error:', error.message);
            await sock.sendMessage(jid, { react: { text: '❌', key: m.key } });
            await sock.sendMessage(jid, {
                text: stylishMessage('🔍 TikTok Stalker', [
                    { label: 'Error', value: `TikTok Stalk Failed — ${error.message}` },
                    { label: 'Tip', value: 'Check the username and try again.' }
                ], XD_FOOTER)
            }, { quoted: m });
        }
    }
};
