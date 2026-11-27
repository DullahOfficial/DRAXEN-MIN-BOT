'use strict';

/**
 * GitHub repository command.
 * Rebuilt as readable JavaScript from the original commands/tools/git.js.
 * Keeps the original command aliases and target repository.
 */

const fs = require('fs');
const path = require('path');
const axios = require('axios');
const { sendButtons } = require('gifted-btns');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
const database = require('../../database');

const GITHUB_USER = 'abdallahsalimjuma';
const GITHUB_REPO = 'DRAXEN-MINI-BOT';
const SITE_URL = 'https://www.falconmd.cyou';
const API_URL = `https://api.github.com/repos/${GITHUB_USER}/${GITHUB_REPO}`;
const REQUEST_TIMEOUT_MS = 10_000;
const DOWNLOAD_TIMEOUT_MS = 120_000;
const LISTENER_TTL_MS = 120_000;

const getSetting = (key, fallback = '') => {
    try {
        const value = database.getBotSetting(key);
        return value == null || value === '' ? fallback : value;
    } catch {
        return fallback;
    }
};

function buildMainButtons(siteUrl) {
    return [
        {
            name: 'cta_url',
            buttonParamsJson: JSON.stringify({
                display_text: '🌐 Open Website',
                url: siteUrl,
            }),
        },
        {
            name: 'cta_copy',
            buttonParamsJson: JSON.stringify({
                display_text: '📋 Copy Website URL',
                copy_code: siteUrl,
            }),
        },
    ];
}

function formatRepositoryInfo(repo, branch, botName) {
    const owner = repo.owner?.login || GITHUB_USER;
    const language = repo.language || 'N/A';
    const license = repo.license?.name || 'N/A';
    const visibility = repo.private ? '🔒 Private' : '🔓 Public';
    const sizeMb = (Number(repo.size || 0) / 1024).toFixed(2);

    return stylishMessage('🌐 ' + botName, [
        { label: 'Repository', value: botName },
        { label: 'Owner', value: owner },
        { label: 'Description', value: repo.description || 'N/A' },
        { label: 'Language', value: language },
        { label: 'License', value: license },
        { label: 'Branch', value: branch },
        { label: 'Visibility', value: visibility },
        { label: 'Stars', value: Number(repo.stargazers_count || 0).toLocaleString() },
        { label: 'Forks', value: Number(repo.forks_count || 0).toLocaleString() },
        { label: 'Watchers', value: Number(repo.subscribers_count ?? repo.watchers_count ?? 0).toLocaleString() },
        { label: 'Size', value: `${sizeMb} MB` },
        { label: 'Open issues', value: Number(repo.open_issues_count || 0).toLocaleString() },
        { label: 'Note', value: 'Choose an option below to open the website.' }
    ], XD_FOOTER);
}

function formatRepositoryFallback(botName) {
    return stylishMessage('🌐 ' + botName, [
        { label: 'Bot', value: botName },
        { label: 'Repository', value: botName },
        { label: 'Owner', value: GITHUB_USER },
        { label: 'URL', value: SITE_URL },
        { label: 'Note', value: 'GitHub statistics could not be loaded right now. You can still open the website using the link above.' }
    ], XD_FOOTER);
}

function getQuotedChatId(message, chatId) {
    return chatId || message?.key?.remoteJid;
}

module.exports = {
    name: 'github',
    aliases: ['repo', 'git', 'source', 'rp', 'script'],
    category: 'tools',
    description: 'Show bot website and repository',
    usage: '.github',
    ownerOnly: false,

    async execute(sock, message, args, context) {
        const chatId = getQuotedChatId(message, context?.chat);
        if (!chatId) throw new Error('Could not determine the chat for the GitHub command.');

        const botName = getSetting('botName', '𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜');

        let branch = 'main';
        let text;

        try {
            const response = await axios.get(API_URL, {
                headers: { 'User-Agent': 'DRAXEN-MINI-BOT-GitHub-Command' },
                timeout: REQUEST_TIMEOUT_MS,
            });
            const repo = response.data || {};
            branch = repo.default_branch || 'main';
            text = formatRepositoryInfo(repo, branch, botName);
        } catch (error) {
            console.error('[GitHub] API error:', error?.message || error);
            text = formatRepositoryFallback(botName);
        }

        const imagePath = path.join(__dirname, 'git.jpg');
        let imageBuffer;
        try {
            if (fs.existsSync(imagePath)) imageBuffer = await fs.promises.readFile(imagePath);
        } catch (error) {
            console.warn('[GitHub] Optional image could not be loaded:', error?.message || error);
        }

        await sendButtons(sock, chatId, {
            image: imageBuffer ? { buffer: imageBuffer, mimetype: 'image/jpeg' } : undefined,
            text,
            footer: `Powered by ${botName}`,
            buttons: buildMainButtons(SITE_URL),
        }, { quoted: message });

    },
};
