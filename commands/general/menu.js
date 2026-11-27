const { loadCommands } = require('../../utils/commandLoader');
const { generateWAMessageFromContent } = require('@whiskeysockets/baileys');
const { sendButtons } = require('gifted-btns');
const { stylize, BOT_NAME, toPlainAscii } = require('../../lib/stylish');
const { getBotFooterSync, getBotNameSync} = require('../../lib/botIdentity');
const fs = require('fs');
const path = require('path');
const db = require('../../database');

const MENU_SETTINGS_FILE = path.join(__dirname, '../../data/menuSettings.json');

// Create fake contact for enhanced replies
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

function getMenuStyle() {
  // SQLite is the source of truth — .setmenu writes there via database.js.
  // The runtime store and data/menuSettings.json are legacy fallbacks kept
  // so existing deployments do not lose their style on upgrade.
  try {
    const db = require('../../database');
    const stored = db.getMenuSettings ? db.getMenuSettings() : null;
    if (stored && stored.menuStyle) return String(stored.menuStyle);
  } catch { /* fall through to the legacy sources below */ }

  try {
    const runtimeSettings = require('../../utils/settings');
    const fromStore = runtimeSettings.get('menuStyle');
    if (fromStore && fromStore !== '1') return fromStore;
    if (!fs.existsSync(MENU_SETTINGS_FILE)) return fromStore || '4';
    return JSON.parse(fs.readFileSync(MENU_SETTINGS_FILE, 'utf8')).menuStyle || fromStore || '1';
  } catch {
    return '4';
  }
}

const CATEGORY_ORDER = [
  'general', 'ai', 'admin', 'owner', 'media',
  'sports', 'fun', 'utility', 'anime', 'textmaker',
];

// ─── 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜 menu format ─────────────────────────────
// Same shape as 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜 plugins/menu.js (auto-menu): a compact
// header box (bot name / commands+ / LINUX / owner / mode), then one
// stylish box per category with one command per line, and the
// per-number footer at the end. No stats (no prefix/speed/uptime/
// version/usage/RAM) — Falcon's menu has none of those. Digits pass
// through unstylised (stylize), exactly like Falcon's toSmallCaps.
const toSansBold = (text) => {
  if (!text || typeof text !== 'string') return '';
  return text.toUpperCase().split('').map(ch => {
    const code = ch.charCodeAt(0);
    if (code >= 65 && code <= 90) return String.fromCodePoint(0x1D63C + (code - 65));
    if (code >= 48 && code <= 57) return String.fromCodePoint(0x1D7EC + (code - 48));
    return ch;
  }).join('');
};

// Mathematical bold (the header brand font: BOT_NAME is '𝗗𝗥𝗔𝗫𝗘𝗡-𝗠𝗜𝗡𝗜').
// A custom bot name renders in the same font; already-styled names are
// normalised to plain ASCII first so they re-style cleanly.
const toMathBold = (text) => {
  if (!text || typeof text !== 'string') return '';
  return Array.from(text).map(ch => {
    const code = ch.codePointAt(0);
    if (code >= 65 && code <= 90) return String.fromCodePoint(0x1D400 + (code - 65));
    if (code >= 97 && code <= 122) return String.fromCodePoint(0x1D41A + (code - 97));
    if (code >= 48 && code <= 57) return String.fromCodePoint(0x1D7CE + (code - 48));
    return ch;
  }).join('');
};

const formatCategory = (category, cmds) => {
  if (!cmds || cmds.length === 0) return '';
  const title = `╭─⧼ \`${stylize(category)}\` ⧽─┈≽`;
  const body = cmds.map((cmd, i) => {
    const name = stylize(cmd.name);
    const branch = (i === cmds.length - 1) ? '└' : '├';
    return `*│✾${branch}─⋄* *${name}*`;
  }).join('\n');
  return `${title}\n${body}\n╰──────────┈⊷`;
};

function buildMenuText(categories, totalCount) {
  const rawBot = getBotNameSync() || 'FALCON XD';
  const bot = rawBot === '𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜' ? BOT_NAME : toMathBold(toPlainAscii(rawBot));
  const ownerName = (Array.isArray(db.getOwnerNames()) ? db.getOwnerNames()[0] : db.getOwnerNames()) || '𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜';
  const { getMode } = require('../../utils/botMode');
  const mode = getMode() || 'public';

  const header = `*╭─═══════════════⊷❍*\n*┋ ʙᴏᴛ ɴᴀᴍᴇ: ${bot}*\n*┋ ᴄᴏᴍᴍᴀɴᴅs: ${toSansBold(String(totalCount))}+*\n*┋ ᴘʟᴀᴛғᴏʀᴍ: 𝙇𝙄𝙉𝙐𝙓*\n*┋ ᴏᴡɴᴇʀ : ${stylize(ownerName)}*\n*┋ ᴍᴏᴅᴇ: ${toSansBold(mode)}*\n*╰══════════════════⍟*`;

  const allCategoryKeys = Object.keys(categories).filter(k => categories[k]?.length > 0);
  const ordered = [
    ...CATEGORY_ORDER.filter(k => allCategoryKeys.includes(k)),
    ...allCategoryKeys.filter(k => !CATEGORY_ORDER.includes(k)).sort(),
  ];

  const sections = [];
  for (const key of ordered) {
    const section = formatCategory(key, categories[key]);
    if (section) sections.push(section);
  }

  return `${header}\n\n${sections.join('\n\n')}\n${getBotFooterSync()}`;
}

function getThumbnail() {
  // 1) Custom image stored in SQLite via .setmenuimage (source of truth)
  try {
    const db = require('../../database');
    const menuImage = db.getMenuImageSettings ? db.getMenuImageSettings() : null;
    if (menuImage && menuImage.custom && menuImage.imageData) {
      let b64 = String(menuImage.imageData).trim();
      if (b64.startsWith('data:')) b64 = b64.slice(b64.indexOf(',') + 1);
      const buf = Buffer.from(b64, 'base64');
      if (buf && buf.length) return buf;
    }
  } catch (_) { /* fall through to defaults */ }

  // 2) Legacy file-based custom image
  const customPath = path.join(__dirname, '../../data/custom_menu.jpg');
  if (fs.existsSync(customPath)) {
    try { return fs.readFileSync(customPath); } catch {}
  }

  // 3) Bundled default images
  const defaults = [
    path.join(__dirname, '../../assets/menu1.jpg'),
    path.join(__dirname, '../../utils/menu2.jpg'),
    path.join(__dirname, '../../utils/menu3.jpg'),
    path.join(__dirname, '../../utils/menu4.jpg'),
    path.join(__dirname, '../../utils/menu5.jpg'),
  ];
  const available = defaults.filter(p => { try { return fs.existsSync(p); } catch { return false; } });
  if (!available.length) return null;
  const picked = available[Math.floor(Math.random() * available.length)];
  try { return fs.readFileSync(picked); } catch { return null; }
}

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
          if (!categories[cmd.category]) categories[cmd.category] = [];
          categories[cmd.category].push(cmd);
          uniqueCount++;
        }
      });

      const menustyle = getMenuStyle();
      const fakeQuoted = createFakeContact(msg);

      // ── Loading message ─────────────────────────────────────────────────
      const loadingMsg = await sock.sendMessage(extra.from, {
        text: '⏳ Loading....'
      }, { quoted: fakeQuoted });

      const markDone = () => sock.sendMessage(extra.from, {
        text: `_${getBotNameSync()}..._`,
        edit: loadingMsg.key
      }).catch(() => {});

      const menulist = buildMenuText(categories, uniqueCount);
      const tylorkids = getThumbnail();
      const botname = getBotNameSync() || '𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜';
      const ownername = (Array.isArray(db.getOwnerNames()) ? db.getOwnerNames()[0] : db.getOwnerNames()) || 'Bot Owner';
      const plink = db.SOCIAL?.github || 'https://github.com';
      const chatId = extra.from;
      const fullMenu = menulist;
      const supreme = `Powered by ${ownername}`;

      if (menustyle === '1') {
        await sock.sendMessage(chatId, {
          document: { url: "https://i.ibb.co/2W0H9Jq/avatar-contact.png" },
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
        }, { quoted: fakeQuoted });
        await markDone();

      } else if (menustyle === '2') {
        // ── Text only, no buttons ──────────────────────────────────────
        await sock.sendMessage(chatId, {
          text: fullMenu,
          footer: supreme,
          mentions: [extra.sender],
        }, { quoted: fakeQuoted });
        await markDone();

      } else if (menustyle === '3') {
        // ── Text + contextInfo + cta_url (Open Repo) + ping button ─────
        const prefix  = db.getBotSetting('prefix') || '.';
        const repoUrl = db.SOCIAL?.github || 'https://github.com';

        await sendButtons(sock, chatId, {
          image: tylorkids ? { buffer: tylorkids, mimetype: 'image/jpeg' } : undefined,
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
              id:   `${prefix}ping`,
              text: '📍 𝙿𝙸𝙽𝙶',
            },
          ],
        }, { quoted: fakeQuoted });
        await markDone();

      } else if (menustyle === '4') {
        await sock.sendMessage(chatId, {
          image: tylorkids || { url: "https://i.ibb.co/2W0H9Jq/avatar-contact.png" },
          caption: fullMenu,
          mentions: [extra.sender],
        }, { quoted: fakeQuoted });
        await markDone();

      } else if (menustyle === '5') {
        try {
          let massage = generateWAMessageFromContent(chatId, {
            viewOnceMessage: {
              message: {
                interactiveMessage: {
                  body: { text: null },
                  footer: { text: fullMenu },
                  nativeFlowMessage: { buttons: [{ text: null }] },
                },
              },
            },
          }, { quoted: fakeQuoted, userJid: sock.user?.id });
          await sock.relayMessage(chatId, massage.message, { messageId: massage.key.id });
          await markDone();
        } catch {
          await sock.sendMessage(chatId, { text: fullMenu, mentions: [extra.sender] }, { quoted: fakeQuoted });
          await markDone();
        }

      } else if (menustyle === '6') {
        try {
          const message = generateWAMessageFromContent(chatId, {
            requestPaymentMessage: {
              currencyCodeIso4217: 'USD',
              requestFrom: '0@s.whatsapp.net',
              amount1000: '1',
              noteMessage: {
                extendedTextMessage: {
                  text: fullMenu,
                  contextInfo: {
                    mentionedJid: [extra.sender],
                    externalAdReply: { showAdAttribution: false },
                  },
                },
              },
            },
          }, { quoted: fakeQuoted, userJid: sock.user?.id });

          await sock.relayMessage(chatId, message.message, { messageId: message.key.id });
          await markDone();
        } catch {
          await sock.sendMessage(chatId, { text: fullMenu, mentions: [extra.sender] }, { quoted: fakeQuoted });
          await markDone();
        }

      } else {
        await sock.sendMessage(chatId, {
          text: fullMenu,
          mentions: [extra.sender],
        }, { quoted: fakeQuoted });
        await markDone();
      }

    } catch (error) {
      console.error('Menu error:', error);
      await extra.reply(`❌ Error: ${error.message}`);
    }
  }
};
