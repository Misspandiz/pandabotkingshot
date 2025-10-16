const { Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, Events } = require('discord.js');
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
  if (content.startsWith('/bug ')) feedbackType = 'bug';
  else if (content.startsWith('/crash ')) feedbackType = 'crash';
  else if (content.startsWith('/suggest ') || content.startsWith('/suggestion ')) feedbackType = 'suggestion';

  if (!feedbackType) return;

  const feedbackText = content.replace(/^\/(bug|crash|suggest(ion)?)\s+/i, '').trim();
  const { color, count, label } = getTypeSettings(feedbackType);

  const embed = new EmbedBuilder()
    .setTitle(`#${count}  -  ${label}`)
    .setDescription(feedbackText)
    .addFields(
      { name: 'Posted by', value: `Webhook (${message.author.username}) in <#${message.channel.id}>` },
      { name: 'Jump to original', value: `[Go to message](${message.url})` }
    )
    .setColor(color)
    .setTimestamp();

  // Create the action row with 3 buttons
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

// Handle button clicks
client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isButton()) return;

  // Button customId looks like 'completed-bug-3'
  const [action, type, number] = interaction.customId.split('-');
  const msg = feedbackMessages[type]?.[parseInt(number)];
  if (!msg) {
    await interaction.reply({ content: `Could not find feedback #${number}.`, ephemeral: true });
    return;
  }

  const origEmbed = msg.embeds[0];
  let desc = origEmbed.description || '';
  let newEmbed;
  if (action === 'completed') {
    desc = `~~${desc}~~`;
    newEmbed = EmbedBuilder.from(origEmbed)
      .setTitle(`${origEmbed.title} (Completed)`)
      .setDescription(desc)
      .setColor(0x32CD32);
  } else if (action === 'delayed') {
    newEmbed = EmbedBuilder.from(origEmbed)
      .setTitle(`${origEmbed.title} (Delayed)`)
      .setDescription(desc)
      .setColor(0xEDC31A);
  } else if (action === 'abort') {
    desc = `~~${desc}~~`;
    newEmbed = EmbedBuilder.from(origEmbed)
      .setTitle(`${origEmbed.title} (Aborted)`)
      .setDescription(desc)
      .setColor(0xE53935);
  }

  // Remove buttons once acted
  await msg.edit({ embeds: [newEmbed], components: [] });
  await interaction.reply({ content: `Marked feedback #${number} as ${action}`, ephemeral: true });
});

client.login(process.env.DISCORD_TOKEN);
