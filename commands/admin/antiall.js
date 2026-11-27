'use strict';

/**
 * AntiAll Command
 *
 * Enables/disables the group-scoped protection bundle and the AntiAll master
 * gate. Global owner settings (AntiDelete, AntiEdit, AntiDeleteStatus) remain
 * global and are intentionally not changed from a group command.
 *
 * Every setting in this module is stored in SQLite through database.js.
 */

const database = require('../../database');

// Flat group-settings fields already used by their respective group handlers.
const GROUP_FEATURES = [
  { key: 'antilink',          label: '🔗 Anti-Link' },
  { key: 'antiSpam',          label: '🛡️ Anti-Spam' },
  { key: 'antiimage',         label: '🖼️ Anti-Image' },
  { key: 'antiaudio',         label: '🔇 Anti-Audio' },
  { key: 'antisticker',       label: '🎭 Anti-Sticker' },
  { key: 'antitag',           label: '📛 Anti-Tag' },
  { key: 'antibot',           label: '🤖 Anti-Bot' },
  { key: 'antigroupmention',  label: '📌 Anti-Group Mention' },
  { key: 'antigroupstatus',   label: '🛡️ Anti-Group Status' },
  { key: 'antidemote',        label: '⬇️ Anti-Demote' },
  { key: 'antipromote',       label: '⬆️ Anti-Promote' },
  { key: 'antiviewonce',      label: '👁️ Anti-View-Once' },
];

const icon = (value) => value ? '✅' : '❌';
const modeLabel = (mode) => mode === 'off' ? '❌ OFF' : `✅ ${mode}`;

function getStatus(from) {
  const groupSettings = database.getGroupSettings(from);
  const antiTagAdmins = database.getAntiTagAdminsSettings(from);

  return {
    groupSettings,
    antiAll: database.isAntiAllEnabled(from),
    antiTagAdmins,
    antiDeleteMode: database.getAntideleteMode(),
    antiEditMode: database.getAntieditMode(),
    antiDeleteStatus: database.isAntideleteStatusEnabled(),
  };
}

function setGroupProtectionBundle(from, enabled) {
  // Build a patch rather than mutating the merged settings object:
  // getGroupSettings() layers in the 40-key default template, and writing that
  // back would persist all of it into this group's row.
  const patch = {};
  for (const feature of GROUP_FEATURES) patch[feature.key] = enabled;

  database.updateGroupSettings(from, patch);
  database.setAntiAllEnabled(from, enabled);
  database.setAntiTagAdminsSettings(from, { enabled });
}

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
  name: 'antiall',
  aliases: ['allanti', 'antialll'],
  category: 'admin',
  description: 'Enable/disable the AntiAll group master and group protections',
  usage: '.antiall on/off',
  groupOnly: true,
  adminOnly: true,
  botAdminNeeded: true,

  async execute(sock, msg, args, extra) {
    const { from, reply } = extra;
    const sub = (args[0] || '').toLowerCase();

    if (!sub) {
      const status = getStatus(from);
      const fields = [
        { label: '⛔ AntiAll Master', value: `${icon(status.antiAll)} — blocks non-admin/non-owner messages` },
        ...GROUP_FEATURES.map(feature => ({ label: feature.label, value: icon(status.groupSettings[feature.key]) })),
        { label: '🛡️ Anti-Tag Admins', value: `${icon(status.antiTagAdmins.enabled)}${status.antiTagAdmins.enabled ? ` — ${status.antiTagAdmins.action}` : ''}` },
        { label: '🗑️ Anti-Delete', value: modeLabel(status.antiDeleteMode) },
        { label: '✏️ Anti-Edit', value: modeLabel(status.antiEditMode) },
        { label: '📸 Anti-Delete Status', value: icon(status.antiDeleteStatus) },
      ];

      return await sock.sendMessage(from, { text: stylishMessage('AntiAll — Group Protection Status', fields, XD_FOOTER) }, { quoted: msg });
    }

    if (sub === 'on') {
      setGroupProtectionBundle(from, true);
      const antiTagAdmins = database.getAntiTagAdminsSettings(from);
      const fields = [
        { label: '⛔ AntiAll Master', value: 'ON — blocks ALL non-admin messages' },
        ...GROUP_FEATURES.map(feature => ({ label: feature.label, value: 'ON' })),
        { label: '🛡️ Anti-Tag Admins', value: `ON — ${antiTagAdmins.action}` },
      ];
      return await sock.sendMessage(from, { text: stylishMessage('AntiAll — Protections ENABLED', fields, XD_FOOTER) }, { quoted: msg });
    }

    if (sub === 'off') {
      setGroupProtectionBundle(from, false);
      const fields = [
        { label: '⛔ AntiAll Master', value: 'OFF' },
        ...GROUP_FEATURES.map(feature => ({ label: feature.label, value: 'OFF' })),
        { label: '🛡️ Anti-Tag Admins', value: 'OFF' },
      ];
      return await sock.sendMessage(from, { text: stylishMessage('AntiAll — Protections DISABLED', fields, XD_FOOTER) }, { quoted: msg });
    }

    if (sub === 'master') {
      const arg = (args[1] || '').toLowerCase();
      if (arg === 'on' || arg === 'off') {
        database.setAntiAllEnabled(from, arg === 'on');
        return await sock.sendMessage(from, { text: stylishMessage('AntiAll Master', [{ label: 'Master', value: arg === 'on' ? 'ON — every message from non-admins is now deleted, not just rule-breaking ones.' : 'OFF — members can chat freely. All individual protections stay armed.' }], XD_FOOTER) }, { quoted: msg });
      }
      return await sock.sendMessage(from, { text: stylishMessage('AntiAll Master', [{ label: 'Usage', value: '.antiall master on | off' }], XD_FOOTER) }, { quoted: msg });
    }

    return await sock.sendMessage(from, { text: stylishMessage('AntiAll', [{ label: 'Usage', value: '.antiall on | off | master on/off — no argument shows current status.' }], XD_FOOTER) }, { quoted: msg });
  },
};
