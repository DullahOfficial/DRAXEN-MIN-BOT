const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
const axios  = require('axios');
const fs     = require('fs');
const path   = require('path');
const os     = require('os');
const database = require('../../database');

function parseGitHubUrl(input) {
    try {
        const cleaned = input
            .replace(/^(https?:\/\/)?(www\.)?github\.com\//, '')
            .replace(/\.git$/, '')
            .trim();
        const parts = cleaned.split('/').filter(Boolean);
        if (parts.length < 2) return null;
        return { owner: parts[0], repo: parts[1] };
    } catch {
        return null;
    }
}

module.exports = {
    name: 'gitclone',
    aliases: ['gclone', 'clonerepo'],
    category: 'general',
    description: 'Download any public GitHub repository as a ZIP',
    usage: '.gitclone <github url>',
    ownerOnly: false,

    async execute(sock, msg, args, extra) {
        const chatId = extra.from;
        const prefix = database.getBotSetting('prefix') || '.';
        const input  = args.join(' ').trim();

        if (!input) {
            return sock.sendMessage(chatId, { text: stylishMessage('Git Clone', [
                { label: 'Usage', value: `${prefix}gitclone <github url>` },
                { label: 'Example', value: `${prefix}gitclone https://github.com/owner/repo` }
            ], XD_FOOTER) }, { quoted: msg });
        }

        const parsed = parseGitHubUrl(input);
        if (!parsed) {
            return sock.sendMessage(chatId, { text: stylishMessage('Git Clone', [
                { label: 'Error', value: 'Invalid GitHub URL' },
                { label: 'Expected', value: 'https://github.com/owner/repo' }
            ], XD_FOOTER) }, { quoted: msg });
        }

        const { owner, repo } = parsed;

        await sock.sendMessage(chatId, { react: { text: '⏳', key: msg.key } });

        let defaultBranch = 'main';
        let repoName      = repo;

        try {
            const { data: repoData } = await axios.get(
                `https://api.github.com/repos/${owner}/${repo}`,
                { headers: { 'User-Agent': '𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜' }, timeout: 10000 }
            );
            defaultBranch = repoData.default_branch || 'main';
            repoName      = repoData.name || repo;
        } catch {
            // fall back to main
        }

        const zipUrl  = `https://github.com/${owner}/${repo}/archive/refs/heads/${defaultBranch}.zip`;
        const dateNow = Date.now();
        let filePath;

        try {
            filePath = path.join(os.tmpdir(), `${repoName}-${dateNow}.zip`);

            const zipStream = await axios({
                method:       'get',
                url:          zipUrl,
                responseType: 'stream',
                timeout:      120000,
                headers:      { 'User-Agent': 'FALCON-XD' },
                maxRedirects: 5,
            });

            const writer = fs.createWriteStream(filePath);
            zipStream.data.pipe(writer);
            await new Promise((resolve, reject) => {
                writer.on('finish', resolve);
                writer.on('error', reject);
            });

            if (!fs.existsSync(filePath) || fs.statSync(filePath).size === 0) {
                throw new Error('ZIP download failed — file is empty');
            }

            const fileSizeMB = (fs.statSync(filePath).size / 1048576).toFixed(2);

            await sock.sendMessage(chatId, {
                document: fs.readFileSync(filePath),
                mimetype: 'application/zip',
                fileName: `${repoName}.zip`,
                caption: stylishMessage('Git Clone ZIP', [
                    { label: 'Repository', value: `${owner}/${repoName}` },
                    { label: 'Branch', value: defaultBranch },
                    { label: 'Size', value: `${fileSizeMB} MB` }
                ], XD_FOOTER),
            }, { quoted: msg });

            await sock.sendMessage(chatId, { react: { text: '✅', key: msg.key } });

        } catch (err) {
            console.error('[GitClone] error:', err.message);
            await sock.sendMessage(chatId, { react: { text: '❌', key: msg.key } });
            await sock.sendMessage(chatId, { text: stylishMessage('Git Clone', [
                { label: 'Error', value: 'ZIP Download failed' },
                { label: 'Reason', value: err.message },
                { label: 'Tip', value: 'Make sure the repo is public.' }
            ], XD_FOOTER) }, { quoted: msg });
        } finally {
            if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
        }
    }
};
