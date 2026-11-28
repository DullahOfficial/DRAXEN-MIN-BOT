// lib/database.js — MongoDB layer for 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜 (multi-session).
// Ported from DullahOfficial/DRAXEN-MINI-BOT lib/database.js (HEAD 67c48a74),
// trimmed to what the mini needs: session/auth backup, active-number
// registry + server affinity, welcome + auto-join records.
// Skipped (Falcon-only): UserConfig, OTP, Stats, GlobalConfig,
// GroupConfig, archive.js (ARCHIVE_MODE off = direct delete).
//
// Collections are Mongoose's default pluralizations:
//   Session -> sessions, AuthState -> authstates,
//   ActiveNumber -> activenumbers, AutoJoinRecord -> autojoinrecords.
// DB name comes from config.DB_NAME (default 'draxenmini') via the
// dbName connect option — the URI itself carries no database name.
'use strict';
const mongoose = require('mongoose');
const config = require('../config');

mongoose.connection.on('disconnected', () => console.log('⚠️ MongoDB disconnected'));
mongoose.connection.on('reconnected', () => console.log('✅ MongoDB reconnected'));
mongoose.connection.on('error', (err) => console.error('❌ MongoDB error:', err.message));

const connectdb = async () => {
    try {
        mongoose.set('strictQuery', false);
        await mongoose.connect(config.MONGODB_URI, {
            dbName: config.DB_NAME,
            maxPoolSize: 5,
            minPoolSize: 1,
            maxIdleTimeMS: 30000,
            serverSelectionTimeoutMS: 5000,
            socketTimeoutMS: 45000,
            family: 4,
            bufferCommands: false,
        });
        console.log('✅ Database Connected Successfully');
    } catch (e) {
        console.error('❌ Database Connection Failed:', e.message);
    }
};

// ====================================
// MODELS
// ====================================

// 1. Sessions (legacy creds backup)
const sessionSchema = new mongoose.Schema({
    number: { type: String, required: true, unique: true, index: true },
    credentials: { type: Object, required: true },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

// 2. Active numbers (for auto-reconnect + server affinity)
const activeNumberSchema = new mongoose.Schema({
    number: { type: String, required: true, unique: true, index: true },
    lastConnected: { type: Date, default: Date.now },
    isActive: { type: Boolean, default: true, index: true },
    welcomeSent: { type: Boolean, default: false },
    // Server affinity: which server owns this number. Stops the
    // 440 conflict where two servers sharing one MongoDB both
    // auto-reconnect the same number and keep kicking each other off.
    // null = unassigned (any server may claim it once, atomically).
    server: { type: String, default: null, index: true },
    connectionInfo: {
        ip: String,
        userAgent: String,
        timestamp: Date
    }
});

// 3. Full Baileys auth state (creds backup), one doc per entry
const authStateSchema = new mongoose.Schema({
    number: { type: String, required: true, index: true },
    keyId: { type: String, required: true },
    value: { type: String, required: true },
    updatedAt: { type: Date, default: Date.now }
});
authStateSchema.index({ number: 1, keyId: 1 }, { unique: true });

// 4. Auto-join once-in-a-lifetime record — one doc per (number, group invite code)
const autoJoinRecordSchema = new mongoose.Schema({
    number: { type: String, required: true, index: true },
    code: { type: String, required: true },
    groupJid: { type: String, default: '' },
    joinedAt: { type: Date, default: Date.now }
});
autoJoinRecordSchema.index({ number: 1, code: 1 }, { unique: true });

const Session = mongoose.model('Session', sessionSchema);
const AuthState = mongoose.model('AuthState', authStateSchema);
const ActiveNumber = mongoose.model('ActiveNumber', activeNumberSchema);
const AutoJoinRecord = mongoose.model('AutoJoinRecord', autoJoinRecordSchema);

// ====================================
// HELPERS
// ====================================

const cleanNum = (n) => String(n || '').replace(/[^0-9]/g, '');

// ─── SESSION (legacy backup, debounced) ─────────
const SESSION_SAVE_DEBOUNCE_MS = 3000;
const SESSION_SAVE_MAX_WAIT_MS = 10000;
const sessionSavePending = new Map(); // cleanNumber -> { credentials, timer, firstAt }

async function writeSessionToMongoDB(cleanNumber, credentials) {
    try {
        await Session.findOneAndUpdate(
            { number: cleanNumber },
            { credentials, updatedAt: new Date() },
            { upsert: true }
        );
        return true;
    } catch (error) {
        console.error('❌ Error saving session:', error.message);
        return false;
    }
}

async function saveSessionToMongoDB(number, credentials) {
    const n = cleanNum(number);
    const now = Date.now();
    const pending = sessionSavePending.get(n);

    if (pending) {
        pending.credentials = credentials;
        if (now - pending.firstAt >= SESSION_SAVE_MAX_WAIT_MS) {
            clearTimeout(pending.timer);
            sessionSavePending.delete(n);
            return writeSessionToMongoDB(n, credentials);
        }
        clearTimeout(pending.timer);
        pending.timer = setTimeout(() => {
            sessionSavePending.delete(n);
            writeSessionToMongoDB(n, pending.credentials);
        }, SESSION_SAVE_DEBOUNCE_MS);
        return true;
    }

    const entry = { credentials, firstAt: now, timer: null };
    entry.timer = setTimeout(() => {
        sessionSavePending.delete(n);
        writeSessionToMongoDB(n, entry.credentials);
    }, SESSION_SAVE_DEBOUNCE_MS);
    sessionSavePending.set(n, entry);
    return true;
}

async function getSessionFromMongoDB(number) {
    try {
        const s = await Session.findOne({ number: cleanNum(number) }).lean();
        return s ? s.credentials : null;
    } catch (error) {
        console.error('❌ Error getting session:', error.message);
        return null;
    }
}

// ─── RESET ─────────────────────────────────────
// The one entry point for a full reset: Session + AuthState +
// ActiveNumber are removed. Used by /code (force-reset) and
// /disconnect. Archive is off (Falcon default) — direct delete.
async function resetNumber(number, reason = 'reset', { beforeDelete } = {}) {
    try {
        if (beforeDelete) await beforeDelete(cleanNum(number));
        await Promise.all([
            Session.deleteOne({ number: cleanNum(number) }),
            AuthState.deleteMany({ number: cleanNum(number) }),
            ActiveNumber.deleteOne({ number: cleanNum(number) }),
        ]);
        console.log(`🗑️ Session reset for ${cleanNum(number)} (${reason})`);
        return { ok: true, archived: false };
    } catch (error) {
        console.error('❌ Error resetting session:', error.message);
        return { ok: false, archived: false, error: error.message };
    }
}

async function deleteSessionFromMongoDB(number) {
    return (await resetNumber(number, 'deleteSessionFromMongoDB')).ok;
}

// ─── FULL AUTH STATE (creds backup) ───────
async function readAuthValues(number, keyIds) {
    const docs = await AuthState.find(
        { number: cleanNum(number), keyId: { $in: keyIds } },
        { keyId: 1, value: 1, _id: 0 }
    ).lean();
    const out = {};
    for (const doc of docs) out[doc.keyId] = doc.value;
    return out;
}

async function readAuthValue(number, keyId) {
    const map = await readAuthValues(number, [keyId]);
    return Object.prototype.hasOwnProperty.call(map, keyId) ? map[keyId] : null;
}

async function writeAuthValues(number, entries) {
    // entries: [{ keyId, value }] — value null/undefined = delete
    const n = cleanNum(number);
    const ops = [];
    for (const { keyId, value } of entries) {
        if (value === null || value === undefined) {
            ops.push({ deleteOne: { filter: { number: n, keyId } } });
        } else {
            ops.push({
                updateOne: {
                    filter: { number: n, keyId },
                    update: { $set: { value, updatedAt: new Date() } },
                    upsert: true
                }
            });
        }
    }
    if (ops.length) await AuthState.bulkWrite(ops, { ordered: false });
}

async function writeAuthValue(number, keyId, value) {
    await writeAuthValues(number, [{ keyId, value }]);
}

// ─── ACTIVE NUMBERS ──────────────────────────────
async function addNumberToMongoDB(number, serverId) {
    try {
        const update = { lastConnected: new Date(), isActive: true };
        // Pairing/connecting on this server assigns the number to it,
        // so other servers sharing this MongoDB leave it alone.
        if (serverId) update.server = serverId;
        await ActiveNumber.findOneAndUpdate(
            { number: cleanNum(number) },
            update,
            { upsert: true }
        );
        return true;
    } catch (error) {
        console.error('❌ Error adding number:', error.message);
        return false;
    }
}

// Atomically claim a number for this server (server affinity).
// Succeeds when the number is unassigned (server null/missing) or
// already ours; fails when another server owns it — so two servers
// sharing one MongoDB never both auto-reconnect the same number and
// 440-conflict each other off. Returns true when this server owns it.
async function claimNumberForServer(number, serverId) {
    try {
        const res = await ActiveNumber.findOneAndUpdate(
            {
                number: cleanNum(number),
                $or: [{ server: null }, { server: serverId }, { server: { $exists: false } }],
            },
            { $set: { server: serverId, lastConnected: new Date(), isActive: true } },
            { new: true }
        );
        return !!res;
    } catch (error) {
        console.error('❌ Error claiming number:', error.message);
        return false;
    }
}

// Read which server currently owns a number (server affinity), without
// changing anything. Returns the server id string, or null when the
// number has no record (brand-new number) or no server assigned yet.
async function getNumberServer(number) {
    try {
        const doc = await ActiveNumber.findOne({ number: cleanNum(number) }).lean();
        return doc ? (doc.server || null) : null;
    } catch (error) {
        console.error('❌ Error reading number server:', error.message);
        return null;
    }
}

async function removeNumberFromMongoDB(number) {
    try {
        await ActiveNumber.deleteOne({ number: cleanNum(number) });
        return true;
    } catch (error) {
        console.error('❌ Error removing number:', error.message);
        return false;
    }
}

// Boot-time list: only numbers this server already owns, plus unassigned ones
// it may claim (the same rule claimNumberForServer enforces).
// THROWS on a database error (an empty list would look like "no numbers" and
// hide a failed read — the caller logs it and the next boot retries).
async function getNumbersForServer(serverId) {
    const rows = await ActiveNumber.find({
        isActive: true,
        $or: [{ server: serverId }, { server: null }, { server: { $exists: false } }],
    }).select('number -_id').lean();
    return rows.map((n) => n.number);
}

async function getAllNumbersFromMongoDB() {
    try {
        const active = await ActiveNumber.find({ isActive: true }).select('number -_id').lean();
        return active.map((n) => n.number);
    } catch (error) {
        console.error('❌ Error getting numbers:', error.message);
        return [];
    }
}

async function hasWelcomeBeenSent(number) {
    try {
        const doc = await ActiveNumber.findOne({ number: cleanNum(number) }).select('welcomeSent -_id').lean();
        return doc ? doc.welcomeSent === true : false;
    } catch (error) {
        console.error('❌ Error checking welcome status:', error.message);
        return false;
    }
}

async function markWelcomeSent(number) {
    try {
        await ActiveNumber.findOneAndUpdate(
            { number: cleanNum(number) },
            { welcomeSent: true },
            { upsert: true }
        );
        return true;
    } catch (error) {
        console.error('❌ Error marking welcome sent:', error.message);
        return false;
    }
}

// ─── AUTO-JOIN RECORD (once in a lifetime, per group) ───
async function hasAutoJoinRecord(number, code) {
    try {
        const n = cleanNum(number);
        if (!n || !code) return false;
        const doc = await AutoJoinRecord.findOne({ number: n, code }).lean();
        return !!doc;
    } catch (error) {
        // Fail closed: on a database error, treat the number as
        // already recorded rather than risk a duplicate join.
        console.error('❌ Error checking auto-join record:', error.message);
        return true;
    }
}

async function markAutoJoined(number, code, groupJid) {
    try {
        const n = cleanNum(number);
        if (!n || !code) return;
        await AutoJoinRecord.updateOne(
            { number: n, code },
            { $setOnInsert: { number: n, code, groupJid: groupJid || '', joinedAt: new Date() } },
            { upsert: true }
        );
    } catch (error) {
        console.error('❌ Error marking auto-joined:', error.message);
    }
}

// =================================
// EXPORTS
// =================================

module.exports = {
    connectdb,

    // Models
    Session,
    AuthState,
    ActiveNumber,
    AutoJoinRecord,

    // Session (legacy)
    saveSessionToMongoDB,
    getSessionFromMongoDB,
    deleteSessionFromMongoDB,
    resetNumber,

    // Full auth state
    readAuthValue,
    readAuthValues,
    writeAuthValue,
    writeAuthValues,

    // Active numbers
    addNumberToMongoDB,
    removeNumberFromMongoDB,
    getAllNumbersFromMongoDB,
    getNumbersForServer,
    claimNumberForServer,
    getNumberServer,
    hasWelcomeBeenSent,
    markWelcomeSent,
    hasAutoJoinRecord,
    markAutoJoined,
};
