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

  // Remove the /bug etc from content
  const feedbackBody = content.replace(/^\/(bug|crash|suggest(ion)?)\s+/i, '').trim();

  // Extract email, bracketed type, feedback, and info sections:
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

  // Only keep the feedback-relevant fields. No posted by/jump to original!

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
