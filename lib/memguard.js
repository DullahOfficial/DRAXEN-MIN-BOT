'use strict';
// Memory safety valve for many sessions on one small dyno (e.g. 30-50 bots
// on 512MB) — ported from draxen-mini lib/memguard.js (2026-11-21).
// Every 45s it looks at heap/RSS. If memory gets high it empties the
// *disposable* caches (view-once buffers, message store) and runs GC, so the
// dyno never reaches the R14/R15 limit and bots never slow down or crash.
// This is the single biggest difference between draxen-mini (servers stay up)
// and Falcon (watchdog removed 2026-11-20, d5596460 — nothing guards memory
// since). This restores the SHED half only — no clean-exit.
// Env: MEM_SOFT_MB (default 430 = RSS threshold), MEMGUARD=false to disable.
const v8 = require('v8');
const { clearStores } = require('./viewonce');

function start() {
    if (process.env.MEMGUARD === 'false') return;
    const softRss = (parseInt(process.env.MEM_SOFT_MB, 10) || 430) * 1024 * 1024;
    const heapLimit = v8.getHeapStatistics().heap_size_limit;
    let last = 0;
    const t = setInterval(() => {
        try {
            const m = process.memoryUsage();
            const high = m.rss > softRss || m.heapUsed > heapLimit * 0.82;
            if (!high || Date.now() - last < 60000) return;
            last = Date.now();
            let freed = [];
            try {
                const f = clearStores();
                freed.push(`vv=${f.vv} msg=${f.msg}`);
            } catch (_) {}
            if (typeof global.gc === 'function') global.gc();
            const a = process.memoryUsage();
            console.log(`[MEMGUARD] high memory rss=${(m.rss / 1048576) | 0}MB heap=${(m.heapUsed / 1048576) | 0}MB -> cleared ${freed.join(',')} -> rss=${(a.rss / 1048576) | 0}MB heap=${(a.heapUsed / 1048576) | 0}MB`);
        } catch (_) {}
    }, 45000);
    t.unref();
    console.log(`[MEMGUARD] on (soft limit ${Math.round(softRss / 1048576)}MB RSS)`);
}
module.exports = { start };
