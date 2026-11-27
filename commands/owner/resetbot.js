'use strict';

/**
 * ResetBot Command - Wipe the bot's database (owner only).
 * Aliases: resetdb
 *
 * Usage:
 *   .resetbot                       -> shows what will be wiped (safe, no changes)
 *   .resetbot confirm               -> resets DATA only (keeps the WhatsApp login)
 *   .resetbot confirm --session     -> also clears the login session (bot re-pairs)
 *
 * The reset clears both the local SQLite tables and the remote database mirror,
 * so the data does not get re-seeded on the next restart.
 */

const database = require('../../database');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

const DATA_SCOPE = [
  'warnings', 'moderators', 'muted users', 'KV store', 'antidelete logs',
  'status-download history', 'group stats', 'group settings', 'user profiles',
  'chat profiles', 'LID map', 'runtime telemetry', 'bot settings', 'sync queue',
];

module.exports = {
  name: 'resetbot',
  aliases: ['resetdb'],
  category: 'owner',
  description: 'Wipe the bot database (data only by default; add --session to also log out).',
  usage: '.resetbot confirm [--session]',
  ownerOnly: true,

  async execute(sock, msg, args, extra) {
    try {
      const argSet = new Set((args || []).map((a) => String(a).toLowerCase()));
      const confirmed = argSet.has('confirm');
      const includeSession = argSet.has('--session') || argSet.has('--full') || argSet.has('-s');
      // Owner identity survives a reset unless explicitly included, the same
      // way the login session does. Losing control of your own bot should
      // never be a side effect of clearing data.
      const includeOwner = argSet.has('--owner') || argSet.has('--full');

      if (!confirmed) {
        return sock.sendMessage(extra.from, { text: stylishMessage('Database Reset', [
          { label: 'Warning', value: 'Confirmation required — this permanently wipes the bot’s stored data' },
          { label: 'Wipes', value: DATA_SCOPE.join(', ') },
          { label: 'Kept by default', value: 'WhatsApp login session, Owner number and name' },
          { label: 'Flags', value: '--session clears the login (bot must re-pair); --owner clears the owner; --full does both' },
          { label: 'To proceed', value: '.resetbot confirm' + (includeSession ? ' --session' : '') + (includeOwner ? ' --owner' : '') },
          { label: 'Access', value: 'Owner only' }
        ], XD_FOOTER) }, { quoted: msg });
      }

      await sock.sendMessage(extra.from, { text: stylishMessage('Database Reset', [
        { label: 'Status', value: 'Wiping database, please wait…' }
      ], XD_FOOTER) }, { quoted: msg });

      const result = await database.resetDatabase({ includeSession, includeOwner });

      const fields = [
        { label: 'Status', value: 'Database reset complete' },
        { label: 'Local tables cleared', value: String(result.localCleared ? result.localCleared.length : 0) },
        { label: 'Remote mirror cleared', value: (result.remote && result.remote.remoteCleared ? 'yes' : 'no / not configured') },
        { label: 'Owner', value: result.ownerPreserved ? 'Kept — ' + (database.getOwners()[0] || 'none') : 'Cleared — the paired account is re-claimed on the next connect' },
        { label: 'Login session', value: includeSession ? 'Cleared locally — re-pair from the server\'s /pair page to switch accounts' : 'Kept — bot stays connected' },
        { label: 'Note', value: 'Data will not return after a restart.' }
      ];

      return sock.sendMessage(extra.from, { text: stylishMessage('Database Reset', fields, XD_FOOTER) }, { quoted: msg });
    } catch (error) {
      console.error('ResetBot command error:', error);
      return sock.sendMessage(extra.from, { text: stylishMessage('Database Reset', [
        { label: 'Error', value: 'Failed to reset database: ' + (error && error.message ? error.message : error) }
      ], XD_FOOTER) }, { quoted: msg });
    }
  },
};
