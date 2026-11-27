const APIs = require('../../utils/api');
const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');

const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
  name: 'npmstalk',
  aliases: ['npminfo', 'npmlookup', 'pkgstalk'],
  description: 'Look up an NPM package',
  category: 'Stalker Commands',

  async execute(sock, m, args, extra) {
    const jid = m.key.remoteJid;
    const prefix = database.getBotSetting('prefix') || '.';

    if (!args || !args[0]) {
      return sock.sendMessage(jid, {
        text: stylishMessage('🔍 NPM Package Stalker', [
          { label: 'Command', value: `${prefix}npmstalk <package name>` },
          { label: 'Usage', value: 'Look up an NPM package' },
          { label: 'Example', value: `${prefix}npmstalk express` },
          { label: 'Example', value: `${prefix}npmstalk gifted-btns` }
        ], XD_FOOTER)
      }, { quoted: m });
    }

    const packagename = args.join(' ').trim();
    await sock.sendMessage(jid, { react: { text: '🔍', key: m.key } });

    try {
      const d = await APIs.stalkNpm(packagename);

      const name = d.name || packagename;
      const version = d.version || d['dist-tags']?.latest || 'N/A';
      const description = d.description || 'No description';
      const author = d.author?.name || d.author || 'N/A';
      const license = d.license || 'N/A';
      const homepage = d.homepage || `https://npmjs.com/package/${name}`;
      const downloads = d.downloads || d.weeklyDownloads || 'N/A';
      const keywords = Array.isArray(d.keywords) ? d.keywords.slice(0, 5).join(', ') : (d.keywords || 'N/A');
      const created = d.created || d.time?.created ? new Date(d.created || d.time.created).toLocaleDateString('en-GB', { timeZone: 'Asia/Karachi' }) : 'N/A';
      const modified = d.modified || d.time?.modified ? new Date(d.modified || d.time?.modified).toLocaleDateString('en-GB', { timeZone: 'Asia/Karachi' }) : 'N/A';

      const fields = [
        { label: 'Package', value: name },
        { label: 'Version', value: version },
        { label: 'Description', value: description },
        { label: 'Author', value: author },
        { label: 'License', value: license },
        { label: 'Keywords', value: keywords }
      ];
      if (downloads !== 'N/A') fields.push({ label: 'Downloads', value: downloads });
      fields.push(
        { label: 'Created', value: created },
        { label: 'Updated', value: modified },
        { label: 'Homepage', value: homepage }
      );

      await sock.sendMessage(jid, { text: stylishMessage('📦 NPM Package Info', fields, XD_FOOTER) }, { quoted: m });
      await sock.sendMessage(jid, { react: { text: '✅', key: m.key } });

    } catch (error) {
      console.error('❌ [NPMSTALK] Error:', error.message);
      await sock.sendMessage(jid, { react: { text: '❌', key: m.key } });
      await sock.sendMessage(jid, {
        text: stylishMessage('🔍 NPM Package Stalker', [
          { label: 'Error', value: `NPM Stalk Failed — ${error.message}` },
          { label: 'Tip', value: 'Check the package name and try again.' }
        ], XD_FOOTER)
      }, { quoted: m });
    }
  }
};
