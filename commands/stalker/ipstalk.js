const APIs = require('../../utils/api');
const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');

const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
  name: 'ipstalk',
  aliases: ['ipinfo2', 'iplookup', 'iptrack'],
  description: 'Look up information about an IP address',
  category: 'Stalker Commands',

  async execute(sock, m, args, extra) {
    const jid = m.key.remoteJid;
    const prefix = database.getBotSetting('prefix') || '.';

    if (!args || !args[0]) {
      return sock.sendMessage(jid, {
        text: stylishMessage('🔍 IP Stalker', [
          { label: 'Command', value: `${prefix}ipstalk <IP address>` },
          { label: 'Usage', value: 'Look up IP address info' },
          { label: 'Example', value: `${prefix}ipstalk 41.90.70.195` }
        ], XD_FOOTER)
      }, { quoted: m });
    }

    const address = args[0].trim();
    await sock.sendMessage(jid, { react: { text: '🔍', key: m.key } });

    try {
      const d = await APIs.stalkIp(address);

      const fields = [
        { label: 'IP', value: address },
        { label: 'Country', value: d.country || 'N/A' },
        { label: 'Continent', value: d.continent || 'N/A' },
        { label: 'Country Code', value: d.countryCode || 'N/A' },
        { label: 'ASN', value: d.asn || 'N/A' },
        { label: 'ISP / AS Name', value: d.asName || 'N/A' },
        { label: 'AS Domain', value: d.asDomain || 'N/A' }
      ];
      if (d.continentCode) fields.push({ label: 'Continent Code', value: d.continentCode });

      await sock.sendMessage(jid, { text: stylishMessage('🌐 IP Address Info', fields, XD_FOOTER) }, { quoted: m });
      await sock.sendMessage(jid, { react: { text: '✅', key: m.key } });

    } catch (error) {
      console.error('❌ [IPSTALK] Error:', error.message);
      await sock.sendMessage(jid, { react: { text: '❌', key: m.key } });
      await sock.sendMessage(jid, {
        text: stylishMessage('🔍 IP Stalker', [
          { label: 'Error', value: `IP Stalk Failed — ${error.message}` },
          { label: 'Tip', value: 'Make sure the IP address is valid.' }
        ], XD_FOOTER)
      }, { quoted: m });
    }
  }
};
