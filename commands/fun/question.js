const axios = require('axios');
const { stylishMessage } = require('../../lib/stylish');

module.exports = {
  name: 'question',
  aliases: ['randomq'],
  category: 'fun',
  description: 'Get a random trivia question',
  usage: '.question',

  async execute(sock, msg, args, extra) {
    await extra.react('❓');
    try {
      const { data } = await axios.get(
        'https://opentdb.com/api.php?amount=1&type=multiple&encode=url3986'
      );

      if (data.response_code !== 0 || !data.results?.length) {
        return sock.sendMessage(extra.from, { text: stylishMessage('Error', [
        { label: 'Message', value: 'Could not fetch a question. Try again.' },
      ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
      }

      const q = data.results[0];

      // Decode URL-encoded strings
      const decode = (str) => decodeURIComponent(str);

      const question  = decode(q.question);
      const category  = decode(q.category);
      const difficulty = decode(q.difficulty);
      const correct   = decode(q.correct_answer);

      // Shuffle all 4 options
      const options = [correct, ...q.incorrect_answers.map(decode)]
        .sort(() => Math.random() - 0.5);

      const labels = ['🅰️', '🅱️', '🅲️', '🅳️'];
      const optionList = options.map((opt, i) => `${labels[i]} ${opt}`).join('\n');

      // Find which label is the correct answer
      const correctLabel = labels[options.indexOf(correct)];

      await sock.sendMessage(extra.from, { text: stylishMessage('Random Question', [
        { label: 'Category', value: category },
        { label: 'Difficulty', value: difficulty },
        { label: 'Question', value: question },
        { label: 'Options', value: optionList },
        { label: 'Answer', value: `||✅ Answer: ${correctLabel} ${correct}||` },
      ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(extra.from, { text: stylishMessage('Error', [
          { label: 'Message', value: e.message },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
    }
  }
};
