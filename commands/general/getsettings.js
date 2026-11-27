/**
 * Settings — flat list showing every setting's current live value.
 */
const { stylishMessage } = require('../../lib/stylish');
const { getBotNameSync } = require('../../lib/botIdentity');
const { sendButtons } = require('gifted-btns'); // kept: unused after button drop (see report)
const database = require('../../database');

const on  = '✅ ON';
const off = '❌ OFF';
const flag = (v) => (v ? on : off);

module.exports = {
    name: 'getsettings',
    aliases: ['settings', 'gsettings', 'setup', 'howtoset'],
    category: 'general',
    description: 'Shows the current value of every bot and group setting',
    usage: '.settings',

    async execute(sock, msg, args, extra) {
        try {
            const chatId  = extra.from;
            const isGroup = chatId.endsWith('@g.us');
            const p       = database.getBotSetting('prefix');

            const ownerNums   = [].concat(database.getOwners() || []).map(n => String(n).replace(/\D/g, '')).filter(Boolean);
            const ownerDigits = ownerNums[0] || '';
            const ownerName   = (Array.isArray(database.getOwnerNames()) ? database.getOwnerNames()[0] : database.getOwnerNames()) || ownerDigits || 'N/A';

            // ── Read all live bot settings ─────────────────────────────────────

            let botMode = '🌐 Public';
            try { botMode = require('../../utils/botMode').getModeLabel(); } catch (_) {}

            let _pres = { pm: 'off', group: 'off' };
            try { _pres = require('../../utils/presenceSettings').getModes(); } catch (_) {}
            const _presMap = { typing: '⌨️ typing', recording: '🎙️ recording', recordtype: '🎙️⌨️ record+type', off: 'off' };
            const _presLabel = (m) => _presMap[m] || m;

            const autoReadMode   = database.getBotSetting('autoReadMode')   || 'off';
            const autoReact      = database.getBotSetting('autoReact')      || false;
            const autoReactMode  = database.getBotSetting('autoReactMode')  || 'bot';
            const alwaysOnline   = database.getBotSetting('alwaysOnline')   || false;
            const autoBio          = database.getBotSetting('autoBio') || false;
            const autoDownloadStatus = database.getAutoDownloadStatusSettings();
            const autoDownload     = autoDownloadStatus.enabled;
            const menuSettings     = database.getMenuSettings();
            const menuImage      = database.getMenuImageSettings();
            const menuStyle      = menuSettings.menuStyle;
            const fontStyle      = database.getBotSetting('fontStyle')      || 'normal';

            // Read receipts
            const readReceiptsVal = database.getBotSetting('readReceipts') || 'off';
            const rrLabel = { off: '🔵 off (blue ticks)', on: '⚪ on (grey ticks)', contacts: '👥 contacts only' }[readReceiptsVal] || readReceiptsVal;

            // Status automations
            const s          = database.loadSettings ? database.loadSettings() : {};
            const asvEnabled = s.enabled   ?? database.getBotSetting('autoStatusView')        ?? false;
            const asvReact   = s.react     ?? database.getBotSetting('autoStatusReact')       ?? false;
            const asvEmoji   = s.emoji     ?? database.getBotSetting('autoStatusEmoji')       ?? '💙';
            const asvPool    = s.emojiPool ?? database.getBotSetting('autoStatusEmojiPool')   ?? [];
            const asvRandom  = s.randomEmoji ?? database.getBotSetting('autoStatusRandomEmoji') ?? false;

            const emojiDisplay = asvRandom && asvPool.length
                ? `random pool: ${asvPool.join(' ')}`
                : asvEmoji;

            // Bot protections
            const antibug       = database.getBotSetting('antibug')       || false;
            const antibugAction = database.getBotSetting('antibugAction') || 'delete';

            // These anti-feature values are authoritative SQLite bot settings.
            // There is intentionally no config.js or data/*.json fallback.
            const antideleteMode = database.getAntideleteMode();
            const antieditMode   = database.getAntieditMode();
            const antidelStOn    = database.isAntideleteStatusEnabled();

            const anticallOn     = database.getBotSetting('anticall')      || false;
            const anticallAction = database.getBotSetting('anticallAction') || 'decline';

            // ── Build bot settings fields ──────────────────────────────────────

            const fields = [
                { label: 'prefix', value: String(p) },
                { label: 'owner', value: ownerName },
                { label: 'timezone', value: database.getTimeZone() },
                { label: 'botname', value: getBotNameSync() },
                { label: 'botmode', value: botMode },
                { label: 'alwaysonline', value: flag(alwaysOnline) },
                { label: 'presence (pm)', value: _presLabel(_pres.pm) },
                { label: 'presence (group)', value: _presLabel(_pres.group) },
                { label: 'readreceipts', value: rrLabel },
                { label: 'autoread', value: autoReadMode },
                { label: 'autoreact', value: `${flag(autoReact)}${autoReact ? ` — ${autoReactMode}` : ''}` },
                { label: 'autobio', value: flag(autoBio) },
                { label: 'autodownload', value: `${flag(autoDownload)}${autoDownload ? ` — ${autoDownloadStatus.mode}` : ''}` },
                { label: 'autostatusview', value: flag(asvEnabled) },
                { label: 'autostatusreact', value: flag(asvReact) },
                { label: 'autostatusemoji', value: emojiDisplay },
                { label: 'antideletestatus', value: flag(antidelStOn) },
                { label: 'antibug', value: `${flag(antibug)}${antibug ? ` — ${antibugAction}` : ''}` },
                { label: 'antidelete', value: antideleteMode },
                { label: 'antiedit', value: antieditMode },
                { label: 'anticall', value: `${flag(anticallOn)}${anticallOn ? ` — ${anticallAction}` : ''}` },
                { label: 'menustyle', value: menuStyle },
                { label: 'menumemory', value: flag(menuSettings.showMemory) },
                { label: 'menuuptime', value: flag(menuSettings.showUptime) },
                { label: 'menucommands', value: flag(menuSettings.showPluginCount) },
                { label: 'menuprogress', value: flag(menuSettings.showProgressBar) },
                { label: 'menuimage', value: menuImage.custom ? 'custom (SQLite)' : 'bundled default' },
                { label: 'fontstyle', value: fontStyle },
            ];
            if (ownerDigits) fields.push({ label: 'contact owner', value: `https://wa.me/${ownerDigits}` });

            // ── Group settings (only when run in a group) — yellow diamonds ───

            if (isGroup) {
                let groupName = 'This Group';
                try {
                    const meta = await sock.groupMetadata(chatId);
                    groupName  = meta?.subject || 'This Group';
                } catch (_) {}

                const gs  = database.getGroupSettings(chatId);
                const antiTagAdmins = database.getAntiTagAdminsSettings(chatId);
                const antiAll = database.isAntiAllEnabled(chatId);
                const act = (key) => gs[key] ? ` — ${gs[key]}` : '';

                fields.push({ label: 'group', value: groupName });
                fields.push({ label: 'antilink', value: `${flag(gs.antilink)}${act('antilinkAction')}` });
                fields.push({ label: 'antitag', value: `${flag(gs.antitag)}${act('antitagAction')}` });
                fields.push({ label: 'antitagadmins', value: `${flag(antiTagAdmins.enabled)}${antiTagAdmins.enabled ? ` — ${antiTagAdmins.action}` : ''}` });
                fields.push({ label: 'antiimage', value: `${flag(gs.antiimage)}${act('antiimageAction')}` });
                fields.push({ label: 'antisticker', value: `${flag(gs.antisticker)}${act('antistickerAction')}` });
                fields.push({ label: 'antiaudio', value: `${flag(gs.antiaudio)}${act('antiaudioAction')}` });
                fields.push({ label: 'antigif', value: `${flag(gs.antigif)}${act('antigifAction')}` });
                fields.push({ label: 'anticontact', value: `${flag(gs.anticontact)}${act('anticontactAction')}` });
                fields.push({ label: 'antibadword', value: `${flag(gs.antibadword)}${act('antibadwordAction')}` });
                fields.push({ label: 'antiviewonce', value: flag(gs.antiviewonce) });
                fields.push({ label: 'antiforward', value: flag(gs.antiforward) });
                fields.push({ label: 'antibot', value: flag(gs.antibot) });
                fields.push({ label: 'antiall', value: flag(antiAll) });
                fields.push({ label: 'antivideo', value: flag(gs.antivideo) });
                fields.push({ label: 'antidemote', value: flag(gs.antidemote) });
                fields.push({ label: 'antipromote', value: flag(gs.antipromote) });
                fields.push({ label: 'antikickall', value: flag(gs.antikickall) });
                fields.push({ label: 'antigroupmention', value: `${flag(gs.antigroupmention)}${act('antigroupmentionAction')}` });
                fields.push({ label: 'antigroupstatus', value: `${flag(gs.antigroupstatus)}${act('antigroupstatusAction')}` });
                fields.push({ label: 'antispam', value: `${flag(gs.antiSpam)}${gs.antiSpam ? ` — ${gs.antiSpamLimit || 5} msgs/${gs.antiSpamWindow || 5}s → ${gs.antiSpamAction || 'delete'}` : ''}` });
                fields.push({ label: 'welcome', value: flag(gs.welcome) });
                fields.push({ label: 'goodbye', value: flag(gs.goodbye) });
                fields.push({ label: 'chatbot', value: flag(gs.chatbot) });
                fields.push({ label: 'autosticker', value: flag(gs.autosticker) });
                fields.push({ label: 'nsfw', value: flag(gs.nsfw) });
            }

            await sock.sendMessage(chatId, {
                text: stylishMessage('Current Bot Settings', fields, '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*'),
            }, { quoted: msg });

        } catch (error) {
            console.error('getsettings error:', error);
            await sock.sendMessage(chatId, { text: stylishMessage('Error', [
                { label: 'Message', value: error.message },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
        }
    }
};
