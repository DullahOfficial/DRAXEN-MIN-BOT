// ─── Shared sockets store ──────────────────────────────────────────
const activeSockets = new Map();
const socketCreationTime = new Map();

// Numbers whose socket is connected RIGHT NOW. A socket enters
// activeSockets the moment it is created — before pairing has even
// completed — so activeSockets.size was never a truthful user
// count: it went UP when a number was merely typed into the pair
// page, and abandoned pairings / dropped sessions stayed counted
// until a restart rebuilt the map from scratch. liveNumbers fixes
// the count itself: a number is added only when its connection
// actually opens, and removed the moment that connection closes.
// This is the number /ping reports (pair site, owner portal and
// .stats all read it), and what the pair manager routes on.
const liveNumbers = new Set();

// The conn guard matters: a stale socket closing late must not
// erase the state of a newer socket created for the same number.
function markLive(number, conn) {
    if (number && activeSockets.get(number) === conn) liveNumbers.add(number);
}
function markDead(number, conn) {
    if (!number) return;
    const current = activeSockets.get(number);
    if (!conn || !current || current === conn) liveNumbers.delete(number);
}
function liveCount() {
    return liveNumbers.size;
}

module.exports = { activeSockets, socketCreationTime, liveNumbers, markLive, markDead, liveCount };
