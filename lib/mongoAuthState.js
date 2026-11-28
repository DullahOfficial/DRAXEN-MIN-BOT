// lib/mongoAuthState.js
// Ghost-style auth state (ported from DullahOfficial/DRAXEN-MINI-BOT
// lib/mongoAuthState.js, adapted to plain `fs` — 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜 has no
// fs-extra dependency): Signal keys live in LOCAL FILES (fast — no
// network round trip per key op). MongoDB only backs up creds.json so
// the identity survives restarts and server moves.
//
// WHY: the full-MongoDB auth state stored every Signal key in Atlas, so
// every key get/set was a network round trip. When a session went bad
// (Bad MAC) and Baileys closed/re-established it repeatedly, each cycle
// fired a burst of MongoDB key writes — a write storm that made the bot
// crawl. Local keys = microsecond ops. Sessions re-establish on demand
// after a restart/move (a one-time handshake).
// Legacy creds are restored automatically on first load — nobody re-pairs.
'use strict';
const fs = require('fs');
const path = require('path');
const {
    readAuthValue,
    writeAuthValue,
    getSessionFromMongoDB,
    saveSessionToMongoDB,
} = require('./database');

async function useMongoDBAuthState(number) {
    const cleanNumber = String(number).replace(/[^0-9]/g, '');
    // Same folder the session manager uses for this number's session.
    const sessionDir = path.join(__dirname, '..', 'session', `session_${cleanNumber}`);
    fs.mkdirSync(sessionDir, { recursive: true });

    const credsPath = path.join(sessionDir, 'creds.json');
    let migrated = false;

    // Restore creds from MongoDB if the local file is missing (fresh
    // dyno, or the number moved to this server). Prefer the AuthState
    // 'creds' (where the mini currently stores them), then the legacy
    // Session backup (`_id: creds_<number>`, Ghost-style).
    if (!fs.existsSync(credsPath)) {
        try {
            const stored = await readAuthValue(cleanNumber, 'creds');
            if (stored) {
                fs.writeFileSync(credsPath, stored);
                migrated = true;
            } else {
                const legacyCreds = await getSessionFromMongoDB(cleanNumber);
                if (legacyCreds) {
                    fs.writeFileSync(credsPath, JSON.stringify(legacyCreds));
                    migrated = true;
                }
            }
        } catch (_) {}
    }

    const bail = require('@whiskeysockets/baileys');
    const useMultiFileAuthState = bail.useMultiFileAuthState;

    if (typeof useMultiFileAuthState !== 'function') {
        // Baileys not fully loaded yet — return stub state
        return {
            state: {
                creds: {},
                keys: { get: async () => ({}), set: async () => {} },
            },
            saveCreds: async () => {},
            migrated: false,
        };
    }

    const { state, saveCreds } = await useMultiFileAuthState(sessionDir);

    // Wrap saveCreds to persist creds.json to MongoDB after every update,
    // so the identity survives restarts and server moves. Both the
    // AuthState 'creds' and the legacy Session backup are kept in sync.
    const saveCredsMongo = async () => {
        await saveCreds();
        try {
            const raw = fs.readFileSync(credsPath, 'utf8');
            await writeAuthValue(cleanNumber, 'creds', raw);
            try {
                await saveSessionToMongoDB(cleanNumber, JSON.parse(raw));
            } catch (_) { /* best-effort legacy backup */ }
        } catch (_) {}
    };

    return { state, saveCreds: saveCredsMongo, migrated };
}

module.exports = { useMongoDBAuthState };
