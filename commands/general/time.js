const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
  name: 'time',
  aliases: ['clock', 'date', 'now'],
  category: 'general',
  description: 'Show current date and time',
  usage: '.time or .time <timezone>',

  async execute(sock, msg, args, extra) {
    try {
      const tz = args.join(' ').trim() || 'Asia/Karachi';

      let valid = true;
      try {
        new Date().toLocaleString('en-US', { timeZone: tz });
      } catch {
        valid = false;
      }

      if (!valid) {
        return await sock.sendMessage(extra.from, { text: stylishMessage('Time', [{ label: 'Error', value: `❌ Invalid timezone: *${tz}*\n\nExample: *${database.getBotSetting('prefix')}time Africa/Nairobi*` }], XD_FOOTER) }, { quoted: msg });
      }

      const now = new Date();
      const time = now.toLocaleString('en-US', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
      const date = now.toLocaleString('en-US', { timeZone: tz, weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

      const hour = parseInt(now.toLocaleString('en-US', { timeZone: tz, hour: 'numeric', hour12: false }));
      let greeting, icon;
      if (hour >= 5 && hour < 12) { greeting = 'Good Morning'; icon = '🌅'; }
      else if (hour >= 12 && hour < 17) { greeting = 'Good Afternoon'; icon = '☀️'; }
      else if (hour >= 17 && hour < 21) { greeting = 'Good Evening'; icon = '🌇'; }
      else { greeting = 'Good Night'; icon = '🌙'; }

      const utcOffset = now.toLocaleString('en-US', { timeZone: tz, timeZoneName: 'longOffset' }).split(' ').pop();

      let text = `🕐 *Current Time*\n━━━━━━━━━━━━━━━\n\n`;
      text += `${icon} ${greeting}!\n\n`;
      text += `⏰ *Time:* ${time}\n`;
      text += `📅 *Date:* ${date}\n`;
      text += `🌍 *Timezone:* ${tz}\n`;
      text += `🔄 *UTC Offset:* ${utcOffset}\n`;
      text += `\n━━━━━━━━━━━━━━━`;

      await sock.sendMessage(extra.from, { text: stylishMessage('Time', [{ label: 'Message', value: text }], XD_FOOTER) }, { quoted: msg });
    } catch (error) {
      await sock.sendMessage(extra.from, { text: stylishMessage('Time', [{ label: 'Error', value: `❌ Error: ${error.message}` }], XD_FOOTER) }, { quoted: msg });
    }
  }
};
