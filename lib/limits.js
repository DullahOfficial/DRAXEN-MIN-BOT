'use strict';
// lib/limits.js — the memory-safety switches and helpers for the 512MB dynos.
//
// Everything here is OPT-OUT through env switches (see README-PATCH.md). With
// SAFETY_PATCH=off every helper behaves exactly like the pre-patch code.
//
// What lives here:
//   flag()            – reads the env switches (one place, one meaning)
//   downloadBuffer()  – STREAMING capped download (used by .song / .video only)
//   runHeavy()        – the heavy-job gate: bounded concurrency + bounded queue
//                       + wait timeout + optional RSS check. It NEVER kills,
//                       restarts or logs out anything; it only says "busy".
//   trySharp()        – same idea for sharp image work (welcome cards)

const MB = 1024 * 1024;

function envStr(name, def) {
    const v = process.env[name];
    return v === undefined || v === '' ? def : String(v).trim().toLowerCase();
}
function envInt(name, def) {
    const n = parseInt(process.env[name], 10);
    return Number.isFinite(n) && n > 0 ? n : def;
}

// SAFETY_PATCH=off is the master off-switch: every patched behaviour reverts.
function patchOn() {
    return !['off', 'false', '0', 'no'].includes(envStr('SAFETY_PATCH', 'on'));
}
// Boolean switch: default ON (safe mode) unless explicitly turned off.
function flag(name) {
    if (!patchOn()) return false;
    return !['off', 'false', '0', 'no'].includes(envStr(name, 'on'));
}

// ─── STREAMING DOWNLOAD WITH A HARD CAP ─────────────────────────────
// Old code: axios arraybuffer + maxContentLength Infinity, then
// Buffer.from(res.data) (a second full copy). Now: stream, count bytes, abort
// the moment the cap is crossed, and keep exactly ONE copy of the bytes.
// Used by .song and .video only (DOWNLOAD_CAPS). Cap = DL_CAP_MB (default 100).
class TooLargeError extends Error {
    constructor(limitMb) {
        super(`File too large (limit ${limitMb}MB)`);
        this.name = 'TooLargeError';
        this.tooLarge = true;
    }
}

async function downloadBuffer(axios, url, { timeout = 90000, headers = {}, maxMb } = {}) {
    const limitMb = maxMb || envInt('DL_CAP_MB', 100);
    const maxBytes = limitMb * MB;
    const res = await axios.get(url, {
        responseType: 'stream',
        timeout,
        headers,
        maxContentLength: maxBytes,
        maxBodyLength: maxBytes,
        decompress: true,
    });
    const declared = parseInt(res.headers && res.headers['content-length'], 10);
    if (Number.isFinite(declared) && declared > maxBytes) {
        res.data.destroy();
        throw new TooLargeError(limitMb);
    }
    // Known length: fill ONE preallocated buffer. Unknown: collect chunks once.
    // (With gzip the declared length is the compressed size, so we still count
    // real bytes and fall back to chunking if the preallocation is exceeded.)
    return await new Promise((resolve, reject) => {
        let total = 0;
        let prealloc = Number.isFinite(declared) && declared > 0 && !res.headers['content-encoding']
            ? Buffer.allocUnsafe(declared) : null;
        const chunks = [];
        let done = false;
        const fail = (err) => { if (!done) { done = true; try { res.data.destroy(); } catch (_) {} reject(err); } };
        res.data.on('data', (chunk) => {
            if (done) return;
            total += chunk.length;
            if (total > maxBytes) return fail(new TooLargeError(limitMb));
            if (prealloc && total <= prealloc.length) {
                chunk.copy(prealloc, total - chunk.length);
            } else {
                if (prealloc) { chunks.push(prealloc.subarray(0, total - chunk.length)); prealloc = null; }
                chunks.push(chunk);
            }
        });
        res.data.on('error', fail);
        res.data.on('aborted', () => fail(new Error('Download aborted')));
        res.data.on('end', () => {
            if (done) return;
            done = true;
            if (total === 0) return reject(new Error('Empty response'));
            if (prealloc) return resolve(total === prealloc.length ? prealloc : prealloc.subarray(0, total));
            resolve(chunks.length === 1 ? chunks[0] : Buffer.concat(chunks, total));
        });
    });
}

// ─── HEAVY-JOB GATE ─────────────────────────────────────────────────
// At most HEAVY_MAX heavy jobs run at once per process (default 2); up to
// HEAVY_QUEUE more may wait (default 6) for at most HEAVY_WAIT_SEC (default
// 90s). A running job holds its slot at most HEAVY_JOB_MAX_SEC (default 300s)
// — after that the slot is handed on, the job itself is NOT killed.
// With HEAVY_RSS_CHECK on, a job is refused ("busy") while process RSS is above
// HEAVY_RSS_MB (default 400). Refusal = a polite message, nothing else.
const gate = { running: 0, waiters: [] };

function gateStats() {
    return { running: gate.running, queued: gate.waiters.length };
}

function rssTooHigh() {
    if (!flag('HEAVY_RSS_CHECK')) return false;
    return process.memoryUsage().rss > envInt('HEAVY_RSS_MB', 400) * MB;
}

function acquireSlot() {
    const max = envInt('HEAVY_MAX', 2);
    const maxQueue = envInt('HEAVY_QUEUE', 6);
    const waitMs = envInt('HEAVY_WAIT_SEC', 90) * 1000;
    if (rssTooHigh()) return Promise.resolve({ ok: false, reason: 'memory' });
    if (gate.running < max && gate.waiters.length === 0) {
        gate.running++;
        return Promise.resolve({ ok: true });
    }
    if (gate.waiters.length >= maxQueue) return Promise.resolve({ ok: false, reason: 'queue-full' });
    return new Promise((resolve) => {
        const w = { resolve: null, timer: null };
        w.resolve = (res) => { clearTimeout(w.timer); resolve(res); };
        w.timer = setTimeout(() => {
            const i = gate.waiters.indexOf(w);
            if (i >= 0) gate.waiters.splice(i, 1);
            resolve({ ok: false, reason: 'timeout' });
        }, waitMs);
        gate.waiters.push(w);
    });
}

function releaseSlot() {
    gate.running = Math.max(0, gate.running - 1);
    const max = envInt('HEAVY_MAX', 2);
    while (gate.waiters.length && gate.running < max) {
        const w = gate.waiters.shift();
        if (rssTooHigh()) { w.resolve({ ok: false, reason: 'memory' }); continue; }
        gate.running++;
        w.resolve({ ok: true });
    }
}

// runHeavy(fn, onBusy): runs fn() inside the gate. Returns fn's promise result,
// or calls onBusy(reason) and returns undefined when the gate refuses.
// With HEAVY_LIMITS=off (or SAFETY_PATCH=off) it just runs fn().
async function runHeavy(fn, onBusy) {
    if (!flag('HEAVY_LIMITS')) return fn();
    const got = await acquireSlot();
    if (!got.ok) {
        try { if (onBusy) await onBusy(got.reason); } catch (_) {}
        return undefined;
    }
    let released = false;
    const release = () => { if (!released) { released = true; releaseSlot(); } };
    const cap = setTimeout(release, envInt('HEAVY_JOB_MAX_SEC', 300) * 1000);
    if (cap.unref) cap.unref();
    try {
        return await fn();
    } finally {
        clearTimeout(cap);
        release();
    }
}

const BUSY_TEXT = '⏳ The server is busy with other downloads right now. Please try again in a minute.';

// Which commands go through the dispatcher-level gate. Matched on the
// command's primary pattern (aliases resolve to the same command object).
// Only commands that really buffer whole media files in memory.
function heavyPatterns() {
    const raw = process.env.HEAVY_CMDS;
    const list = raw ? raw.split(',') : ['song', 'video', 'fb', 'apkdl', 'spotify'];
    return new Set(list.map((s) => s.trim().toLowerCase()).filter(Boolean));
}
let _heavy = null;
function isHeavyCommand(cmdObj) {
    if (!flag('HEAVY_LIMITS')) return false;
    if (!_heavy) _heavy = heavyPatterns();
    return !!cmdObj && _heavy.has(String(cmdObj.pattern || '').toLowerCase());
}

// ─── SHARP SLOT (welcome cards) ─────────────────────────────────────
// sharp keeps its own native pool; many groups adding members at once could
// stack several SVG→PNG renders. One at a time, never queued: if busy or RSS
// is high, return null and the caller falls back (classic image → plain text).
let sharpBusy = 0;
async function trySharp(fn) {
    if (!flag('HEAVY_LIMITS')) return fn();
    if (sharpBusy >= envInt('SHARP_MAX', 1) || rssTooHigh()) return null;
    sharpBusy++;
    try {
        return await fn();
    } finally {
        sharpBusy--;
    }
}

module.exports = {
    flag, patchOn, envStr, envInt,
    downloadBuffer, TooLargeError,
    runHeavy, isHeavyCommand, gateStats, rssTooHigh, BUSY_TEXT,
    trySharp,
    _resetForTests() { gate.running = 0; gate.waiters.length = 0; sharpBusy = 0; _heavy = null; },
};
