/**
 * Bomb Game - Interactive number guessing game
 * Thanks To Kasan
 */

// Store game state per user
const gameState = new Map();

const { stylishMessage } = require('../../lib/stylish');

module.exports = {
  gameState, // Export for handler access
  name: 'bomb',
  aliases: ['bom'],
  category: 'fun',
  description: 'Play bomb game - pick numbers 1-9, avoid the bomb!',
  usage: '.bomb',
  
  async execute(sock, msg, args, extra) {
    try {
      const sender = extra.sender;
      const timeout = 180000; // 3 minutes
      
      // Check if user already has an active game
      if (gameState.has(sender)) {
        const game = gameState.get(sender);
        
        // Check if user wants to surrender
        const text = msg.message?.conversation || 
                     msg.message?.extendedTextMessage?.text || 
                     '';
        
        if (text.toLowerCase().trim() === 'suren' || text.toLowerCase().trim() === 'surrender') {
          const bombBox = game.array.find(v => v.emot === '💥');
          await sock.sendMessage(extra.from, { text: stylishMessage('Surrendered', [
            { label: 'Result', value: `You surrendered! The bomb was in box number ${bombBox.number}.` },
          ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: game.msg });
          clearTimeout(game.timeoutId);
          gameState.delete(sender);
          return;
        }
        
        // Check if user sent a number (1-9)
        const number = parseInt(text.trim());
        if (isNaN(number) || number < 1 || number > 9) {
          return; // Ignore non-number messages during game
        }
        
        // Find the box at this position
        const selectedBox = game.array.find(v => v.position === number);
        if (!selectedBox || selectedBox.state) {
          return; // Box already opened or invalid
        }
        
        // Mark box as opened
        selectedBox.state = true;
        
        // Check if it's the bomb
        if (selectedBox.emot === '💥') {
          // Game over - hit the bomb!
          let board = '';
          for (let i = 0; i < game.array.length; i += 3) {
            board += game.array.slice(i, i + 3).map(v => v.emot).join('') + '\n';
          }
          await sock.sendMessage(extra.from, { text: stylishMessage('Bomb Exploded', [
            { label: 'Result', value: `You selected box number ${selectedBox.number} and... BOOM! Game Over! Points deducted.` },
            { label: 'Final Board', value: board.trim() },
          ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: game.msg });
          clearTimeout(game.timeoutId);
          gameState.delete(sender);
          return;
        }
        
        // Check if all safe boxes are opened (win condition)
        const safeBoxes = game.array.filter(v => v.emot === '✅');
        const openedSafeBoxes = safeBoxes.filter(v => v.state);
        
        if (openedSafeBoxes.length === safeBoxes.length) {
          // Win! All safe boxes opened
          let board = '';
          for (let i = 0; i < game.array.length; i += 3) {
            board += game.array.slice(i, i + 3).map(v => v.emot).join('') + '\n';
          }
          await sock.sendMessage(extra.from, { text: stylishMessage('You Win', [
            { label: 'Result', value: 'Congratulations! You successfully opened all safe boxes!' },
            { label: 'Final Board', value: board.trim() },
            { label: 'Points', value: 'Points added!' },
          ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: game.msg });
          clearTimeout(game.timeoutId);
          gameState.delete(sender);
          return;
        }
        
        // Update game board
        let board = '';
        for (let i = 0; i < game.array.length; i += 3) {
          board += game.array.slice(i, i + 3).map(v => v.state ? v.emot : v.number).join('') + '\n';
        }
        await sock.sendMessage(extra.from, { text: stylishMessage('Bomb Game', [
          { label: 'Opened', value: `Box number ${selectedBox.number} opened: ${selectedBox.emot}` },
          { label: 'Board', value: board.trim() },
          { label: 'Timeout', value: `${((timeout / 1000) / 60)} minutes` },
          { label: 'Hint', value: 'Send a number 1-9 to open a box. Type suren to surrender.' },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: game.msg });
        return;
      }
      
      // Start new game
      const bom = ['💥', '✅', '✅', '✅', '✅', '✅', '✅', '✅', '✅'].sort(() => Math.random() - 0.5);
      const number = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣'];
      const array = bom.map((v, i) => ({
        emot: v,
        number: number[i],
        position: i + 1,
        state: false
      }));
      
      let board = '';
      for (let i = 0; i < array.length; i += 3) {
        board += array.slice(i, i + 3).map(v => v.state ? v.emot : v.number).join('') + '\n';
      }
      const gameMsg = await sock.sendMessage(extra.from, {
        text: stylishMessage('Bomb Game', [
          { label: 'Board', value: board.trim() },
          { label: 'Timeout', value: `${((timeout / 1000) / 60)} minutes` },
          { label: 'Hint', value: 'Send a number 1-9 to open a box. If you get the bomb, points will be deducted. Type suren to surrender.' },
        ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*'),
        contextInfo: {
          externalAdReply: {
            title: "Bomb Game",
            body: 'Avoid the bomb!',
            thumbnailUrl: "https://telegra.ph/file/b3138928493e78b55526f.jpg",
            sourceUrl: "",
            mediaType: 1,
            renderLargerThumbnail: true
          }
        }
      }, { quoted: msg });
      
      // Set timeout
      const timeoutId = setTimeout(() => {
        if (gameState.has(sender)) {
          const game = gameState.get(sender);
          const bombBox = game.array.find(v => v.emot === '💥');
          sock.sendMessage(extra.from, {
            text: stylishMessage("Time's Up", [
              { label: 'Result', value: `The bomb was in box number ${bombBox.number}.` },
            ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*'),
          }, { quoted: game.msg });
          gameState.delete(sender);
        }
      }, timeout);
      
      // Store game state
      gameState.set(sender, {
        msg: gameMsg,
        array: array,
        timeoutId: timeoutId
      });
      
      // Cleanup game state after timeout + 1 minute
      setTimeout(() => {
        if (gameState.has(sender)) {
          gameState.delete(sender);
        }
      }, timeout + 60000);
      
    } catch (error) {
      console.error('Error in bomb command:', error);
      return sock.sendMessage(extra.from, { text: stylishMessage('Error', [
        { label: 'Message', value: error.message || 'Unknown error occurred' },
      ], '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*') }, { quoted: msg });
    }
  },
};

