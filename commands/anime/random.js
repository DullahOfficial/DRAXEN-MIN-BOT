/**
 * Random Command - Get random anime data
 */

const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { getTempDir, deleteTempFile } = require('../../utils/tempManager');

const BASE = 'https://api.princetechn.com/api/anime/random';
const API_KEY = 'prince';

const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
module.exports = {
  name: 'random',
  aliases: ['animerandom', 'randomanime'],
  category: 'anime',
  desc: 'Get random anime data',
  usage: 'random',
  execute: async (sock, msg, args, extra) => {
    try {
      const url = `${BASE}?apikey=${API_KEY}`;
      const response = await axios.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0',
          'Accept': 'application/json'
        },
        timeout: 30000
      });
      
      if (!response.data || !response.data.result) {
        throw new Error('Invalid API response: missing anime data');
      }
      
      const animeData = response.data.result;
      
      // Download thumbnail image
      let imageBuffer = null;
      if (animeData.thumbnail) {
        try {
          const imageResponse = await axios.get(animeData.thumbnail, {
            responseType: 'arraybuffer',
            headers: {
              'User-Agent': 'Mozilla/5.0',
              'Accept': 'image/*'
            },
            timeout: 30000
          });
          
          imageBuffer = Buffer.from(imageResponse.data);
          
          if (imageBuffer && imageBuffer.length > 0) {
            const maxImageSize = 5 * 1024 * 1024;
            if (imageBuffer.length > maxImageSize) {
              imageBuffer = null; // Skip image if too large
            }
          }
        } catch (imgError) {
          console.error('Error downloading thumbnail:', imgError);
          imageBuffer = null;
        }
      }
      
      // Build caption with anime info
      let caption = `*${animeData.title || 'Unknown'}*\n\n`;
      
      if (animeData.episodes) {
        caption += `📺 Episodes: ${animeData.episodes}\n`;
      }
      
      if (animeData.status) {
        caption += `📊 Status: ${animeData.status}\n`;
      }
      
      if (animeData.synopsis) {
        caption += `\n📝 ${animeData.synopsis}\n`;
      }
      
      if (animeData.link) {
        caption += `\n🔗 ${animeData.link}`;
      }
      
      // Send with image if available
      if (imageBuffer) {
        const contentType = 'image/jpeg';
        let extension = 'jpg';
        if (animeData.thumbnail.match(/\.(png|jpg|jpeg)$/i)) {
          const match = animeData.thumbnail.match(/\.(png|jpg|jpeg)$/i);
          extension = match[1].toLowerCase();
        }
        
        const tempDir = getTempDir();
        const timestamp = Date.now();
        const tempImagePath = path.join(tempDir, `anime_${timestamp}.${extension}`);
        
        try {
          fs.writeFileSync(tempImagePath, imageBuffer);
          const finalBuffer = fs.readFileSync(tempImagePath);
          
          await sock.sendMessage(extra.from, {
            image: finalBuffer,
            caption: caption
          }, { quoted: msg });
          
        } finally {
          try {
            deleteTempFile(tempImagePath);
          } catch (cleanupError) {
          }
        }
      } else {
        // Send text only if no image
        const fields = [];
        if (animeData.episodes) fields.push({ label: 'Episodes', value: String(animeData.episodes) });
        if (animeData.status) fields.push({ label: 'Status', value: String(animeData.status) });
        if (animeData.synopsis) fields.push({ label: 'Synopsis', value: String(animeData.synopsis) });
        if (animeData.link) fields.push({ label: 'Link', value: String(animeData.link) });
        await sock.sendMessage(extra.from, { text: stylishMessage(animeData.title || 'Random Anime', fields, XD_FOOTER) });
      }
      
    } catch (error) {
      console.error('Error in random command:', error);
      
      if (error.response?.status === 404) {
        await sock.sendMessage(extra.from, { text: stylishMessage('Random Anime', [{ label: 'Error', value: 'Anime data not found. Please try again.' }], XD_FOOTER) });
      } else if (error.response?.status === 429) {
        await sock.sendMessage(extra.from, { text: stylishMessage('Random Anime', [{ label: 'Error', value: 'Rate limit exceeded. Please try again later.' }], XD_FOOTER) });
      } else if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
        await sock.sendMessage(extra.from, { text: stylishMessage('Random Anime', [{ label: 'Error', value: 'Request timed out. Please try again.' }], XD_FOOTER) });
      } else {
        await sock.sendMessage(extra.from, { text: stylishMessage('Random Anime', [{ label: 'Error', value: `Failed to fetch anime data: ${error.message}` }], XD_FOOTER) });
      }
    }
  }
};

