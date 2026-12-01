const { loadCommands } = require('../../utils/commandLoader');
const { generateWAMessageFromContent } = require('@whiskeysockets/baileys');
const { sendButtons } = require('gifted-btns');
const { stylize, BOT_NAME, toPlainAscii } = require('../../lib/stylish');
const { getBotFooterSync, getBotNameSync } = require('../../lib/botIdentity');
const fs = require('fs');
const path = require('path');
const db = require('../../database');

const MENU_SETTINGS_FILE = path.join(__dirname, '../../data/menuSettings.json');

// ─── Fake Contact ───────────────────────────────────────

function createFakeContact(msg) {
    const botName = getBotNameSync() || '𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜';
    const participantId = msg.key.participant || msg.key.remoteJid || '0';
    const cleanId = String(participantId).split(':')[0].split('@')[0] || '0';

    return {
        key: {
            participants: "0@s.whatsapp.net",
            remoteJid: "0@s.whatsapp.net",
            fromMe: false,
            id: botName.replace(/[^A-Za-z0-9]/g, '') + Math.random().toString(36).substring(2, 12).toUpperCase()
        },
        message: {
            contactMessage: {
                displayName: botName,
                vcard: `BEGIN:VCARD\nVERSION:3.0\nN:Sy;Bot;;;\nFN:${botName}\nitem1.TEL;waid=${cleanId}:${cleanId}\nitem1.X-ABLabel:Phone\nEND:VCARD`
            }
        },
        participant: "0@s.whatsapp.net"
    };
}

// ─── Menu Style ─────────────────────────────────────────

function getMenuStyle() {
    try {
        const db = require('../../database');
        const stored = db.getMenuSettings ? db.getMenuSettings() : null;
        if (stored && stored.menuStyle) return String(stored.menuStyle);
    } catch {}

    try {
        const runtimeSettings = require('../../utils/settings');
        const fromStore = runtimeSettings.get('menuStyle');

        if (fromStore && fromStore !== '1') return fromStore;

        if (!fs.existsSync(MENU_SETTINGS_FILE)) return fromStore || '4';

        return JSON.parse(
            fs.readFileSync(MENU_SETTINGS_FILE, 'utf8')
        ).menuStyle || fromStore || '1';

    } catch {
        return '4';
    }
}

// ─── Category Order ─────────────────────────────────────

const CATEGORY_ORDER = [
    'general',
    'ai',
    'admin',
    'owner',
    'media',
    'sports',
    'fun',
    'utility',
    'anime',
    'textmaker',
];

// ─── Font Styles ────────────────────────────────────────

const toSansBold = (text) => {
    if (!text || typeof text !== 'string') return '';

    return text.toUpperCase().split('').map(ch => {
        const code = ch.charCodeAt(0);

        if (code >= 65 && code <= 90)
            return String.fromCodePoint(0x1D63C + (code - 65));

        if (code >= 48 && code <= 57)
            return String.fromCodePoint(0x1D7EC + (code - 48));

        return ch;
    }).join('');
};

const toMathBold = (text) => {
    if (!text || typeof text !== 'string') return '';

    return Array.from(text).map(ch => {
        const code = ch.codePointAt(0);

        if (code >= 65 && code <= 90)
            return String.fromCodePoint(0x1D400 + (code - 65));

        if (code >= 97 && code <= 122)
            return String.fromCodePoint(0x1D41A + (code - 97));

        if (code >= 48 && code <= 57)
            return String.fromCodePoint(0x1D7CE + (code - 48));

        return ch;
    }).join('');
};

// ─── Category Formatter ─────────────────────────────────

const formatCategory = (category, cmds) => {
    if (!cmds || cmds.length === 0) return '';

    const title = `╭━━〔 ✦ ${stylize(category.toUpperCase())} 〕`;

    const body = cmds.map((cmd, i) => {
        const last = i === cmds.length - 1;

        return `${last ? '╰' : '┃'}  ◈ ${stylize(cmd.name)}`;
    }).join('\n');

    return `${title}\n${body}`;
};

// ─── Build Complete Menu ─────────────────────────────────

function buildMenuText(categories, totalCount) {

    const rawBot = getBotNameSync() || 'DRAXEN MINI';

    const bot = toMathBold(toPlainAscii(rawBot));

    const ownerName = (
        Array.isArray(db.getOwnerNames())
            ? db.getOwnerNames()[0]
            : db.getOwnerNames()
    ) || 'DRAXEN MINI';

    const { getMode } = require('../../utils/botMode');

    const mode = getMode() || 'public';

    const header = `
╭━━━━━━━━━━━━━━━━━━━━━━━━━━╮
┃
┃       ✦ ${bot} ✦
┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃       BOT INFORMATION
┣━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃
┃  ◈ BOT NAME : ${bot}
┃
┃  ◈ COMMANDS : ${toSansBold(String(totalCount))}+
┃
┃  ◈ PLATFORM : LINUX
┃
┃  ◈ OWNER    : ${stylize(ownerName)}
┃
┃  ◈ MODE     : ${toSansBold(mode)}
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯
`;

    const allCategoryKeys = Object.keys(categories)
        .filter(k => categories[k]?.length > 0);

    const ordered = [
        ...CATEGORY_ORDER.filter(k => allCategoryKeys.includes(k)),
        ...allCategoryKeys
            .filter(k => !CATEGORY_ORDER.includes(k))
            .sort(),
    ];

    const sections = [];

    for (const key of ordered) {
        const section = formatCategory(key, categories[key]);

        if (section) sections.push(section);
    }

    return `${header}\n${sections.join('\n\n')}\n\n${getBotFooterSync()}`;
}

// ─── Menu Thumbnail ─────────────────────────────────────

function getThumbnail() {

    // 1. SQLite custom image

    try {
        const db = require('../../database');

        const menuImage = db.getMenuImageSettings
            ? db.getMenuImageSettings()
            : null;

        if (menuImage && menuImage.custom && menuImage.imageData) {

            let b64 = String(menuImage.imageData).trim();

            if (b64.startsWith('data:'))
                b64 = b64.slice(b64.indexOf(',') + 1);

            const buf = Buffer.from(b64, 'base64');

            if (buf && buf.length) return buf;
        }

    } catch (_) {}

    // 2. Legacy custom image

    const customPath = path.join(
        __dirname,
        '../../data/custom_menu.jpg'
    );

    if (fs.existsSync(customPath)) {
        try {
            return fs.readFileSync(customPath);
        } catch {}
    }

    // 3. Default menu images

    const defaults = [
        path.join(__dirname, '../../assets/menu1.jpg'),
        path.join(__dirname, '../../utils/menu2.jpg'),
        path.join(__dirname, '../../utils/menu3.jpg'),
        path.join(__dirname, '../../utils/menu4.jpg'),
        path.join(__dirname, '../../utils/menu5.jpg'),
    ];

    const available = defaults.filter(p => {
        try {
            return fs.existsSync(p);
        } catch {
            return false;
        }
    });

    if (!available.length) return null;

    const picked = available[
        Math.floor(Math.random() * available.length)
    ];

    try {
        return fs.readFileSync(picked);
    } catch {
        return null;
    }
}

// ─── Menu Command ───────────────────────────────────────

module.exports = {
    name: 'menu',
    aliases: ['menulist', 'fullmenu'],
    category: 'general',
    description: 'Show all available commands',
    usage: '.menu',

    async execute(sock, msg, args, extra) {

        try {

            const commands = loadCommands();

            const categories = {};

            let uniqueCount = 0;

            commands.forEach((cmd, name) => {

                if (cmd.name === name) {

                    if (!categories[cmd.category])
                        categories[cmd.category] = [];

                    categories[cmd.category].push(cmd);

                    uniqueCount++;
                }
            });

            const menustyle = getMenuStyle();

            const fakeQuoted = createFakeContact(msg);

            // Loading message

            const loadingMsg = await sock.sendMessage(
                extra.from,
                {
                    text: '⏳ Loading DRAXEN MINI menu...'
                },
                {
                    quoted: fakeQuoted
                }
            );

            const markDone = () => sock.sendMessage(
                extra.from,
                {
                    text: `_${getBotNameSync()} menu loaded._`,
                    edit: loadingMsg.key
                }
            ).catch(() => {});

            // Generate menu

            const menulist = buildMenuText(
                categories,
                uniqueCount
            );

            const tylorkids = getThumbnail();

            const botname = getBotNameSync() || 'DRAXEN MINI';

            const ownername = (
                Array.isArray(db.getOwnerNames())
                    ? db.getOwnerNames()[0]
                    : db.getOwnerNames()
            ) || 'Bot Owner';

            const plink = db.SOCIAL?.github || 'https://github.com';

            const chatId = extra.from;

            const fullMenu = menulist;

            const supreme = `Powered by ${ownername}`;

            // ─── STYLE 1 ────────────────────────────────

            if (menustyle === '1') {

                await sock.sendMessage(chatId, {

                    document: {
                        url: "https://i.ibb.co/2W0H9Jq/avatar-contact.png"
                    },

                    caption: fullMenu,

                    mimetype: "application/zip",

                    fileName: `${botname}.zip`,

                    fileLength: "9999999",

                    contextInfo: {

                        mentionedJid: [extra.sender],

                        externalAdReply: {

                            showAdAttribution: false,

                            title: botname,

                            body: ownername,

                            thumbnail: tylorkids,

                            sourceUrl: plink,

                            mediaType: 1,

                            renderLargerThumbnail: true,
                        },
                    },

                }, {
                    quoted: fakeQuoted
                });

                await markDone();

            }

            // ─── STYLE 2 ────────────────────────────────

            else if (menustyle === '2') {

                await sock.sendMessage(chatId, {

                    text: fullMenu,

                    footer: supreme,

                    mentions: [extra.sender],

                }, {
                    quoted: fakeQuoted
                });

                await markDone();

            }

            // ─── STYLE 3 ────────────────────────────────

            else if (menustyle === '3') {

                const prefix = db.getBotSetting('prefix') || '.';

                const repoUrl = db.SOCIAL?.github || 'https://github.com';

                await sendButtons(sock, chatId, {

                    image: tylorkids
                        ? {
                            buffer: tylorkids,
                            mimetype: 'image/jpeg'
                        }
                        : undefined,

                    text: fullMenu,

                    footer: supreme,

                    mentions: [extra.sender],

                    contextInfo: {

                        externalAdReply: {

                            showAdAttribution: false,

                            title: botname,

                            body: ownername,

                            thumbnail: tylorkids,

                            sourceUrl: repoUrl,

                            mediaType: 1,

                            renderLargerThumbnail: true,
                        },
                    },

                    buttons: [

                        {
                            name: 'cta_url',

                            buttonParamsJson: JSON.stringify({

                                display_text: '🔗 𝙾𝙿𝙴𝙽 𝚁𝙴𝙿𝙾',

                                url: repoUrl,

                            }),
                        },

                        {
                            id: `${prefix}ping`,

                            text: '📍 𝙿𝙸𝙽𝙶',
                        },

                    ],

                }, {
                    quoted: fakeQuoted
                });

                await markDone();

            }

            // ─── STYLE 4 ────────────────────────────────

            else if (menustyle === '4') {

                await sock.sendMessage(chatId, {

                    image: tylorkids || {
                        url: "https://i.ibb.co/2W0H9Jq/avatar-contact.png"
                    },

                    caption: fullMenu,

                    mentions: [extra.sender],

                }, {
                    quoted: fakeQuoted
                });

                await markDone();

            }

            // ─── STYLE 5 ────────────────────────────────

            else if (menustyle === '5') {

                try {

                    let massage = generateWAMessageFromContent(
                        chatId,
                        {
                            viewOnceMessage: {
                                message: {
                                    interactiveMessage: {

                                        body: {
                                            text: null
                                        },

                                        footer: {
                                            text: fullMenu
                                        },

                                        nativeFlowMessage: {
                                            buttons: [
                                                {
                                                    text: null
                                                }
                                            ]
                                        },
                                    },
                                },
                            },
                        },
                        {
                            quoted: fakeQuoted,
                            userJid: sock.user?.id
                        }
                    );

                    await sock.relayMessage(
                        chatId,
                        massage.message,
                        {
                            messageId: massage.key.id
                        }
                    );

                    await markDone();

                } catch {

                    await sock.sendMessage(chatId, {

                        text: fullMenu,

                        mentions: [extra.sender]

                    }, {
                        quoted: fakeQuoted
                    });

                    await markDone();
                }

            }

            // ─── STYLE 6 ────────────────────────────────

            else if (menustyle === '6') {

                try {

                    const message = generateWAMessageFromContent(
                        chatId,
                        {
                            requestPaymentMessage: {

                                currencyCodeIso4217: 'USD',

                                requestFrom: '0@s.whatsapp.net',

                                amount1000: '1',

                                noteMessage: {

                                    extendedTextMessage: {

                                        text: fullMenu,

                                        contextInfo: {

                                            mentionedJid: [extra.sender],

                                            externalAdReply: {
                                                showAdAttribution: false
                                            },
                                        },
                                    },
                                },
                            },
                        },
                        {
                            quoted: fakeQuoted,
                            userJid: sock.user?.id
                        }
                    );

                    await sock.relayMessage(
                        chatId,
                        message.message,
                        {
                            messageId: message.key.id
                        }
                    );

                    await markDone();

                } catch {

                    await sock.sendMessage(chatId, {

                        text: fullMenu,

                        mentions: [extra.sender]

                    }, {
                        quoted: fakeQuoted
                    });

                    await markDone();
                }

            }

            // ─── DEFAULT STYLE ─────────────────────────

            else {

                await sock.sendMessage(chatId, {

                    text: fullMenu,

                    mentions: [extra.sender],

                }, {
                    quoted: fakeQuoted
                });

                await markDone();
            }

        } catch (error) {

            console.error('Menu error:', error);

            await extra.reply(`❌ Error: ${error.message}`);
        }
    }
};