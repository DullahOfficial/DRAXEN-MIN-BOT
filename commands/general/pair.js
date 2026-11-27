/**
 * Pair Command - send the pair website link.
 * Pairing happens on https://www.falconmd.cyou/pair (the Falcon pair
 * website); the bot no longer generates pairing codes itself.
 */

const { stylishMessage } = require('../../lib/stylish');

const PAIR_URL = 'https://www.falconmd.cyou/pair';

module.exports = {
    name: 'pair',
    aliases: ['paircode', 'linkdevice'],
    category: 'general',
    description: 'Pair a WhatsApp number via the pair website',
    usage: '.pair [number]',

    async execute(sock, msg, args, extra) {
        const chatId = extra.from;
        const number = (args.join(' ') || '').replace(/[^0-9]/g, '');

        const fields = [
            { label: 'Pair Website', value: PAIR_URL },
        ];
        if (number) fields.push({ label: 'Number', value: number });
        fields.push({
            label: 'How to Pair',
            value: '1. Open the link above\n2. Enter your WhatsApp number\n3. Get the pairing code\n4. Open WhatsApp > Linked Devices > Link a Device\n5. Tap Link with phone number instead\n6. Enter the code',
        });

        // No custom footer: stylishMessage() uses the dynamic footer,
        // which follows the bot name set with .setbotname.
        await sock.sendMessage(chatId, {
            text: stylishMessage('Pair', fields),
        }, { quoted: msg });
    }
};
