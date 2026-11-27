/**
 * Owner-only, purpose-built real diagnostic runner for MEDIA-CMD.
 * Other categories are intentionally out of scope.
 */
const { runMediaDiagnostics, formatMediaReport } = require('../../utils/mediaDiagnostics');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

module.exports = {
  name: 'dgns',
  category: 'owner',
  description: 'Run real, capture-only diagnostics for MEDIA-CMD',
  usage: '.dgns MEDIA-CMD',
  ownerOnly: true,

  async execute(sock, msg, args, extra) {
    const target = args.join(' ').trim().toUpperCase();
    if (target !== 'MEDIA-CMD') {
      return await sock.sendMessage(extra.from, { text: stylishMessage('Dgns', [{ label: 'Notice', value: '⚠️ Only `.dgns MEDIA-CMD` is available right now.' }], XD_FOOTER) }, { quoted: msg });
    }

    if (global.__TEDDY_MEDIA_DGNS_RUNNING) {
      return await sock.sendMessage(extra.from, { text: stylishMessage('Dgns', [{ label: 'Status', value: '⏳ A MEDIA-CMD diagnostic run is already in progress.' }], XD_FOOTER) }, { quoted: msg });
    }

    global.__TEDDY_MEDIA_DGNS_RUNNING = true;
    try {
      await sock.sendMessage(extra.from, { text: stylishMessage('Dgns', [{ label: 'Message', value: '🧪 *DGNS — MEDIA-CMD*\nStarting sequential real API/execution checks. This can take several minutes; media output is captured, not sent.' }], XD_FOOTER) }, { quoted: msg });
      const results = await runMediaDiagnostics(msg);
      return await sock.sendMessage(extra.from, { text: stylishMessage('Dgns', [{ label: 'Message', value: formatMediaReport(results) }], XD_FOOTER) }, { quoted: msg });
    } catch (error) {
      console.error('[DGNS MEDIA-CMD]', error);
      return await sock.sendMessage(extra.from, { text: stylishMessage('Dgns', [{ label: 'Error', value: `❌ MEDIA-CMD diagnostic could not complete: ${error.message || error}` }], XD_FOOTER) }, { quoted: msg });
    } finally {
      global.__TEDDY_MEDIA_DGNS_RUNNING = false;
    }
  },
};
