// index.js - Discord Music Bot with FFmpeg Fix
require('dotenv').config();

// ==================== FFMPEG FIX ====================
// This ensures discord-player can find FFmpeg
try {
    const ffmpegStatic = require('ffmpeg-static');
    process.env.FFMPEG_PATH = ffmpegStatic;
    console.log('✅ FFmpeg path set to:', ffmpegStatic);
} catch (error) {
    console.error('⚠️ ffmpeg-static not found, using system FFmpeg');
    console.error('Install with: npm install ffmpeg-static');
}

// ==================== IMPORTS ====================
const { 
    Client, 
    GatewayIntentBits, 
    EmbedBuilder, 
    ActionRowBuilder, 
    ButtonBuilder, 
    ButtonStyle,
    SlashCommandBuilder 
} = require('discord.js');

const { Player, QueryType } = require('discord-player');
const { DefaultExtractors } = require('@discord-player/extractor');

// Validate environment variables
if (!process.env.DISCORD_TOKEN) {
    console.error('❌ DISCORD_TOKEN missing in .env file!');
    process.exit(1);
}

// ==================== CLIENT INITIALIZATION ====================
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.MessageContent
    ]
});

// ==================== PLAYER INITIALIZATION ====================
const player = new Player(client, {
    ytdlOptions: {
        highWaterMark: 1 << 30,
        quality: 'highestaudio',
        filter: 'audioonly'
    }
});

// Track player messages
const playerMessages = new Map();

// ==================== EXTRACTOR REGISTRATION ====================
async function initializeExtractors() {
    try {
        await player.extractors.loadMulti(DefaultExtractors);
        console.log('✅ Extractors loaded successfully');
    } catch (error) {
        console.error('❌ Extractor loading failed:', error.message);
        if (error.message.includes('TypeError: identifier')) {
            console.log('💡 Fix: npm install @discord-player/extractor@latest');
        }
    }
}

// ==================== SLASH COMMANDS REGISTRATION ====================
async function registerCommands() {
    const commands = [
        new SlashCommandBuilder()
            .setName('connect')
            .setDescription('Bot ko apne Voice Channel mein bulao'),
        
        new SlashCommandBuilder()
            .setName('disconnect')
            .setDescription('Bot ko Voice Channel se bhagao'),
        
        new SlashCommandBuilder()
            .setName('play')
            .setDescription('Koi bhi gaana ya YouTube link bajao')
            .addStringOption(option =>
                option.setName('query')
                    .setDescription('Gaane ka naam ya YouTube URL')
                    .setRequired(true)),
        
        new SlashCommandBuilder()
            .setName('stop')
            .setDescription('Gaana band karo aur queue saaf karo'),
        
        new SlashCommandBuilder()
            .setName('pause')
            .setDescription('Gaana pause karo'),
        
        new SlashCommandBuilder()
            .setName('resume')
            .setDescription('Gaana wapas chalao'),
        
        new SlashCommandBuilder()
            .setName('skip')
            .setDescription('Agla gaana bajao'),
        
        new SlashCommandBuilder()
            .setName('volume')
            .setDescription('Awaaz kam ya zyada karo')
            .addIntegerOption(option =>
                option.setName('level')
                    .setDescription('Volume level (0-100)')
                    .setRequired(true)
                    .setMinValue(0)
                    .setMaxValue(100)),
        
        new SlashCommandBuilder()
            .setName('queue')
            .setDescription('Queue mein kitne gaane hain dekho')
    ];

    try {
        await client.application.commands.set(commands);
        console.log('✅ Slash commands registered globally');
    } catch (error) {
        console.error('❌ Command registration failed:', error);
    }
}

// ==================== EVENT: BOT READY ====================
client.once('ready', async () => {
    console.log('╔══════════════════════════════════════╗');
    console.log(`║ 🎵 ${client.user.tag} is Online!`);
    console.log(`║ 📊 Serving: ${client.guilds.cache.size} servers`);
    console.log('╚══════════════════════════════════════╝');
    
    await registerCommands();
    await initializeExtractors();
    
    console.log('✅ Bot fully initialized and ready!');
});

// ==================== EVENT: INTERACTIONS ====================
client.on('interactionCreate', async (interaction) => {
    if (interaction.isChatInputCommand()) {
        await handleCommand(interaction);
    } else if (interaction.isButton()) {
        await handleButton(interaction);
    }
});

// ==================== COMMAND HANDLER ====================
async function handleCommand(interaction) {
    const { commandName } = interaction;
    const musicCommands = ['play', 'stop', 'pause', 'resume', 'skip', 'volume', 'queue'];
    
    if (musicCommands.includes(commandName)) {
        if (!interaction.member.voice.channel) {
            return interaction.reply({
                content: '❌ **Pehle kisi Voice Channel mein aao!**',
                ephemeral: true
            });
        }
        
        const permissions = interaction.member.voice.channel.permissionsFor(client.user);
        if (!permissions.has('Connect') || !permissions.has('Speak')) {
            return interaction.reply({
                content: '❌ **Mujhe Connect aur Speak permission chahiye!**',
                ephemeral: true
            });
        }
    }

    try {
        switch (commandName) {
            case 'connect': await handleConnect(interaction); break;
            case 'disconnect': await handleDisconnect(interaction); break;
            case 'play': await handlePlay(interaction); break;
            case 'stop': await handleStop(interaction); break;
            case 'pause': await handlePause(interaction); break;
            case 'resume': await handleResume(interaction); break;
            case 'skip': await handleSkip(interaction); break;
            case 'volume': await handleVolume(interaction); break;
            case 'queue': await handleQueue(interaction); break;
        }
    } catch (error) {
        console.error(`Command Error [${commandName}]:`, error);
        const reply = interaction.deferred 
            ? interaction.editReply({ content: '❌ Kuch error aa gaya!' })
            : interaction.reply({ content: '❌ Kuch error aa gaya!', ephemeral: true });
        await reply.catch(console.error);
    }
}

// ==================== COMMAND FUNCTIONS ====================
async function handleConnect(interaction) {
    if (!interaction.member.voice.channel) {
        return interaction.reply({ content: '❌ **Pehle Voice Channel join karo!**', ephemeral: true });
    }

    const queue = player.nodes.create(interaction.guild, {
        metadata: {
            channel: interaction.channel,
            voiceChannel: interaction.member.voice.channel
        },
        volume: 70,
        leaveOnEnd: true,
        leaveOnEndCooldown: 30000,
        leaveOnEmpty: true,
        leaveOnEmptyCooldown: 60000
    });

    try {
        if (!queue.connection) {
            await queue.connect(interaction.member.voice.channel);
        }
        await interaction.reply(`✅ **${interaction.member.voice.channel.name} mein aa gaya!** 🎵`);
    } catch (error) {
        console.error('Connect error:', error);
        await interaction.reply({ content: '❌ Voice Channel join nahi kar paya!', ephemeral: true });
    }
}

async function handleDisconnect(interaction) {
    const queue = player.nodes.get(interaction.guild);
    if (queue) {
        queue.delete();
        playerMessages.delete(interaction.guild.id);
    }
    await interaction.reply('👋 **Alvida! Phir milenge!**');
}

async function handlePlay(interaction) {
    await interaction.deferReply();
    const query = interaction.options.getString('query');
    
    try {
        const searchResult = await player.search(query, {
            requestedBy: interaction.user,
            searchEngine: QueryType.AUTO
        });

        if (!searchResult.hasTracks()) {
            return interaction.editReply(`❌ **"${query}" ke liye kuch nahi mila!**`);
        }

        const queue = player.nodes.create(interaction.guild, {
            metadata: {
                channel: interaction.channel,
                voiceChannel: interaction.member.voice.channel
            },
            volume: 70,
            leaveOnEnd: true,
            leaveOnEndCooldown: 30000,
            leaveOnEmpty: true,
            leaveOnEmptyCooldown: 60000,
            bufferingTimeout: 0
        });

        if (!queue.connection) {
            await queue.connect(interaction.member.voice.channel);
        }

        if (searchResult.playlist) {
            queue.addTrack(searchResult.tracks);
            await interaction.editReply(`✅ **Playlist add hui:** ${searchResult.playlist.title} (${searchResult.tracks.length} gaane)`);
        } else {
            queue.addTrack(searchResult.tracks[0]);
            await interaction.editReply(`✅ **Queue mein add kiya:** ${searchResult.tracks[0].title}`);
        }

        if (!queue.isPlaying()) {
            await queue.node.play();
        }
    } catch (error) {
        console.error('Play error:', error);
        await interaction.editReply('❌ **Gaana play nahi ho paya! FFmpeg install karo.**');
    }
}

async function handleStop(interaction) {
    const queue = player.nodes.get(interaction.guild);
    if (!queue?.isPlaying()) {
        return interaction.reply({ content: '❌ **Kuch nahi baj raha!**', ephemeral: true });
    }
    queue.delete();
    playerMessages.delete(interaction.guild.id);
    await interaction.reply('⏹️ **Gaana band kiya aur queue saaf kiya!**');
}

async function handlePause(interaction) {
    const queue = player.nodes.get(interaction.guild);
    if (!queue?.isPlaying()) return interaction.reply({ content: '❌ **Kuch nahi baj raha!**', ephemeral: true });
    if (queue.node.isPaused()) return interaction.reply({ content: '⚠️ **Gaana pehle se pause hai!**', ephemeral: true });
    queue.node.pause();
    await interaction.reply('⏸️ **Gaana pause kar diya!**');
}

async function handleResume(interaction) {
    const queue = player.nodes.get(interaction.guild);
    if (!queue?.isPlaying()) return interaction.reply({ content: '❌ **Kuch nahi baj raha!**', ephemeral: true });
    if (!queue.node.isPaused()) return interaction.reply({ content: '⚠️ **Gaana pause nahi hai!**', ephemeral: true });
    queue.node.resume();
    await interaction.reply('▶️ **Gaana wapas chalu!**');
}

async function handleSkip(interaction) {
    const queue = player.nodes.get(interaction.guild);
    if (!queue?.isPlaying()) return interaction.reply({ content: '❌ **Kuch nahi baj raha!**', ephemeral: true });
    const currentTrack = queue.currentTrack;
    queue.node.skip();
    await interaction.reply(`⏭️ **Skip kiya:** ${currentTrack.title}`);
}

async function handleVolume(interaction) {
    const queue = player.nodes.get(interaction.guild);
    if (!queue?.isPlaying()) return interaction.reply({ content: '❌ **Kuch nahi baj raha!**', ephemeral: true });
    const volume = interaction.options.getInteger('level');
    queue.node.setVolume(volume);
    await interaction.reply(`🔊 **Volume set to ${volume}%**`);
}

async function handleQueue(interaction) {
    const queue = player.nodes.get(interaction.guild);
    if (!queue?.isPlaying()) return interaction.reply({ content: '❌ **Kuch nahi baj raha!**', ephemeral: true });

    const currentTrack = queue.currentTrack;
    const upcomingTracks = queue.tracks.data.slice(0, 10);
    
    const embed = new EmbedBuilder()
        .setColor('#1DB954')
        .setTitle('🎵 Music Queue')
        .setDescription(`**Abhi baj raha hai:** ${currentTrack.title} (${currentTrack.duration})`)
        .addFields({
            name: `📋 Aane wale gaane (${queue.tracks.data.length} total)`,
            value: upcomingTracks.length > 0 
                ? upcomingTracks.map((track, index) => 
                    `**${index + 1}.** ${track.title} (${track.duration})`).join('\n')
                : 'Koi upcoming gaane nahi hai'
        })
        .setTimestamp();

    await interaction.reply({ embeds: [embed] });
}

// ==================== BUTTON HANDLER ====================
async function handleButton(interaction) {
    await interaction.deferUpdate();
    
    const queue = player.nodes.get(interaction.guild);
    if (!queue) {
        return interaction.editReply({ content: '❌ Queue exist nahi karti!', components: [] }).catch(() => {});
    }

    try {
        switch (interaction.customId) {
            case 'pause_resume':
                queue.node.isPaused() ? queue.node.resume() : queue.node.pause();
                break;
            case 'skip':
                if (queue.isPlaying()) queue.node.skip();
                break;
            case 'stop':
                queue.delete();
                playerMessages.delete(interaction.guild.id);
                return interaction.editReply({ content: '⏹️ **Band kar diya!**', embeds: [], components: [] }).catch(() => {});
            case 'vol_up':
                queue.node.setVolume(Math.min(queue.node.volume + 10, 100));
                break;
            case 'vol_down':
                queue.node.setVolume(Math.max(queue.node.volume - 10, 0));
                break;
        }
        
        if (queue.currentTrack) {
            await updatePlayerMessage(interaction, queue);
        }
    } catch (error) {
        console.error('Button error:', error);
    }
}

// ==================== PLAYER UI UPDATER ====================
async function updatePlayerMessage(interaction, queue) {
    const track = queue.currentTrack;
    if (!track) return;

    const progressBar = queue.node.createProgressBar({ timecodes: true, length: 15 });

    const embed = new EmbedBuilder()
        .setColor('#1DB954')
        .setTitle('🎵 Abhi Baj Raha Hai')
        .setDescription(`**[${track.title}](${track.url})**`)
        .setThumbnail(track.thumbnail)
        .addFields(
            { name: '👤 Request By', value: `${track.requestedBy}`, inline: true },
            { name: '⏱️ Duration', value: track.duration, inline: true },
            { name: '📊 Progress', value: progressBar, inline: false },
            { name: '🔊 Volume', value: `${queue.node.volume}%`, inline: true },
            { name: '📋 Queue', value: `${queue.tracks.data.length} gaane`, inline: true }
        )
        .setTimestamp();

    const buttons = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('pause_resume')
                .setLabel(queue.node.isPaused() ? '▶️ Resume' : '⏸️ Pause')
                .setStyle(queue.node.isPaused() ? ButtonStyle.Success : ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('skip').setLabel('⏭️ Skip').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('stop').setLabel('⏹️ Stop').setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId('vol_down').setLabel('🔉 Vol-').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('vol_up').setLabel('🔊 Vol+').setStyle(ButtonStyle.Secondary)
        );

    await interaction.editReply({ embeds: [embed], components: [buttons] }).catch(console.error);
}

// ==================== PLAYER EVENTS ====================
player.events.on('playerStart', async (queue, track) => {
    const channel = queue.metadata.channel;
    if (!channel) return;

    const embed = new EmbedBuilder()
        .setColor('#1DB954')
        .setTitle('🎵 Abhi Baj Raha Hai')
        .setDescription(`**[${track.title}](${track.url})**`)
        .setThumbnail(track.thumbnail)
        .addFields(
            { name: '👤 Request By', value: `${track.requestedBy}`, inline: true },
            { name: '⏱️ Duration', value: track.duration, inline: true },
            { name: '📊 Progress', value: queue.node.createProgressBar({ timecodes: true }), inline: false },
            { name: '🔊 Volume', value: `${queue.node.volume}%`, inline: true },
            { name: '📋 Queue', value: `${queue.tracks.data.length} gaane`, inline: true }
        )
        .setTimestamp();

    const buttons = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder().setCustomId('pause_resume').setLabel('⏸️ Pause').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('skip').setLabel('⏭️ Skip').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('stop').setLabel('⏹️ Stop').setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId('vol_down').setLabel('🔉 Vol-').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('vol_up').setLabel('🔊 Vol+').setStyle(ButtonStyle.Secondary)
        );

    const message = await channel.send({ embeds: [embed], components: [buttons] }).catch(console.error);
    if (message) {
        playerMessages.set(queue.guild.id, message.id);
    }
});

player.events.on('error', (queue, error) => {
    console.error(`[Player Error]:`, error.message);
});

player.events.on('playerError', (queue, error, track) => {
    console.error(`[Track Error] ${track?.title}:`, error.message);
    const channel = queue?.metadata?.channel;
    if (channel) {
        channel.send(`❌ **Error:** ${track?.title} play nahi ho paya: ${error.message}`).catch(() => {});
    }
});

player.events.on('emptyQueue', (queue) => {
    const channel = queue.metadata.channel;
    playerMessages.delete(queue.guild.id);
    if (channel) {
        channel.send('📭 **Queue khatam! 30 second mein channel chod dunga...**').catch(() => {});
    }
});

player.events.on('emptyChannel', (queue) => {
    playerMessages.delete(queue.guild.id);
});

// ==================== ERROR HANDLERS ====================
client.on('error', (error) => console.error('Discord Client Error:', error));
process.on('unhandledRejection', (error) => console.error('Unhandled Promise Rejection:', error));
process.on('uncaughtException', (error) => console.error('Uncaught Exception:', error));

// ==================== START BOT ====================
client.login(process.env.DISCORD_TOKEN).catch(error => {
    console.error('❌ Login Failed! Check your DISCORD_TOKEN in .env file');
    console.error(error.message);
    process.exit(1);
});