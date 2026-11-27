/**
 * Set Timezone — persists via database/bot-settings.json
 */
const db = require('../../database');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

const COMMON_TIMEZONES = [
  'Africa/Nairobi', 'Africa/Lagos', 'Africa/Cairo', 'Africa/Johannesburg',
  'Asia/Kolkata', 'Asia/Dubai', 'Asia/Shanghai', 'Asia/Tokyo', 'Asia/Jakarta',
  'Asia/Singapore', 'Asia/Manila', 'Asia/Karachi', 'Asia/Dhaka',
  'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Europe/Moscow',
  'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles',
  'America/Sao_Paulo', 'Australia/Sydney', 'Pacific/Auckland'
];

module.exports = {
  name: 'settimezone',
  aliases: ['settz', 'timezone'],
  category: 'owner',
  description: 'Set bot timezone for time display',
  usage: '.settimezone <timezone>',
  ownerOnly: true,

  async execute(sock, msg, args, extra) {
    try {
      if (!args.length || args[0].toLowerCase() === 'list') {
        let text = `🌍 *Set Timezone*\n\n` +
          `🕐 Active now: *${db.getTimeZone()}* _(${db.getTimeZoneSource()})_\n` +
          `💾 Saved setting: *${db.getBotSetting('timezone') || 'not set'}*\n\n`;
        text += `*Common Timezones:*\n`;
        COMMON_TIMEZONES.forEach(tz => {
          const marker = tz === db.getBotSetting('timezone') ? ' ✅' : '';
          try {
            const time = new Date().toLocaleString('en-US', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: true });
            text += `• ${tz} — ${time}${marker}\n`;
          } catch {
            text += `• ${tz}${marker}\n`;
          }
        });
        text += `\nUsage: *${db.getBotSetting('prefix')}settimezone Asia/Kolkata*\nOr: *${db.getBotSetting('prefix')}settimezone auto* → detect from phone number`;
        return extra.reply(text);
      }

      const newTz = args.join(' ').trim();

      if (newTz.toLowerCase() === 'auto') {
        db.setBotSetting('timezone', 'auto');
        const tz = db.getTimeZone();
        const src = db.getTimeZoneSource();
        const how = src === 'auto:owner' ? '📱 owner number'
          : src === 'auto:paired' ? '📱 paired number'
          : src === 'env' ? '🌍 TIMEZONE env'
          : '📦 bot default';
        return sock.sendMessage(extra.from, { text: stylishMessage('Set Timezone', [
          { label: 'Mode', value: 'AUTO' },
          { label: 'Detected', value: `${tz} — from ${how}` },
          { label: 'Note', value: 'Times follow the phone number\'s country (owner number first, then the paired number).' },
          { label: 'Tip', value: 'Change your number with .setownernumber — the timezone follows instantly, no restart. Lock a fixed zone anytime with .settimezone <zone>.' }
        ], XD_FOOTER) }, { quoted: msg });
      }

      try {
        new Date().toLocaleString('en-US', { timeZone: newTz });
      } catch {
        return sock.sendMessage(extra.from, { text: stylishMessage('Set Timezone', [
        { label: 'Error', value: `Invalid timezone: ${newTz}` },
        { label: 'Tip', value: `Use ${db.getBotSetting('prefix')}settimezone list to see valid options.` }
      ], XD_FOOTER) }, { quoted: msg });
      }

      // Persist to database and update runtime config
      db.setBotSetting('timezone', newTz);

      const now = new Date().toLocaleString('en-US', { timeZone: newTz, dateStyle: 'full', timeStyle: 'long' });
      await sock.sendMessage(extra.from, { text: stylishMessage('Set Timezone', [
      { label: 'Status', value: `Timezone set to: ${newTz}` },
      { label: 'Current time', value: now }
    ], XD_FOOTER) }, { quoted: msg });
    } catch (error) {
      await sock.sendMessage(extra.from, { text: stylishMessage('Set Timezone', [
      { label: 'Error', value: error.message }
    ], XD_FOOTER) }, { quoted: msg });
    }
  }
};
