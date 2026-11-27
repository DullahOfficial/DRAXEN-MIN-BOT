/**
 * ╔════════════════════════════════════════════════════════╗
 * ║  FILE    : antiforeign.js                              ║
 * ║  FEATURE : AntiForeign — block non-local numbers       ║
 * ║  SCOPE   : Admin — Group only                          ║
 * ╚════════════════════════════════════════════════════════╝
 *
 * Usage:
 *   .antiforeign                   — scan group, list all non-255 numbers
 *   .antiforeign <code>            — scan group, list all non-<code> numbers
 *   .antiforeign <code> on         — enable auto-kick on join
 *   .antiforeign <code> kick       — immediately kick all non-<code> members
 *   .antiforeign kick              — kick using stored allowed code
 *   .antiforeign off               — disable auto-kick
 *   .antiforeign status            — show current setting
 */

const path = require('path');
const { jidDecode } = require('@whiskeysockets/baileys');
const database = require(require('path').join(global.__CORE__, 'database'));
const { resolvePhone, preloadLidResolution } = require(path.join(global.__ROOT__, 'utils', 'jidHelper'));

// Strip leading + and whitespace, return digits only
function normaliseCode(raw) {
    return String(raw).replace(/^\+/, '').trim();
}

// Returns true if a resolved phone number is NOT from allowedCode
function isForeignPhone(phone, allowedCode) {
    return !String(phone).startsWith(allowedCode);
}

// Enrich participants: resolve real phone number, mark LID, keep original JID for API calls
async function enrichParticipants(sock, participants, botJid) {
    const botPhone = (await resolvePhone(sock, botJid)) || (botJid || '').split('@')[0].split(':')[0];

    const resolved = await Promise.all(participants.map(async p => {
        // Baileys v7 already includes phoneNumber on LID participants from groupMetadata()
        let phone = null;
        if (p.phoneNumber) {
            const dec = jidDecode(p.phoneNumber);
            phone = dec?.user?.split(':')[0] || String(p.phoneNumber).split('@')[0].split(':')[0];
        }
        // Fallback to full LID resolution if phoneNumber wasn't in the metadata
        if (!phone) phone = await resolvePhone(sock, p.id);
        return { ...p, phone, isUnresolvableLid: !phone };
    }));

    return resolved.filter(p => {
        const pNum = p.phone || p.id.split('@')[0].split(':')[0];
        if (pNum === botPhone) return false;   // never flag the bot
        if (p.admin)           return false;   // never flag admins
        return true;
    });
}

// Return { foreign, unresolved } — foreign = confirmed non-local, unresolved = couldn't verify
async function getForeignParticipants(sock, participants, allowedCode, botJid) {
    const enriched = await enrichParticipants(sock, participants, botJid);
    const unresolved = enriched.filter(p => p.isUnresolvableLid);
    const foreign = enriched.filter(p => !p.isUnresolvableLid && isForeignPhone(p.phone, allowedCode));
    return { foreign, unresolved };
}

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
    name: 'antiforeign',
    aliases: ['foregn', 'foreignprotect', 'foreigners'],
    category: 'admin',
    description: 'Scan/remove members whose number doesn\'t match the allowed country code',
    usage: '.antiforeign [code] [on|kick|off]',
    groupOnly: true,
    adminOnly: true,
    botAdminNeeded: true,

    async execute(sock, msg, args, extra) {
        const { from, reply } = extra;
        const gs         = database.getGroupSettings(from);
        const storedCode = gs.antiforegnCode || '254';
        const isEnabled  = !!gs.antiforeign;

        const first  = (args[0] || '').toLowerCase().replace(/^\+/, '');
        const second = (args[1] || '').toLowerCase();

        // ── No args: scan with stored/default code ───────────────────────────
        if (!first) {
            return this._scan(sock, from, storedCode, reply);
        }

        // ── status ───────────────────────────────────────────────────────────
        if (first === 'status') {
            return await sock.sendMessage(from, { text: stylishMessage('AntiForeign', [{ label: 'Status', value: isEnabled ? `ON (allowed: +${storedCode})` : 'OFF' }, { label: 'Usage', value: `.antiforeign ${storedCode} on — enable auto-kick | .antiforeign ${storedCode} kick — remove all non-${storedCode} now | .antiforeign ${storedCode} — scan only | .antiforeign off — disable` }], XD_FOOTER) }, { quoted: msg });
        }

        // ── off ──────────────────────────────────────────────────────────────
        if (first === 'off') {
            database.updateGroupSettings(from, { antiforeign: false });
            return await sock.sendMessage(from, { text: stylishMessage('AntiForeign', [{ label: 'Status', value: 'Turned OFF. Foreign members can now join freely.' }], XD_FOOTER) }, { quoted: msg });
        }

        // ── kick (no code — use stored code) ─────────────────────────────────
        if (first === 'kick') {
            if (!isEnabled || !gs.antiforegnCode) {
                return await sock.sendMessage(from, { text: stylishMessage('AntiForeign', [{ label: 'Error', value: `AntiForeign is not enabled. Enable it first: .antiforeign ${storedCode} on — or kick directly: .antiforeign ${storedCode} kick` }], XD_FOOTER) }, { quoted: msg });
            }
            return this._kick(sock, from, storedCode, reply);
        }

        // ── <code> must be digits only ────────────────────────────────────────
        const code = normaliseCode(first);
        if (!/^\d+$/.test(code)) {
            return await sock.sendMessage(from, { text: stylishMessage('AntiForeign', [{ label: 'Error', value: 'Invalid country code.' }, { label: 'Usage', value: '.antiforeign 254 — scan only | .antiforeign 255 on — enable auto-kick | .antiforeign 255 kick — remove all non-254 now' }], XD_FOOTER) }, { quoted: msg });
        }

        // .antiforeign <code> on
        if (second === 'on') {
            database.updateGroupSettings(from, { antiforeign: true, antiforegnCode: code });
            return await sock.sendMessage(from, { text: stylishMessage('AntiForeign', [{ label: 'Status', value: 'ON' }, { label: 'Allowed', value: `+${code}` }, { label: 'Note', value: `Members joining without +${code} will be auto-kicked. Run .antiforeign ${code} kick to purge existing foreign members.` }], XD_FOOTER) }, { quoted: msg });
        }

        // .antiforeign <code> kick
        if (second === 'kick') {
            return this._kick(sock, from, code, reply);
        }

        // .antiforeign <code> off
        if (second === 'off') {
            database.updateGroupSettings(from, { antiforeign: false });
            return await sock.sendMessage(from, { text: stylishMessage('AntiForeign', [{ label: 'Status', value: 'Turned OFF.' }], XD_FOOTER) }, { quoted: msg });
        }

        // .antiforeign <code>  — scan only, no action
        return this._scan(sock, from, code, reply);
    },

    // ── Scan: list foreign members with real phone numbers ───────────────────
    async _scan(sock, groupJid, code, reply) {
        try {
            const meta = await sock.groupMetadata(groupJid);

            await sock.sendMessage(groupJid, { text: stylishMessage('AntiForeign Scan', [{ label: 'Status', value: 'Resolving member numbers, this can take a few seconds…' }], XD_FOOTER) });
            await preloadLidResolution(sock, meta.participants || []);

            const { foreign, unresolved } = await getForeignParticipants(
                sock, meta.participants || [], code, sock.user?.id
            );

            const unresolvedNote = unresolved.length
                ? `\n\n_(${unresolved.length} member(s) couldn't be verified yet — their LID hasn't resolved to a number)_`
                : '';

            if (!foreign.length) {
                return await sock.sendMessage(groupJid, { text: stylishMessage('AntiForeign Scan', [{ label: 'Allowed', value: `+${code}` }, { label: 'Found', value: 'No foreign members found. All verified non-admin members have +' + code + ' numbers.' + unresolvedNote }], XD_FOOTER) });
            }

            const list = foreign.map((p, i) => `${i + 1}. +${p.phone}`).join('\n');

            return await sock.sendMessage(groupJid, { text: stylishMessage('AntiForeign Scan', [{ label: 'Allowed', value: `+${code}` }, { label: 'Found', value: `${foreign.length} non-+${code} member(s). Run .antiforeign ${code} kick to remove them.${unresolvedNote}` }], XD_FOOTER) });
        } catch (e) {
            console.error('[antiforeign scan]', e.message);
            return await sock.sendMessage(groupJid, { text: stylishMessage('AntiForeign Scan', [{ label: 'Error', value: `Error scanning group: ${e.message}` }], XD_FOOTER) });
        }
    },

    // ── Kick: remove all foreign members in batches ──────────────────────────
    async _kick(sock, groupJid, code, reply) {
        try {
            const meta = await sock.groupMetadata(groupJid);

            await preloadLidResolution(sock, meta.participants || []);

            const { foreign, unresolved } = await getForeignParticipants(
                sock, meta.participants || [], code, sock.user?.id
            );

            if (!foreign.length) {
                return await sock.sendMessage(groupJid, { text: stylishMessage('AntiForeign', [{ label: 'Allowed', value: `+${code}` }, { label: 'Found', value: 'No foreign members found. Nothing to remove.' + (unresolved.length ? ` (${unresolved.length} member(s) unverified — skipped)` : '') }], XD_FOOTER) });
            }

            await sock.sendMessage(groupJid, { text: stylishMessage('AntiForeign', [{ label: 'Removing', value: `Removing ${foreign.length} non-+${code} member(s)…` }], XD_FOOTER) });

            // Use original p.id for the API call — Baileys accepts both PN and LID JIDs
            const jids = foreign.map(p => p.id);

            // Kick in batches of 5 with a short delay to avoid rate-limits
            for (let i = 0; i < jids.length; i += 5) {
                await sock.groupParticipantsUpdate(groupJid, jids.slice(i, i + 5), 'remove');
                if (i + 5 < jids.length) await new Promise(r => setTimeout(r, 1500));
            }

            await sock.sendMessage(groupJid, { text: stylishMessage('AntiForeign', [{ label: 'Removed', value: `${jids.length} member(s) whose numbers don't match +${code}.` }], XD_FOOTER) });
        } catch (e) {
            console.error('[antiforeign kick]', e.message);
            await sock.sendMessage(groupJid, { text: stylishMessage('AntiForeign', [{ label: 'Error', value: `Error during removal: ${e.message}` }], XD_FOOTER) });
        }
    },

    // ── Called on every group-join event from handler.js ─────────────────────
    async handleGroupJoin(sock, groupJid, participantJid) {
        const gs = database.getGroupSettings(groupJid);
        if (!gs.antiforeign || !gs.antiforegnCode) return;

        // Give a joining member's LID a brief window to resolve before giving up
        let phone = await resolvePhone(sock, participantJid);
        if (!phone) {
            try { await sock.presenceSubscribe(participantJid); } catch (_) { /* ignore */ }
            for (let i = 0; i < 3 && !phone; i++) {
                await new Promise(r => setTimeout(r, 1000));
                phone = await resolvePhone(sock, participantJid);
            }
        }
        if (!phone) return; // still unresolved — don't kick blindly

        if (isForeignPhone(phone, gs.antiforegnCode)) {
            try {
                await sock.groupParticipantsUpdate(groupJid, [participantJid], 'remove');
                await sock.sendMessage(groupJid, { text: stylishMessage('AntiForeign', [{ label: 'Removed', value: `+${phone} — number does not match allowed code +${gs.antiforegnCode}.` }], XD_FOOTER), mentions: [participantJid] });
            } catch (e) {
                console.error('[antiforeign join-kick]', e.message);
            }
        }
    },
};
