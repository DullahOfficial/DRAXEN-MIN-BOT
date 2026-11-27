const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');

module.exports = {
  name: 'logomenu',
  aliases: ['logos', 'logohelp', 'logocmds', 'designmenu'],
  category: 'design',
  description: 'Show available logo design commands',
  usage: '.logomenu',

  async execute(sock, msg) {
    const jid = msg.key.remoteJid;
    const prefix = database.getBotSetting('prefix') || '.';
    const list = (cmds) => cmds.map((c) => `${prefix}${c}`).join('\n');
    const text = stylishMessage('Logo Design Menu', [
      { label: 'Premium Metals', value: list(['goldlogo', 'silverlogo', 'platinumlogo', 'chromelogo', 'diamondlogo', 'bronzelogo', 'steellogo', 'copperlogo', 'titaniumlogo']) },
      { label: 'Elemental Effects', value: list(['firelogo', 'icelogo', 'iceglowlogo', 'lightninglogo', 'rainbowlogo', 'sunlogo', 'moonlogo']) },
      { label: 'Mythical & Magical', value: list(['dragonlogo', 'phoenixlogo', 'wizardlogo', 'crystallogo', 'darkmagiclogo']) },
      { label: 'Dark & Gothic', value: list(['shadowlogo', 'smokelogo', 'bloodlogo']) },
      { label: 'Glow & Neon', value: list(['neonlogo', 'glowlogo', 'gradientlogo', 'matrixlogo', 'aqualogo']) },
      { label: 'How to Use', value: `Use ${prefix}<command> followed by your text.` },
    ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*');

    await sock.sendMessage(jid, { text }, { quoted: msg });
  },
};