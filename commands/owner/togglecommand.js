/**
 * .disable / .enable — turn commands off and back on at runtime.
 * Persisted in SQLite bot_settings via utils/commandToggle, so the list
 * survives restarts. Owner and sudo always bypass the block (enforced in
 * handler.js), so you can never lock yourself out.
 */
'use strict';
const commandToggle = require('../../utils/commandToggle');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

function disabledField() {
  const list = commandToggle.getAll();
  return list.length
    ? { label: `Disabled commands (${list.length})`, value: list.join(', ') }
    : { label: 'Disabled commands', value: 'No commands are disabled.' };
}

const makeHandler = (turningOn) => async (sock, msg, args, extra) => {
  try {
    const raw = (args[0] || '').toLowerCase().replace(/^\.+/, '').trim();

    // No argument (or "list") → show the current list
    if (!raw || raw === 'list') {
      return sock.sendMessage(extra.from, { text: stylishMessage('Command Toggle', [
        disabledField(),
        { label: 'Usage', value: `.${turningOn ? 'enable' : 'disable'} <command>` },
        ...(turningOn ? [{ label: 'Re-enable all', value: '.enable all' }] : []),
        { label: 'Note', value: 'Owner & sudo can always use every command.' }
      ], XD_FOOTER) }, { quoted: msg });
    }

    if (turningOn && raw === 'all') {
      const n = commandToggle.enableAll();
      return sock.sendMessage(extra.from, { text: stylishMessage('Command Toggle', [
        { label: 'Status', value: n ? `Re-enabled ${n} command${n === 1 ? '' : 's'}.` : 'No commands were disabled.' }
      ], XD_FOOTER) }, { quoted: msg });
    }

    // Validate against the live command map when it is available
    const known = extra.commands ? extra.commands.get(raw) : null;
    if (extra.commands && !known) {
      return sock.sendMessage(extra.from, { text: stylishMessage('Command Toggle', [
      { label: 'Error', value: `No command named ${raw}.` },
      { label: 'Tip', value: 'Check the spelling (type .menu to see all commands).' }
    ], XD_FOOTER) }, { quoted: msg });
    }
    const canonical = String(known?.name || raw).toLowerCase();

    if (!turningOn && commandToggle.isProtected(canonical)) {
      return sock.sendMessage(extra.from, { text: stylishMessage('Command Toggle', [
      { label: 'Error', value: `${canonical} can't be disabled — you'd have no way to re-enable it from chat.` }
    ], XD_FOOTER) }, { quoted: msg });
    }

    if (turningOn) {
      const wasOff = commandToggle.isDisabled(canonical);
      commandToggle.enable(canonical);
      return sock.sendMessage(extra.from, { text: stylishMessage('Command Toggle', [
        { label: 'Status', value: wasOff ? `Command ${canonical} is now enabled.` : `Command ${canonical} was not disabled — nothing to do.` }
      ], XD_FOOTER) }, { quoted: msg });
    }

    const wasOff = commandToggle.isDisabled(canonical);
    commandToggle.disable(canonical);
    return sock.sendMessage(extra.from, { text: stylishMessage('Command Toggle', [
      { label: 'Status', value: wasOff ? `Command ${canonical} is already disabled.` : `Command ${canonical} is now disabled for everyone except owner/sudo.` },
      ...(!wasOff ? [{ label: 'Tip', value: `Use .enable ${canonical} to bring it back.` }] : [])
    ], XD_FOOTER) }, { quoted: msg });
  } catch (err) {
    await sock.sendMessage(extra.from, { text: stylishMessage('Command Toggle', [
    { label: 'Error', value: err.message }
  ], XD_FOOTER) }, { quoted: msg });
  }
};

module.exports = [
  {
    name: 'disable',
    aliases: ['cmdoff'],
    category: 'owner',
    ownerOnly: true,
    description: 'Disable a command at runtime (owner/sudo keep access)',
    usage: '.disable <command | list>',
    execute: makeHandler(false),
  },
  {
    name: 'enable',
    aliases: ['cmdon'],
    category: 'owner',
    ownerOnly: true,
    description: 'Re-enable a disabled command',
    usage: '.enable <command | all | list>',
    execute: makeHandler(true),
  },
];
