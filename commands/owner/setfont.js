const { getCurrentFont, setCurrentFont, getFontList, FONTS, applyFont } = require('../../utils/fontConverter');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
  name: 'setfont',
  aliases: ['font', 'botfont'],
  category: 'owner',
  description: 'Set bot reply font style (20 styles). Does not affect links or @mentions.',
  usage: '.setfont <font name> or .setfont list',
  ownerOnly: true,

  async execute(sock, msg, args, extra) {
    try {
      const fonts = getFontList();

      if (!args.length || args[0].toLowerCase() === 'list') {
        const current = getCurrentFont();
        let text = `🖋️ *Bot Font Styles*\n━━━━━━━━━━━━━━━\n\n`;
        text += `Current: *${current}*\n\n`;
        fonts.forEach((name, i) => {
          const preview = applyFontPreview(name, 'Hello');
          const marker = name === current ? ' ✅' : '';
          text += `*${i + 1}.* ${name} — ${preview}${marker}\n`;
        });
        text += `\n━━━━━━━━━━━━━━━\nUsage: *${extra.prefix || '.'}setfont <name>*\nExample: *${extra.prefix || '.'}setfont gothic*\nUse *${extra.prefix || '.'}setfont normal* to reset.`;
        return extra.reply(text);
      }

      let fontName = args[0].toLowerCase();

      if (/^\d+$/.test(fontName)) {
        const idx = parseInt(fontName) - 1;
        if (idx >= 0 && idx < fonts.length) {
          fontName = fonts[idx];
        } else {
          return sock.sendMessage(extra.from, { text: stylishMessage('Set Font', [
          { label: 'Error', value: `Pick a number between 1 and ${fonts.length}.` }
        ], XD_FOOTER) }, { quoted: msg });
        }
      }

      if (!FONTS[fontName]) {
        return sock.sendMessage(extra.from, { text: stylishMessage('Set Font', [
        { label: 'Error', value: `Font "${fontName}" not found.` },
        { label: 'Tip', value: `Use ${extra.prefix || '.'}setfont list to see all available fonts.` }
      ], XD_FOOTER) }, { quoted: msg });
      }

      setCurrentFont(fontName);

      const preview = applyFontPreview(fontName, 'Bot font has been updated!');
      await sock.sendMessage(extra.from, { text: stylishMessage('Set Font', [
      { label: 'Status', value: `Font set to ${fontName}` },
      { label: 'Preview', value: preview }
    ], XD_FOOTER) }, { quoted: msg });

    } catch (error) {
      await sock.sendMessage(extra.from, { text: stylishMessage('Set Font', [
      { label: 'Error', value: error.message }
    ], XD_FOOTER) }, { quoted: msg });
    }
  }
};

function applyFontPreview(fontName, text) {
  if (fontName === 'normal' || !FONTS[fontName]) return text;
  const font = FONTS[fontName];
  const NORMAL_LOWER = 'abcdefghijklmnopqrstuvwxyz';
  const NORMAL_UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const NORMAL_DIGITS = '0123456789';
  let result = '';
  for (const ch of text) {
    const lIdx = NORMAL_LOWER.indexOf(ch);
    if (lIdx !== -1) { result += [...font.lower][lIdx] || ch; continue; }
    const uIdx = NORMAL_UPPER.indexOf(ch);
    if (uIdx !== -1) { result += [...font.upper][uIdx] || ch; continue; }
    const dIdx = NORMAL_DIGITS.indexOf(ch);
    if (dIdx !== -1) { result += [...font.digits][dIdx] || ch; continue; }
    result += ch;
  }
  return result;
}
