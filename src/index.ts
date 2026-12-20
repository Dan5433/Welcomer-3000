import { App } from "@slack/bolt";
import { config } from "dotenv";

config();

const app = new App({
  token: process.env.SLACK_BOT_TOKEN!,
  signingSecret: process.env.SLACK_SIGNING_SECRET!,
});

(async () => {
  app.event("member_joined_channel", async ({ event, say }) => {
    if (event.channel !== process.env.CHANNEL_ID) return;

    await say(
      `Hey, <@${event.user}>! Welcome to <#${event.channel}> :ultrafastparrot:`,
    );
  });

  app.message(async ({ message, client, context }) => {
    if (message.subtype !== undefined) return;
    if (message.text?.trim().toLowerCase() != "marco" || message.edited) return;

    await client.chat.postMessage({
      token: context.botToken!,
      channel: message.channel,
      thread_ts: message.ts,
      username: "marco",
      text: "Polo!",
    });
  });

  const maxReactions = 23;
  const maxNuke = 500;
  const nukeString = "reaction nuke";
  app.message(async ({ message, client, context }) => {
    if (message.subtype !== undefined || message.edited) return;
    if (!message.text?.trim().toLowerCase().startsWith(nukeString)) return;

    const amount = Number(
      message.text.trim().substring(nukeString.length).trim(),
    );
    if (
      amount === undefined ||
      isNaN(amount) ||
      amount < 1 ||
      amount > maxNuke
    ) {
      client.chat.postEphemeral({
        token: context.botToken!,
        channel: message.channel,
        user: message.user,
        text: "Please enter a valid amount! (1 to 500)",
      });
      return;
    }

    const emojis = await client.emoji.list({
      token: context.botToken!,
      include_categories: true,
    });

    if (emojis.emoji === undefined) return;

    const keys = Object.keys(emojis.emoji);
    let added = 0;
    let threaded = 0;
    let ts = message.ts;
    for (let i = 0; i < amount; i++) {
      const randomEmoji = keys[Math.floor(Math.random() * keys.length)];
      if (randomEmoji === undefined) continue;

      if (added >= maxReactions) {
        threaded++;
        const reply = await client.chat.postMessage({
          token: context.botToken!,
          channel: message.channel,
          thread_ts: message.ts,
          text: threaded.toString(),
        });
        if (reply.ts === undefined) return;
        ts = reply.ts;
        added = 0;
      }
      await client.reactions.add({
        token: context.botToken!,
        channel: message.channel,
        name: randomEmoji,
        timestamp: ts,
      });
      added++;
    }
  });

  const pookies = process.env.POOKIES?.split(",") ?? [];
  app.message(async ({ message, client, context }) => {
    if (message.subtype !== undefined || message.edited) return;
    if (!pookies.includes(message.user)) return;

    await client.chat.postMessage({
      token: context.botToken!,
      channel: message.channel,
      text: "Hey, pookie! :sparkliang_heart:",
      thread_ts: message.ts,
    });
  });

  await app.start(process.env.PORT || 3000);

  app.logger.info("Slack bot started!");
})();
