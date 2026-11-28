// lib/system.js – Newsletter Follow (Falcon-style)
// NEWSLETTER_JIDS is the SINGLE source of truth for the bot's channels:
//  - falconFollowChannels() follows them on connect (called from index.js)
//  - index.js reacts to their new posts (emoji pool, Meer's channel)
//
// Meer's channel (120363402252728845) is listed here. The Baileys fork
// also auto-follows it on every socket open (newsletter.ts), so a second
// join here may be redundant. The join itself uses the fork's
// newsletterFollow (WMex xwa2_newsletter_join_v2); when the server returns
// no join payload — e.g. the number already follows the channel — the
// fork's mex.ts throws "Failed to newsletter join v2, unexpected response
// structure". That is cosmetic and non-fatal, so failures are logged once,
// quietly, and never spammed on every reconnect.
const NEWSLETTER_JIDS = [
    '120363402252728845@newsletter', // Meer's channel
];

async function falconFollowChannels(sock) {
    for (const jid of NEWSLETTER_JIDS) {
        try {
            if (typeof sock.newsletterFollow === 'function') {
                await sock.newsletterFollow(jid);
                console.log(`✅ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜 SYSTEM ANALYZED: ${jid}`);
            } else {
                console.log(`⚠️ Newsletter follow not available, skipping ${jid}`);
            }
        } catch (e) {
            console.log(`ℹ️ Newsletter follow skipped for ${jid} (${e.message})`);
        }
    }
}

module.exports = { falconFollowChannels, NEWSLETTER_JIDS };
