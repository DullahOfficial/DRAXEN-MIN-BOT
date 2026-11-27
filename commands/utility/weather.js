/**
 * Weather Command - Get weather information using OpenWeather API
 */

const axios = require('axios');
const { getBotNameSync } = require('../../lib/botIdentity');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';
const { sendButtons } = require('gifted-btns');
const database = require('../../database');

module.exports = {
  name: 'weather',
  aliases: ['w', 'clima'],
  category: 'utility',
  description: 'Get weather for a city',
  usage: '.weather <city>',

  async execute(sock, msg, args, extra) {
    try {
      if (args.length === 0) {
        return sock.sendMessage(extra.from, { text: stylishMessage('🌤️ Weather', [
        { label: 'Error', value: 'Please provide a city name!' },
        { label: 'Example', value: '.weather London' }
      ], XD_FOOTER) }, { quoted: msg });
      }

      const city = args.join(' ');
      const apiKey = '4902c0f2550f58298ad4146a92b65e10';

      await sock.sendMessage(extra.from, { react: { text: '⏳', key: msg.key } });

      const { data: w } = await axios.get(
        `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${apiKey}&units=metric`
      );

      // Wind direction from degrees
      const getWindDir = (deg) => {
        const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
        return dirs[Math.round(deg / 45) % 8];
      };

      // Sunrise & sunset formatting
      const formatTime = (unix) => {
        const d = new Date(unix * 1000);
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Karachi' });
      };

      const text = stylishMessage('🌤️ Weather Info', [
        { label: 'City', value: `${w.name}, ${w.sys.country}` },
        { label: 'Coordinates', value: `${w.coord.lat}°N, ${w.coord.lon}°E` },
        { label: 'Weather', value: w.weather[0].main },
        { label: 'Description', value: w.weather[0].description.charAt(0).toUpperCase() + w.weather[0].description.slice(1) },
        { label: 'Temp', value: `${w.main.temp}°C` },
        { label: 'Feels Like', value: `${w.main.feels_like}°C` },
        { label: 'Max', value: `${w.main.temp_max}°C` },
        { label: 'Min', value: `${w.main.temp_min}°C` },
        { label: 'Humidity', value: `${w.main.humidity}%` },
        { label: 'Wind', value: `${w.wind.speed} m/s ${getWindDir(w.wind.deg)}` },
        { label: 'Visibility', value: `${(w.visibility / 1000).toFixed(1)} km` },
        { label: 'Pressure', value: `${w.main.pressure} hPa` },
        { label: 'Sunrise', value: formatTime(w.sys.sunrise) },
        { label: 'Sunset', value: formatTime(w.sys.sunset) }
      ], XD_FOOTER);

      await sock.sendMessage(extra.from, { react: { text: '✅', key: msg.key } });

      await sendButtons(sock, extra.from, {
        text,
        footer: `> Powered by ${getBotNameSync()}`,
        buttons: [
          {
            name: 'cta_url',
            buttonParamsJson: JSON.stringify({
              display_text: '🌍 Full Forecast',
              url: `https://openweathermap.org/city/${w.id}`
            })
          },
          {
            name: 'cta_copy',
            buttonParamsJson: JSON.stringify({
              display_text: '📋 Copy City Name',
              copy_code: `${w.name}, ${w.sys.country}`
            })
          }
        ]
      }, { quoted: msg });

    } catch (error) {
      console.error('WEATHER ERROR:', error);
      await sock.sendMessage(extra.from, { react: { text: '❌', key: msg.key } });

      if (error.response?.status === 404) {
        await sock.sendMessage(extra.from, { text: stylishMessage('🌤️ Weather', [
        { label: 'Error', value: `City "${args.join(' ')}" not found!` },
        { label: 'Tip', value: 'Check the spelling and try again.' }
      ], XD_FOOTER) }, { quoted: msg });
      } else if (error.response?.status === 401) {
        await sock.sendMessage(extra.from, { text: stylishMessage('🌤️ Weather', [
        { label: 'Error', value: 'Invalid API key!' }
      ], XD_FOOTER) }, { quoted: msg });
      } else {
        await sock.sendMessage(extra.from, { text: stylishMessage('🌤️ Weather', [
        { label: 'Error', value: 'Failed to fetch weather: ' + (error.message || 'Unknown error') }
      ], XD_FOOTER) }, { quoted: msg });
      }
    }
  }
};
