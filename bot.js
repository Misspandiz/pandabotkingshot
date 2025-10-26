const { Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

// Channel mapping
const CHANNELS = {
  bug: '1428365238113271819',
  suggestion: '1428365241330438195',
  crash: '1428367040867074068'
};

let counters = { bug: 0, suggestion: 0, crash: 0 };
const feedbackMessages = { bug: {}, suggestion: {}, crash: {} };

function getTypeSettings(type) {
  switch (type) {
    case 'bug': return { color: 0xE53935, count: ++counters.bug, label: 'bug' };
    case 'suggestion': return { color: 0x5CC47F, count: ++counters.suggestion, label: 'suggestion' };
    case 'crash': return { color: 0xEDC31A, count: ++counters.crash, label: 'crash' };
    default: return { color: 0x757575, count: 0, label: 'feedback' };
  }
}

client.once('ready', () => {
  console.log(`Bot is online! Logged in as ${client.user.tag}`);
});

client.on('messageCreate', async (message) => {
  if (!message.webhookId) return;

  const content = message.content.trim();
  let feedbackType = null;
  let typeLabel = 'Feedback';

  if (content.startsWith('/bug ')) {
    feedbackType = 'bug';
    typeLabel = 'Bug Report';
  } else if (content.startsWith('/crash ')) {
    feedbackType = 'crash';
    typeLabel = 'Crash Report';
  } else if (content.startsWith('/suggest ')) {
    feedbackType = 'suggestion';
    typeLabel = 'Suggestion';
  }
  if (!feedbackType) return;

  const feedbackBody = content.replace(/^\/(bug|crash|suggest(ion)?)\s+/i, '').trim();

  const lines = feedbackBody.split('\n');
  const firstLine = lines[0];

  let email = 'Unknown';
  let feedbackTopic = '';
  let feedbackMsg = '';
  if (firstLine.startsWith('Feedback from ')) {
    const match = firstLine.match(/^Feedback from (.*?): \[(.*?)\]\s*(.*)$/);
    if (match) {
      email = match[1];
      feedbackTopic = match[2];
      feedbackMsg = match[3];
    } else {
      feedbackMsg = firstLine;
    }
  } else {
    feedbackMsg = firstLine;
  }

  let appInfo = lines[1] || '';
  let deviceLine = lines[2] || '';

  const { color, count, label } = getTypeSettings(feedbackType);

  const embed = new EmbedBuilder()
    .setTitle(`#${count} - ${typeLabel}`)
    .setDescription(feedbackMsg)
    .addFields(
      { name: 'Category', value: feedbackTopic || typeLabel, inline: true },
      { name: 'User', value: email, inline: true }
    )
    .setColor(color)
    .setTimestamp();

  if (appInfo) embed.addFields({ name: 'App & Platform', value: appInfo, inline: true });
  if (deviceLine) embed.addFields({ name: 'Device', value: deviceLine, inline: false });

  const actionRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`completed-${feedbackType}-${count}`)
      .setLabel('Complete')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`delayed-${feedbackType}-${count}`)
      .setLabel('Delay')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`abort-${feedbackType}-${count}`)
      .setLabel('Abort')
      .setStyle(ButtonStyle.Danger),
  );

  const channelId = CHANNELS[feedbackType];
  const destChannel = client.channels.cache.get(channelId);
  if (destChannel) {
    const sentMsg = await destChannel.send({ embeds: [embed], components: [actionRow] });
    feedbackMessages[feedbackType][count] = sentMsg;
  }
});

client.login(process.env.DISCORD_TOKEN);
