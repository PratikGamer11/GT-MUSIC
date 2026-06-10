// deploy-commands.js - Instant Slash Command Deployer
// This script registers commands FASTER using Guild-specific deployment

// Load environment variables
require('dotenv').config();

const { REST, Routes, ApplicationCommandOptionType } = require('discord.js');

// Get configuration from .env file
const BOT_TOKEN = process.env.DISCORD_TOKEN;
const GUILD_ID = process.env.GUILD_ID;
const CLIENT_ID = process.env.CLIENT_ID;

// Validate configuration
if (!BOT_TOKEN || !GUILD_ID || !CLIENT_ID) {
    console.error('❌ ERROR: Missing configuration in .env file!');
    console.error('Make sure you have DISCORD_TOKEN, GUILD_ID, and CLIENT_ID set.');
    process.exit(1);
}

// Complete slash commands definition
const commands = [
    {
        name: 'connect',
        description: 'Bot ko apne Voice Channel mein bulao'
    },
    {
        name: 'disconnect',
        description: 'Bot ko Voice Channel se bhagao'
    },
    {
        name: 'play',
        description: 'Koi bhi gaana ya YouTube link bajao',
        options: [
            {
                name: 'query',
                description: 'Gaane ka naam ya YouTube URL',
                type: ApplicationCommandOptionType.String,
                required: true
            }
        ]
    },
    {
        name: 'stop',
        description: 'Gaana band karo aur queue saaf karo'
    },
    {
        name: 'pause',
        description: 'Gaana pause karo'
    },
    {
        name: 'resume',
        description: 'Gaana wapas chalao'
    },
    {
        name: 'skip',
        description: 'Agla gaana bajao'
    },
    {
        name: 'volume',
        description: 'Awaaz kam ya zyada karo',
        options: [
            {
                name: 'level',
                description: 'Volume level (0-100)',
                type: ApplicationCommandOptionType.Integer,
                required: true,
                minValue: 0,
                maxValue: 100
            }
        ]
    },
    {
        name: 'queue',
        description: 'Queue mein kitne gaane hain dekho'
    }
];

// Initialize REST client
const rest = new REST({ version: '10' }).setToken(BOT_TOKEN);

// Main deployment function
(async () => {
    try {
        console.log('🚀 Discord Slash Commands Deployer');
        console.log('================================');
        console.log(`📋 Bot Token: ${BOT_TOKEN.substring(0, 10)}...`);
        console.log(`🏠 Guild ID: ${GUILD_ID}`);
        console.log(`🤖 Client ID: ${CLIENT_ID}`);
        console.log('================================\n');
        
        console.log('⏳ Registering slash commands on Discord API...\n');

        // Guild-specific deployment (INSTANT - No 1-hour wait)
        const data = await rest.put(
            Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
            { body: commands }
        );

        console.log('================================');
        console.log('✅ SUCCESS! Commands deployed instantly!');
        console.log(`📊 Total Commands Registered: ${data.length}`);
        console.log('================================\n');
        
        // List all registered commands
        console.log('📝 Registered Commands:');
        data.forEach((cmd, index) => {
            console.log(`  ${index + 1}. /${cmd.name} - ${cmd.description}`);
        });
        console.log('\n🎉 Your commands are now LIVE in your server!');
        console.log('⚠️  Note: If you can\'t see commands, rejoin your Discord client.\n');
        
    } catch (error) {
        console.error('\n❌ Deployment Failed!');
        console.error('Error Details:', error.message);
        
        // Provide helpful troubleshooting tips
        if (error.message.includes('401')) {
            console.error('\n💡 TIP: Your bot token is invalid. Check your .env file.');
        } else if (error.message.includes('403')) {
            console.error('\n💡 TIP: Missing permissions. Make sure bot has "applications.commands" scope.');
        } else if (error.message.includes('404')) {
            console.error('\n💡 TIP: Guild or Client ID is wrong. Double-check your IDs.');
        }
        
        process.exit(1);
    }
})();