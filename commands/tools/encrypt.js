/**
 * Encrypt Command - Obfuscate JavaScript files using js-confuser
 * Reply to a .js file with .enc or .encrypt
 */

const fs = require("fs");
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
const path = require("path");
const os = require("os");
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
// Lazy-loaded — js-confuser is ~2 MB and only needed when this command actually runs
let JsConfuser = null;
const getJsConfuser = () => (JsConfuser ||= require('js-confuser'));

module.exports = {
    name: 'encrypt',
    aliases: ['enc'],
    category: 'tools',
    description: 'Encrypt/obfuscate a JavaScript file with hard code protection',
    usage: '.enc (reply to a .js file)',

    async execute(sock, msg, args, extra) {
        const { from, reply, isOwner } = extra;

        try {
            // Initial reaction
            await sock.sendMessage(from, {
                react: { text: "🔐", key: msg.key }
            });

            // Derive sender (for logging)
            const sender = msg.key.participant || msg.key.remoteJid;

            // Use system temp directory
            const tempDir = path.join(os.tmpdir(), "falcon-xd-temp");
            if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

            // Extract quoted message from any possible message type
            const quotedMsg =
                msg.message?.extendedTextMessage?.contextInfo?.quotedMessage ||
                msg.message?.imageMessage?.contextInfo?.quotedMessage ||
                msg.message?.videoMessage?.contextInfo?.quotedMessage ||
                msg.message?.audioMessage?.contextInfo?.quotedMessage ||
                msg.message?.stickerMessage?.contextInfo?.quotedMessage;

            if (!quotedMsg) {
                return sock.sendMessage(from, { text: stylishMessage('🔐 Encrypt Command', [
                    { label: 'Usage', value: 'Reply to a JavaScript (.js) file with .enc or .encrypt' },
                    { label: 'Example', value: '1. Send a .js file, 2. Reply to it with .enc' },
                    { label: 'Features', value: 'Hard code obfuscation, variable renaming, string encoding, control flow flattening' }
                ], XD_FOOTER) }, { quoted: msg });
            }

            const doc = quotedMsg.documentMessage;
            if (!doc || !doc.fileName || !doc.fileName.endsWith('.js')) {
                return sock.sendMessage(from, { text: stylishMessage('🔐 Encrypt Command', [
                    { label: 'Error', value: 'Invalid File — Please reply to a JavaScript (.js) file to encrypt.' }
                ], XD_FOOTER) }, { quoted: msg });
            }

            // Download the file (stream -> buffer)
            const stream = await downloadContentFromMessage(doc, 'document');
            let buffer = Buffer.from([]);
            for await (const chunk of stream) {
                buffer = Buffer.concat([buffer, chunk]);
            }

            if (!buffer || buffer.length === 0) {
                throw new Error("Failed to download the file or file is empty!");
            }

            const fileSize = buffer.length;
            const fileSizeKB = (fileSize / 1024).toFixed(2);

            // Check file size (max 5MB to prevent abuse)
            if (fileSize > 5 * 1024 * 1024) {
                return sock.sendMessage(from, { text: stylishMessage('🔐 Encrypt Command', [
                { label: 'Error', value: 'File Too Large — Maximum file size is 5MB for encryption.' }
            ], XD_FOOTER) }, { quoted: msg });
            }

            const fileName = doc.fileName;
            const originalCode = buffer.toString('utf8');

            // Update reaction to show progress
            await sock.sendMessage(from, {
                react: { text: "⚙️", key: msg.key }
            });

            const obfuscatedCode = await getJsConfuser().obfuscate(originalCode, {
                target: "node",
                preset: "high",
                compact: true,
                minify: true,
                flatten: true,
                identifierGenerator: function() {
                    const originalString = "晴素晴素晴ˢᵁᴾᴿᴱᴹᴱ素晴晴" + "素晴晴ˢᵁᴾᴿᴱᴹᴱ素晴晴";
                    const removeUnwantedChars = (input) => input.replace(/[^a-zA-Z素GIDDY晴TENNOR晴]/g, "");
                    const randomString = (length) => {
                        let result = "";
                        const characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
                        for (let i = 0; i < length; i++) {
                            result += characters.charAt(Math.floor(Math.random() * characters.length));
                        }
                        return result;
                    };
                    return removeUnwantedChars(originalString) + randomString(2);
                },
                renameVariables: true,
                renameGlobals: true,
                stringEncoding: true,
                stringSplitting: 0.0,
                stringConcealing: true,
                stringCompression: true,
                duplicateLiteralsRemoval: 1.0,
                shuffle: { hash: 0.0, true: 0.0 },
                stack: true,
                controlFlowFlattening: 1.0,
                opaquePredicates: 0.9,
                deadCode: 0.0,
                dispatcher: true,
                rgf: false,
                calculator: true,
                hexadecimalNumbers: true,
                movedDeclarations: true,
                objectExtraction: true,
                globalConcealing: true,
            });

            const obfuscatedSize = Buffer.byteLength(obfuscatedCode, 'utf8');
            const obfuscatedSizeKB = (obfuscatedSize / 1024).toFixed(2);
            const sizeIncrease = ((obfuscatedSize - fileSize) / fileSize * 100).toFixed(2);

            // Create temp file (optional backup)
            const timestamp = Date.now();
            const tempFilePath = path.join(tempDir, `encrypted_${timestamp}.js`);
            fs.writeFileSync(tempFilePath, obfuscatedCode);

            // Success reaction
            await sock.sendMessage(from, {
                react: { text: "✅", key: msg.key }
            });

            // Send obfuscated file back without caption
            await sock.sendMessage(from, {
                document: Buffer.from(obfuscatedCode, 'utf8'),
                mimetype: 'application/javascript',
                fileName: fileName
            }, { quoted: msg });

            // Cleanup temp file
            if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);

        } catch (error) {
            console.error("Encrypt command error:", error);

            // Send error reaction
            await sock.sendMessage(from, {
                react: { text: "❌", key: msg.key }
            });

            let errorTitle = 'Encryption Error';
            let errorDetail = error.message;
            if (error.message.includes('syntax')) {
                errorTitle = 'Syntax Error!';
                errorDetail = 'The JavaScript file contains syntax errors that prevent encryption.';
            } else if (error.message.includes('download')) {
                errorTitle = 'Download Failed!';
                errorDetail = 'Could not download the file. Please try again.';
            } else if (error.message.includes('timeout')) {
                errorTitle = 'Encryption Timeout!';
                errorDetail = 'The file might be too complex. Try with a simpler script.';
            }

            return sock.sendMessage(from, { text: stylishMessage('🔐 Encrypt Command', [
                { label: 'Error', value: `${errorTitle} — ${errorDetail}` }
            ], XD_FOOTER) }, { quoted: msg });
        }
    }
};
