/**
 * Religion Commands
 * APIs: bible-api.com | api.alquran.cloud/v1 | vedicscriptures.github.io
 * All free, no API key required.
 */

const axios = require('axios');
const { stylishMessage } = require('../../lib/stylish');
const XD_FOOTER = '> *𝐏ᴏᴡᴇʀᴇᴅ 𝐁ʏ 𝗗𝗥𝗔𝗫𝗘𝗡 𝗠𝗜𝗡𝗜*';

// ── Helpers ────────────────────────────────────────────────────────────────

const QURAN_BASE  = 'https://api.alquran.cloud/v1';
const GITA_BASE   = 'https://vedicscriptures.github.io';
const BIBLE_BASE  = 'https://bible-api.com';

// Quran surah names (1-114) — avoids an extra API round-trip
const SURAH_NAMES = [
  '', 'Al-Fatihah','Al-Baqarah','Ali Imran','An-Nisa','Al-Maidah',
  'Al-Anam','Al-Araf','Al-Anfal','At-Tawbah','Yunus','Hud','Yusuf',
  'Ar-Rad','Ibrahim','Al-Hijr','An-Nahl','Al-Isra','Al-Kahf','Maryam',
  'Ta-Ha','Al-Anbiya','Al-Hajj','Al-Muminun','An-Nur','Al-Furqan',
  'Ash-Shuara','An-Naml','Al-Qasas','Al-Ankabut','Ar-Rum','Luqman',
  'As-Sajdah','Al-Ahzab','Saba','Fatir','Ya-Sin','As-Saffat','Sad',
  'Az-Zumar','Ghafir','Fussilat','Ash-Shura','Az-Zukhruf','Ad-Dukhan',
  'Al-Jathiyah','Al-Ahqaf','Muhammad','Al-Fath','Al-Hujurat','Qaf',
  'Ad-Dhariyat','At-Tur','An-Najm','Al-Qamar','Ar-Rahman','Al-Waqiah',
  'Al-Hadid','Al-Mujadilah','Al-Hashr','Al-Mumtahanah','As-Saf',
  'Al-Jumuah','Al-Munafiqun','At-Taghabun','At-Talaq','At-Tahrim',
  'Al-Mulk','Al-Qalam','Al-Haqqah','Al-Maarij','Nuh','Al-Jinn',
  'Al-Muzzammil','Al-Muddathir','Al-Qiyamah','Al-Insan','Al-Mursalat',
  'An-Naba','An-Naziat','Abasa','At-Takwir','Al-Infitar','Al-Mutaffifin',
  'Al-Inshiqaq','Al-Buruj','At-Tariq','Al-Ala','Al-Ghashiyah','Al-Fajr',
  'Al-Balad','Ash-Shams','Al-Layl','Ad-Duha','Ash-Sharh','At-Tin',
  'Al-Alaq','Al-Qadr','Al-Bayyinah','Az-Zalzalah','Al-Adiyat',
  'Al-Qariah','At-Takathur','Al-Asr','Al-Humazah','Al-Fil','Quraysh',
  'Al-Maun','Al-Kawthar','Al-Kafirun','An-Nasr','Al-Masad','Al-Ikhlas',
  'Al-Falaq','An-Nas'
];

const GITA_CHAPTER_NAMES = [
  '', 'Arjuna Vishada Yoga','Sankhya Yoga','Karma Yoga',
  'Jnana Karma Sanyasa Yoga','Karma Vairagya Yoga','Abhyasa Yoga',
  'Paramahamsa Vijnana Yoga','Aksara Parabrahma Yoga','Raja Vidya Raja Guhya Yoga',
  'Vibhuti Yoga','Visvarupa Darsana Yoga','Bhakti Yoga',
  'Ksetra Ksetrajna Vibhaga Yoga','Gunatraya Vibhaga Yoga',
  'Purusottama Yoga','Daivasura Sampad Vibhaga Yoga',
  'Shraddhatraya Vibhaga Yoga','Moksha Sanyasa Yoga'
];

// ── Exports ────────────────────────────────────────────────────────────────

module.exports = [

  // ════════════════════════════════════════════
  //  BIBLE — look up a verse / passage
  // ════════════════════════════════════════════
  {
    name: 'bible',
    aliases: ['verse', 'scripture', 'bibleverse'],
    category: 'religion',
    description: 'Look up a Bible verse or passage',
    usage: '.bible <reference>  e.g. .bible John 3:16',

    async execute(sock, msg, args, extra) {
      const { react, from } = extra;
      if (!args.length) return sock.sendMessage(from, { text: stylishMessage('📖 The Holy Bible', [
        { label: 'Error', value: 'Usage: .bible John 3:16' }
      ], XD_FOOTER) }, { quoted: msg });
      await react('📖');
      try {
        const ref = args.join(' ').trim();
        const { data } = await axios.get(`${BIBLE_BASE}/${encodeURIComponent(ref)}`);
        await sock.sendMessage(from, { text: stylishMessage('📖 The Holy Bible', [
          { label: 'Reference', value: data.reference },
          { label: 'Translation', value: data.translation_name },
          { label: 'Verses', value: String(data.verses.length) },
          { label: 'Text', value: data.text.trim() }
        ], XD_FOOTER) }, { quoted: msg });
      } catch {
        await sock.sendMessage(from, { text: stylishMessage('📖 The Holy Bible', [
          { label: 'Error', value: 'Could not find that reference. Example: .bible John 3:16' }
        ], XD_FOOTER) }, { quoted: msg });
      }
    }
  },

  // ════════════════════════════════════════════
  //  BIBLELIST — full list of books with image
  // ════════════════════════════════════════════
  {
    name: 'biblelist',
    aliases: ['biblebooks'],
    category: 'religion',
    description: 'Show the complete list of Bible books',
    usage: '.biblelist',

    async execute(sock, msg, args, extra) {
      const { from } = extra;
      const list =
        `📜 *Old Testament (39 books)*\n` +
        `Genesis · Exodus · Leviticus · Numbers · Deuteronomy · Joshua · Judges · Ruth · 1 Samuel · 2 Samuel · 1 Kings · 2 Kings · 1 Chronicles · 2 Chronicles · Ezra · Nehemiah · Esther · Job · Psalms · Proverbs · Ecclesiastes · Song of Solomon · Isaiah · Jeremiah · Lamentations · Ezekiel · Daniel · Hosea · Joel · Amos · Obadiah · Jonah · Micah · Nahum · Habakkuk · Zephaniah · Haggai · Zechariah · Malachi\n\n` +
        `📖 *New Testament (27 books)*\n` +
        `Matthew · Mark · Luke · John · Acts · Romans · 1 Corinthians · 2 Corinthians · Galatians · Ephesians · Philippians · Colossians · 1 Thessalonians · 2 Thessalonians · 1 Timothy · 2 Timothy · Titus · Philemon · Hebrews · James · 1 Peter · 2 Peter · 1 John · 2 John · 3 John · Jude · Revelation`;

      const ot = list.split('\n\n')[0].replace('📜 *Old Testament (39 books)*\n', '');
      const nt = list.split('\n\n')[1].replace('📖 *New Testament (27 books)*\n', '');
      const caption = stylishMessage('📖 Complete Bible Book List', [
        { label: 'Old Testament (39 books)', value: ot },
        { label: 'New Testament (27 books)', value: nt }
      ], XD_FOOTER);
      try {
        await sock.sendMessage(from, {
          image: { url: 'https://i.ibb.co/wNh63MtQ/c8b717c0caae.jpg' },
          caption
        }, { quoted: msg });
      } catch {
        await sock.sendMessage(from, { text: caption }, { quoted: msg });
      }
    }
  },

  // ════════════════════════════════════════════
  //  BIBLERANDOM — random Bible verse
  // ════════════════════════════════════════════
  {
    name: 'biblerandom',
    aliases: ['rvs', 'randomverse', 'devotion'],
    category: 'religion',
    description: 'Get a random Bible verse',
    usage: '.biblerandom',

    async execute(sock, msg, args, extra) {
      const { react, from } = extra;
      await react('🙏');
      // Popular verses pool for random selection
      const verses = [
        'John 3:16','Psalm 23:1','Proverbs 3:5','Romans 8:28',
        'Philippians 4:13','Isaiah 40:31','Jeremiah 29:11','Matthew 6:33',
        'Psalm 46:1','Romans 8:38','Joshua 1:9','1 Corinthians 13:4',
        'Psalm 121:1','John 14:6','Hebrews 11:1','Galatians 5:22',
        'Psalm 27:1','Matthew 5:9','Romans 12:2','2 Timothy 1:7'
      ];
      const ref = verses[Math.floor(Math.random() * verses.length)];
      try {
        const { data } = await axios.get(`${BIBLE_BASE}/${encodeURIComponent(ref)}`);
        await sock.sendMessage(from, { text: stylishMessage('✨ Daily Bible Verse', [
          { label: 'Reference', value: data.reference },
          { label: 'Verse', value: data.text.trim() },
          { label: 'Translation', value: data.translation_name }
        ], XD_FOOTER) }, { quoted: msg });
      } catch {
        await sock.sendMessage(from, { text: stylishMessage('✨ Daily Bible Verse', [
          { label: 'Error', value: 'Could not fetch a verse. Try again.' }
        ], XD_FOOTER) }, { quoted: msg });
      }
    }
  },

  // ════════════════════════════════════════════
  //  QURAN — surah by number (text + audio)
  // ════════════════════════════════════════════
  {
    name: 'quran',
    aliases: ['surah'],
    category: 'religion',
    description: 'Get a Quran surah with English translation and recitation audio',
    usage: '.quran <surah 1-114>',

    async execute(sock, msg, args, extra) {
      const { react, from } = extra;
      const num = parseInt(args[0]);
      if (!args[0] || isNaN(num) || num < 1 || num > 114) {
        return sock.sendMessage(from, { text: stylishMessage('🕌 Quran', [
          { label: 'Error', value: 'Usage: .quran <number> (1–114)' },
          { label: 'Example', value: '.quran 1' }
        ], XD_FOOTER) }, { quoted: msg });
      }
      await react('🕌');
      try {
        // Fetch Arabic + English translation in one call
        const { data } = await axios.get(
          `${QURAN_BASE}/surah/${num}/editions/quran-uthmani,en.sahih`
        );
        const arabic  = data.data[0];
        const english = data.data[1];
        const name    = SURAH_NAMES[num] || arabic.englishName;

        // Build first 3 ayahs preview (WhatsApp has limits)
        const preview = english.ayahs.slice(0, 3)
          .map(a => `[${a.numberInSurah}] ${a.text}`)
          .join('\n');

        await sock.sendMessage(from, { text: stylishMessage(`🕌 Surah ${num}: ${name}`, [
          { label: 'Arabic Name', value: arabic.name },
          { label: 'Revelation', value: arabic.revelationType },
          { label: 'Total Ayahs', value: String(arabic.numberOfAyahs) },
          { label: 'Translation (first 3 ayahs)', value: preview },
          { label: 'Tip', value: `Use .ayah ${num}:<number> for a specific verse` }
        ], XD_FOOTER) }, { quoted: msg });

        // Audio — full surah from CDN (Mishary Alafasy, 128kbps)
        const audioUrl = `https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/${num}.mp3`;
        await sock.sendMessage(from, {
          audio: { url: audioUrl },
          mimetype: 'audio/mp4',
          ptt: true
        }, { quoted: msg });

      } catch (e) {
        await sock.sendMessage(from, { text: stylishMessage('🕌 Quran', [
          { label: 'Error', value: `Error fetching Surah: ${e.message}` }
        ], XD_FOOTER) }, { quoted: msg });
      }
    }
  },

  // ════════════════════════════════════════════
  //  AYAH — single Quran verse
  // ════════════════════════════════════════════
  {
    name: 'ayah',
    aliases: ['verse2', 'qverse'],
    category: 'religion',
    description: 'Get a specific Quran ayah with Arabic and English',
    usage: '.ayah <surah>:<ayah>  e.g. .ayah 2:255',

    async execute(sock, msg, args, extra) {
      const { react, from } = extra;
      const input  = args[0] || '';
      const match  = input.match(/^(\d+):(\d+)$/);
      if (!match) return sock.sendMessage(from, { text: stylishMessage('📿 Quran', [
        { label: 'Error', value: 'Usage: .ayah <surah>:<ayah>' },
        { label: 'Example', value: '.ayah 2:255' }
      ], XD_FOOTER) }, { quoted: msg });

      const [, surahNum, ayahNum] = match;
      await react('📿');
      try {
        const { data } = await axios.get(
          `${QURAN_BASE}/ayah/${surahNum}:${ayahNum}/editions/quran-uthmani,en.sahih`
        );
        const arabic  = data.data[0];
        const english = data.data[1];
        const surahName = SURAH_NAMES[parseInt(surahNum)] || arabic.surah?.englishName || '';

        await sock.sendMessage(from, { text: stylishMessage(`📿 Quran — ${surahName} ${surahNum}:${ayahNum}`, [
          { label: 'Arabic', value: arabic.text },
          { label: 'English (Sahih Int\'l)', value: english.text }
        ], XD_FOOTER) }, { quoted: msg });
      } catch (e) {
        await sock.sendMessage(from, { text: stylishMessage('📿 Quran', [
          { label: 'Error', value: 'Could not find that ayah. Check: surah (1–114), ayah number.' },
          { label: 'Details', value: e.message }
        ], XD_FOOTER) }, { quoted: msg });
      }
    }
  },

  // ════════════════════════════════════════════
  //  QURANRANDOM — random Quran ayah
  // ════════════════════════════════════════════
  {
    name: 'quranrandom',
    aliases: ['randomayah', 'qrandom'],
    category: 'religion',
    description: 'Get a random Quran ayah',
    usage: '.quranrandom',

    async execute(sock, msg, args, extra) {
      const { react, from } = extra;
      await react('🌙');
      // Random ayah number 1-6236
      const ayah = Math.floor(Math.random() * 6236) + 1;
      try {
        const { data } = await axios.get(
          `${QURAN_BASE}/ayah/${ayah}/editions/quran-uthmani,en.sahih`
        );
        const arabic  = data.data[0];
        const english = data.data[1];
        const ref     = `${arabic.surah.number}:${arabic.numberInSurah}`;
        const name    = SURAH_NAMES[arabic.surah.number] || arabic.surah.englishName;

        await sock.sendMessage(from, { text: stylishMessage(`🌙 Random Ayah — ${name} (${ref})`, [
          { label: 'Arabic', value: arabic.text },
          { label: 'English', value: english.text }
        ], XD_FOOTER) }, { quoted: msg });
      } catch (e) {
        await sock.sendMessage(from, { text: stylishMessage('🌙 Random Ayah', [
          { label: 'Error', value: `Error: ${e.message}` }
        ], XD_FOOTER) }, { quoted: msg });
      }
    }
  },

  // ════════════════════════════════════════════
  //  GITA — Bhagavad Gita shlok
  // ════════════════════════════════════════════
  {
    name: 'gita',
    aliases: ['bhagavadgita', 'shlok', 'slok'],
    category: 'religion',
    description: 'Get a Bhagavad Gita shlok with Sanskrit, transliteration and meaning',
    usage: '.gita <chapter>:<verse>  e.g. .gita 2:47',

    async execute(sock, msg, args, extra) {
      const { react, from } = extra;
      const input  = args[0] || '';
      const match  = input.match(/^(\d+):(\d+)$/);
      if (!match) return sock.sendMessage(from, { text: stylishMessage('🪔 Bhagavad Gita', [
        { label: 'Error', value: 'Usage: .gita <chapter>:<verse> — Example: .gita 2:47 (18 chapters)' }
      ], XD_FOOTER) }, { quoted: msg });

      const [, ch, sl] = match;
      await react('🪔');
      try {
        const { data } = await axios.get(`${GITA_BASE}/slok/${ch}/${sl}`);
        if (!data || !data.slok) return sock.sendMessage(from, { text: stylishMessage('🪔 Bhagavad Gita', [
          { label: 'Error', value: 'Verse not found. Check chapter (1–18) and verse number.' }
        ], XD_FOOTER) }, { quoted: msg });

        const chapterName = GITA_CHAPTER_NAMES[parseInt(ch)] || `Chapter ${ch}`;
        const meaning = data.tej?.ht || data.siva?.et || data.purohit?.et || data.gambir?.et || '_(no English meaning available)_';

        await sock.sendMessage(from, { text: stylishMessage(`🪔 Bhagavad Gita ${ch}.${sl} — ${chapterName}`, [
          { label: 'Sanskrit', value: data.slok },
          { label: 'Transliteration', value: data.transliteration || '—' },
          { label: 'Meaning', value: meaning }
        ], XD_FOOTER) }, { quoted: msg });
      } catch (e) {
        await sock.sendMessage(from, { text: stylishMessage('🪔 Bhagavad Gita', [
          { label: 'Error', value: `Error fetching shlok: ${e.message}` }
        ], XD_FOOTER) }, { quoted: msg });
      }
    }
  },

  // ════════════════════════════════════════════
  //  GITARANDOM — random Gita shlok
  // ════════════════════════════════════════════
  {
    name: 'gitarandom',
    aliases: ['randomshlok', 'krishna'],
    category: 'religion',
    description: 'Get a random Bhagavad Gita shlok',
    usage: '.gitarandom',

    async execute(sock, msg, args, extra) {
      const { react, from } = extra;
      await react('🪔');
      // Verses per chapter
      const chapterVerses = [0,47,72,43,42,29,47,30,28,34,42,55,20,35,27,20,24,28,78];
      const ch = Math.floor(Math.random() * 18) + 1;
      const sl = Math.floor(Math.random() * chapterVerses[ch]) + 1;
      try {
        const { data } = await axios.get(`${GITA_BASE}/slok/${ch}/${sl}`);
        if (!data?.slok) return sock.sendMessage(from, { text: stylishMessage('🪔 Bhagavad Gita', [
          { label: 'Error', value: 'Could not fetch a shlok. Try again.' }
        ], XD_FOOTER) }, { quoted: msg });

        const meaning = data.tej?.ht || data.siva?.et || data.purohit?.et || '_(no meaning available)_';
        const chapterName = GITA_CHAPTER_NAMES[ch] || `Chapter ${ch}`;

        await sock.sendMessage(from, { text: stylishMessage(`🪔 Bhagavad Gita ${ch}.${sl} — ${chapterName}`, [
          { label: 'Sanskrit', value: data.slok },
          { label: 'Meaning', value: meaning }
        ], XD_FOOTER) }, { quoted: msg });
      } catch (e) {
        await sock.sendMessage(from, { text: stylishMessage('🪔 Bhagavad Gita', [
          { label: 'Error', value: `Error: ${e.message}` }
        ], XD_FOOTER) }, { quoted: msg });
      }
    }
  },

  // ════════════════════════════════════════════
  //  GITACHAPTER — summary of a Gita chapter
  // ════════════════════════════════════════════
  {
    name: 'gitachapter',
    aliases: ['gitainfo', 'chapter'],
    category: 'religion',
    description: 'Get summary and details of a Bhagavad Gita chapter',
    usage: '.gitachapter <1-18>',

    async execute(sock, msg, args, extra) {
      const { react, from } = extra;
      const ch = parseInt(args[0]);
      if (!args[0] || isNaN(ch) || ch < 1 || ch > 18) {
        return sock.sendMessage(from, { text: stylishMessage('📚 Bhagavad Gita', [
          { label: 'Error', value: 'Usage: .gitachapter <number> (1–18)' }
        ], XD_FOOTER) }, { quoted: msg });
      }
      await react('📚');
      try {
        const { data } = await axios.get(`${GITA_BASE}/chapter/${ch}`);
        if (!data) return sock.sendMessage(from, { text: stylishMessage('📚 Bhagavad Gita', [
          { label: 'Error', value: 'Chapter not found.' }
        ], XD_FOOTER) }, { quoted: msg });

        await sock.sendMessage(from, { text: stylishMessage(`📚 Bhagavad Gita — Chapter ${ch}`, [
          { label: 'Name', value: data.translation || GITA_CHAPTER_NAMES[ch] },
          { label: 'Sanskrit', value: data.name || '—' },
          { label: 'Transliteration', value: data.transliteration || '—' },
          { label: 'Total Verses', value: String(data.verses_count || '—') },
          { label: 'Summary', value: (data.summary?.en || '—').slice(0, 700) }
        ], XD_FOOTER) }, { quoted: msg });
      } catch (e) {
        await sock.sendMessage(from, { text: stylishMessage('📚 Bhagavad Gita', [
          { label: 'Error', value: `Error: ${e.message}` }
        ], XD_FOOTER) }, { quoted: msg });
      }
    }
  }

];
