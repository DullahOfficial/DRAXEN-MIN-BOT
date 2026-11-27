'use strict';
const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';


module.exports = {
  name: 'anticallmsg',
  aliases: ['acmsg', 'anticall-message'],
  category: 'owner',
  ownerOnly: true,
  description: 'Manage anti-call auto-reply messages',
  usage: '.anticallmsg <set|view|reset|off|presets|preset|test>',

  async execute(sock, msg, args, extra) {
    const subcommand = args[0]?.toLowerCase().trim();

    if (!subcommand) {
      return await sock.sendMessage(extra.from, { text: stylishMessage('Anticallmsg', [{ label: 'Message', value: '📵 *Anti-Call Message Manager*\n\n' +
        '`.anticallmsg set <text>` - Set custom message\n' +
        '`.anticallmsg view` - View current message\n' +
        '`.anticallmsg reset` - Use default message\n' +
        '`.anticallmsg off` - Disable message sending\n' +
        '`.anticallmsg presets` - Show preset messages\n' +
        '`.anticallmsg preset <id>` - Use a preset\n' +
        '`.anticallmsg test` - Send test message\n\n' +
        '_Example: `.anticallmsg set Sorry, I don\'t take calls!`_\n' +
        '_Aliases: `.acmsg`, `.am`_' }], XD_FOOTER) }, { quoted: msg });
    }


    switch (subcommand) {
      case 'set':
        return handleSet(sock, msg, args, extra);
      case 'view':
        return handleView(sock, msg, extra);
      case 'reset':
        return handleReset(sock, msg, extra);
      case 'off':
        return handleOff(sock, msg, extra);
      case 'presets':
        return handlePresets(sock, msg, extra);
      case 'preset':
        return handlePreset(sock, msg, args, extra);
      case 'test':
        return handleTest(sock, msg, extra);
      default:
        return await sock.sendMessage(extra.from, { text: stylishMessage('Anticallmsg', [{ label: 'Error', value: '❌ Unknown subcommand. Use `.anticallmsg` for help.' }], XD_FOOTER) }, { quoted: msg });
    }
  }
};

// Handle: .anticallmsg set <text>
async function handleSet(sock, msg, args, extra) {
  const customMessage = args.slice(1).join(' ').trim();

  if (!customMessage) {
    return await sock.sendMessage(extra.from, { text: stylishMessage('Anticallmsg', [{ label: 'Error', value: '❌ Please provide a message.\n\nExample: `.anticallmsg set Sorry, I don\'t accept calls!`' }], XD_FOOTER) }, { quoted: msg });
  }

  if (customMessage.length > 500) {
    return await sock.sendMessage(extra.from, { text: stylishMessage('Anticallmsg', [{ label: 'Error', value: '❌ Message is too long. Maximum 500 characters.' }], XD_FOOTER) }, { quoted: msg });
  }

  try {
    const database = require('../../database');
    database.setBotSetting('anticallMessage', customMessage);
    database.setBotSetting('anticallNotify', true);

    return await sock.sendMessage(extra.from, { text: stylishMessage('Anticallmsg', [{ label: 'Status', value: `✅ *Custom message set!*\n\n"${customMessage}"` }], XD_FOOTER) }, { quoted: msg });
  } catch (err) {
    console.error('[anticallmsg set]', err.message);
    return await sock.sendMessage(extra.from, { text: stylishMessage('Anticallmsg', [{ label: 'Error', value: '❌ Failed to update message.' }], XD_FOOTER) }, { quoted: msg });
  }
}

// Handle: .anticallmsg view
async function handleView(sock, msg, extra) {
  const currentMessage = database.getDefaultGroupSettings().anticallMessage;
  const isNotifyEnabled = database.getDefaultGroupSettings().anticallNotify;

  if (!isNotifyEnabled) {
    return await sock.sendMessage(extra.from, { text: stylishMessage('Anticallmsg', [{ label: 'Message', value: '📵 *Message sending is disabled.*\n\nUse `.anticallmsg reset` to enable.' }], XD_FOOTER) }, { quoted: msg });
  }

  if (currentMessage) {
    return await sock.sendMessage(extra.from, { text: stylishMessage('Anticallmsg', [{ label: 'Message', value: `📝 *Current Custom Message:*\n\n"${currentMessage}"` }], XD_FOOTER) }, { quoted: msg });
  }

  const defaultPreset = database.ANTICALL_PRESETS[0];
  return await sock.sendMessage(extra.from, { text: stylishMessage('Anticallmsg', [{ label: 'Message', value: `📝 *Current Message (Default Preset):*\n\n` +
    `${defaultPreset.emoji} "${defaultPreset.message}"` }], XD_FOOTER) }, { quoted: msg });
}

// Handle: .anticallmsg reset
async function handleReset(sock, msg, extra) {
  try {
    const database = require('../../database');
    database.setBotSetting('anticallMessage', database.BOT_SETTINGS_DEFAULTS.anticallMessage);
    database.setBotSetting('anticallNotify', database.BOT_SETTINGS_DEFAULTS.anticallNotify);

    return await sock.sendMessage(extra.from, { text: stylishMessage('Anticallmsg', [{ label: 'Status', value: '✅ *Message reset to default preset.*\n\n' +
      '📵 "Sorry, I don\'t accept WhatsApp calls. Please send a message."' }], XD_FOOTER) }, { quoted: msg });
  } catch (err) {
    console.error('[anticallmsg reset]', err.message);
    return await sock.sendMessage(extra.from, { text: stylishMessage('Anticallmsg', [{ label: 'Error', value: '❌ Failed to reset message.' }], XD_FOOTER) }, { quoted: msg });
  }
}

// Handle: .anticallmsg off
async function handleOff(sock, msg, extra) {
  try {
    const database = require('../../database');
    database.setBotSetting('anticallNotify', false);

    return await sock.sendMessage(extra.from, { text: stylishMessage('Anticallmsg', [{ label: 'Status', value: '✅ *Message sending disabled.*\n\n' +
      'Calls will be declined without sending a message.' }], XD_FOOTER) }, { quoted: msg });
  } catch (err) {
    console.error('[anticallmsg off]', err.message);
    return await sock.sendMessage(extra.from, { text: stylishMessage('Anticallmsg', [{ label: 'Error', value: '❌ Failed to update settings.' }], XD_FOOTER) }, { quoted: msg });
  }
}

// Handle: .anticallmsg presets
async function handlePresets(sock, msg, extra) {
  const presets = database.ANTICALL_PRESETS;

  let presetList = '📋 *Available Presets:*\n\n';
  presets.forEach((preset) => {
    presetList += `*${preset.id}.* ${preset.emoji} "${preset.message}"\n\n`;
  });

  presetList += '_Use: `.anticallmsg preset <id>`_\n_Example: `.anticallmsg preset 3`_';

  return await sock.sendMessage(extra.from, { text: stylishMessage('Anticallmsg', [{ label: 'Message', value: presetList }], XD_FOOTER) }, { quoted: msg });
}

// Handle: .anticallmsg preset <id>
async function handlePreset(sock, msg, args, extra) {
  const presetId = parseInt(args[1]);
  const presets = database.ANTICALL_PRESETS;

  if (!presetId || presetId < 1 || presetId > presets.length) {
    return await sock.sendMessage(extra.from, { text: stylishMessage('Anticallmsg', [{ label: 'Error', value: `❌ Invalid preset ID. Choose 1-${presets.length}.` }], XD_FOOTER) }, { quoted: msg });
  }

  const selectedPreset = presets.find((p) => p.id === presetId);

  try {
    const database = require('../../database');
    database.setBotSetting('anticallMessage', selectedPreset.message);
    database.setBotSetting('anticallNotify', true);

    return await sock.sendMessage(extra.from, { text: stylishMessage('Anticallmsg', [{ label: 'Status', value: `✅ *Preset #${presetId} activated!*\n\n` +
      `${selectedPreset.emoji} "${selectedPreset.message}"` }], XD_FOOTER) }, { quoted: msg });
  } catch (err) {
    console.error('[anticallmsg preset]', err.message);
    return await sock.sendMessage(extra.from, { text: stylishMessage('Anticallmsg', [{ label: 'Error', value: '❌ Failed to apply preset.' }], XD_FOOTER) }, { quoted: msg });
  }
}

// Handle: .anticallmsg test
async function handleTest(sock, msg, extra) {
  const currentMessage = database.getDefaultGroupSettings().anticallMessage;
  const isNotifyEnabled = database.getDefaultGroupSettings().anticallNotify;

  if (!isNotifyEnabled) {
    return await sock.sendMessage(extra.from, { text: stylishMessage('Anticallmsg', [{ label: 'Message', value: '📵 *Message sending is disabled.*\n\n' +
      'Enable it first with `.anticallmsg reset` or `.anticallmsg set`.' }], XD_FOOTER) }, { quoted: msg });
  }

  const testMessage = currentMessage || database.ANTICALL_PRESETS[0].message;

  try {
    await sock.sendMessage(msg.key.remoteJid, {
      text: stylishMessage('Anticallmsg', [{ label: 'Message', value: `🧪 *Test Message Preview:*\n\n"${testMessage}"` }], XD_FOOTER)});

    return await sock.sendMessage(extra.from, { text: stylishMessage('Anticallmsg', [{ label: 'Status', value: '✅ Test message sent! Check the chat above.' }], XD_FOOTER) }, { quoted: msg });
  } catch (err) {
    console.error('[anticallmsg test]', err.message);
    return await sock.sendMessage(extra.from, { text: stylishMessage('Anticallmsg', [{ label: 'Error', value: '❌ Failed to send test message.' }], XD_FOOTER) }, { quoted: msg });
  }
}
