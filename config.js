// config.js - ESM Version
import dotenv from 'dotenv';
dotenv.config();

const config = {
    // MongoDB Configuration (only this is from process.env)
    MONGODB_URL: process.env.MONGODB_URL || 'mongodb+srv://malikgf:malikgf@cluster0.e806lad.mongodb.net/?appName=Cluster0', // TODO: Heroku env MONGODB_URL set karein
    
    // Fixed Database Name
    DB_NAME: process.env.DB_NAME || 'minibot',
    
    // Collections Configuration
    COLLECTIONS: {
        SESSIONS: 'whatsapp_sessions',
        NUMBERS: 'active_numbers',
        CONFIGS: 'bot_configs'
    },
    
    // Bot Configuration
    AUTO_VIEW_STATUS: 'true',
    AUTO_LIKE_STATUS: 'false',  // ADDED - Auto like status messages
    MENTION_REPLY: 'false',
    AUTO_RECORDING: 'false',
    AUTO_REACT: 'false',
    AUTO_TYPING: 'false',
    ALWAYS_ONLINE: 'false',
    VERSION: '4.0.0 Bᴇᴛᴀ',
    DESCRIPTION: '*© ᴘᴏᴡᴇʀᴇᴅ ʙʏ 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ*',
    ANTI_DELETE_PATH: 'inbox',
    ANTI_DELETE: 'true',
    ANTI_EDIT_PATH: 'inbox',
    ANTI_EDIT: 'true',
    STICKER_NAME: '𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ',
    ANTI_LINK: 'true',
    WELCOME: 'false',
    GOODBYE: 'false',
    WELCOME_MESSAGE: '*_@user joined the group, welcome! 🎉_*',
    GOODBYE_MESSAGE: '*_@user has left the group, we will miss them! 👋_*',
    ADMIN_ACTION: 'false',
    MODE: 'public',
    PREFIX: '.',
    ANTI_CALL: 'false',
    REJECT_MSG: '*Call Rejected Automatically 📵*',
    READ_MESSAGE: 'false',
    AUTO_STATUS_SEEN: 'true',
    OWNER_REACT: 'false',
    OWNER_EMOJIS: ['❤️', '🔥', '👑', '⭐', '💎'],
    REACT_EMOJIS: ['😂', '❤️', '🔥', '👏', '😮', '😢', '🙃', '👍', '🎉', '🤔', '🙏', '😍', '😊', '🥰', '💕', '🤩', '✨', '😎', '🥳', '🙌'],
    LIKE_EMOJIS: ['❤️', '👍', '😮', '😎', '💀'],  // ADDED - Emojis for auto like status
    
    // Bot Identity
    BOT_NAME: '𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ',
    OWNER_NAME: '𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ',
    OWNER_NUMBER: '255716945971',
    DEV: '255756715126',
    IK_IMAGE_PATH: './lib/ERFAN.jpg',
    BOT_IMAGE: 'https://i.ibb.co/dsQcQTmG/MAFIA-ADEEL.jpg',
    
    // Newsletter Configuration
    NEWSLETTER_JID: '120363402252728845@newsletter',
    NEWSLETTER_MESSAGE_ID: '428',  
    
    // System Configuration
    MAX_RETRIES: 3,
    OTP_EXPIRY: 300000,
    ADMIN_LIST_PATH: './admin.json',
    CHANNEL_LINK: 'https://whatsapp.com/channel/0029VbBFf4nEgGfS6bViYQ1O',
    BANNED: [],
    SUDO: ["48503753592860@lid", "48503753592860@lid", "255716945971@s.whatsapp.net", "255756715126@s.whatsapp.net"],
    
    // Default Settings Template
    DEFAULT_SETTINGS: {
        // Status & View Settings
        AUTO_VIEW_STATUS: 'true',
        AUTO_LIKE_STATUS: 'false',  // ADDED - Auto like status (disabled by default)
        MENTION_REPLY: 'false',
        AUTO_STATUS_SEEN: 'true',
        READ_MESSAGE: 'false',
        
        // Auto Actions
        AUTO_RECORDING: 'false',
        AUTO_REACT: 'false',
        AUTO_TYPING: 'false',
        ALWAYS_ONLINE: 'false',
        OWNER_REACT: 'false',
        
        // Anti Features
        ANTI_DELETE: 'true',
        ANTI_DELETE_PATH: 'inbox',
        ANTI_EDIT: 'true',
        ANTI_EDIT_PATH: 'inbox',
        ANTI_CALL: 'false',
        ANTI_LINK: 'true',
        
        // Group Events
        WELCOME: 'false',
        GOODBYE: 'false',
        ADMIN_ACTION: 'false',
        
        // Message Templates
        WELCOME_MESSAGE: '*_@user joined the group, welcome! 🎉_*',
        GOODBYE_MESSAGE: '*_@user has left the group, we will miss them! 👋_*',
        REJECT_MSG: '*Call Rejected Automatically 📵*',
        
        // Bot Identity
        VERSION: '12.0.0 Bᴇᴛᴀ',
        OWNER_NAME: '𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ',
        OWNER_NUMBER: '255716945971',
        DEV: '255756715126',
        DESCRIPTION: '*© ᴘᴏᴡᴇʀᴇᴅ ʙʏ 𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ*',
        STICKER_NAME: '𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ',
        MODE: 'public',
        PREFIX: '.',
        BOT_NAME: '𝐃ʀᴀxᴇɴ-𝐌ɪɴɪ',
        BOT_IMAGE: 'https://i.ibb.co/dsQcQTmG/MAFIA-ADEEL.jpg',
        
        REACT_EMOJIS: ['😂', '❤️', '🔥', '👏', '😮', '😢', '🙃', '👍', '🎉', '🤔', '🙏', '😍', '😊', '🥰', '💕', '🤩', '✨', '😎', '🥳', '🙌'],
        OWNER_EMOJIS: ['❤️', '🔥', '👑', '⭐', '💎'],
        LIKE_EMOJIS: ['❤️', '👍', '😮', '😎', '💀'],  // ADDED - Emojis for auto like
        
        // Lists
        BANNED: [],
        SUDO: ["48503753592860@lid", "48503753592860@lid", "255756715126@s.whatsapp.net", "255756715126@s.whatsapp.net"]
    }
};

export default config;
