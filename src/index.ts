import { App } from "@slack/bolt";
import { config } from "dotenv";

config();

const app = new App({
  token: process.env.SLACK_BOT_TOKEN!,
  signingSecret: process.env.SLACK_SIGNING_SECRET!,
});

const dozer =
  "https://static.wikia.nocookie.net/grace-rbx/images/0/0e/DozerAwakeStatic.png/revision/latest/scale-to-width-down/250?cb=20250101111049";
const responses: Record<string, string> = {
  marco: "polo",
  "luv u welcomer": "aww :sparkling_heart:",
  grace: dozer,
  doze: dozer,
  dozer: dozer,
};

(async () => {
  //welcome on member join
  app.event("member_joined_channel", async ({ event, say }) => {
    if (event.channel !== process.env.CHANNEL_ID) return;

    await say(
      `Hey, <@${event.user}>! Welcome to <#${event.channel}> :ultrafastparrot:`,
    );
  });

  //match custom responses
  app.message(async ({ message, client, context }) => {
    if (message.subtype !== undefined) return;
    const text = message.text?.trim().toLowerCase();
    if (text === undefined) return;
    if (!(text in responses) || message.edited) return;

    const response = responses[text] ?? "";
    await client.chat.postMessage({
      token: context.botToken!,
      channel: message.channel,
      thread_ts: message.ts,
      text: response,
    });
  });

  //reaction nuke
  const maxReactions = 23;
  const maxNuke = 500;
  const nukeString = "reaction nuke";
  app.message(async ({ message, client, context, logger }) => {
    if (message.subtype !== undefined || message.edited) return;
    if (!message.text?.trim().toLowerCase().startsWith(nukeString)) return;

    const args = message.text?.trim().toLowerCase().split(/\s+/).slice(2);
    if (args.length > 2 || args.length < 1) {
      client.chat.postEphemeral({
        token: context.botToken!,
        channel: message.channel,
        user: message.user,
        text: `
        Please enter valid arguments!
        E.g. reaction nuke 100 , reaction nuke @user 100
        `,
      });
      return;
    }

    const amount = args.length == 1 ? Number(args[0]) : Number(args[1]);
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

    const receiver =
      args.length == 2 ? args[0]?.slice(2, -1).toUpperCase() : undefined;
    let dm = undefined;
    if (args.length == 2)
      try {
        dm = await client.conversations.open({
          token: context.botToken!,
          users: receiver ?? "",
        });
      } catch (error) {
        const slackError = error as { data?: { error?: string } };
        const errorMessage = slackError.data?.error ?? String(error);
        client.chat.postEphemeral({
          token: context.botToken!,
          channel: message.channel,
          user: message.user,
          text: `Error: ${errorMessage}!`,
        });
        return;
      }

    const channel =
      dm?.channel?.id === undefined ? message.channel : dm.channel?.id;
    if (dm?.channel?.id !== undefined) {
      await client.chat.postMessage({
        token: context.botToken!,
        channel: message.channel,
        thread_ts: message.ts,
        text: `Done! >:D`,
      });
      await client.chat.postMessage({
        token: context.botToken!,
        channel: channel,
        text: `Hey! :hehehe: <@${message.user}> from <#${message.channel}> wanted you to have some fun!`,
      });
    }

    const emojis = await client.emoji.list({
      token: context.botToken!,
      include_categories: true,
    });

    if (emojis.emoji === undefined) return;

    const keys = Object.keys(emojis.emoji);
    let added = receiver === undefined ? 0 : maxReactions;
    let threaded = 0;
    let ts = message.ts;
    for (let i = 0; i < amount; i++) {
      const randomEmoji = keys[Math.floor(Math.random() * keys.length)];
      if (randomEmoji === undefined) continue;

      if (added >= maxReactions) {
        threaded++;
        const new_target = await client.chat.postMessage({
          token: context.botToken!,
          channel: channel,
          thread_ts: message.ts,
          text: threaded.toString(),
        });
        if (new_target.ts === undefined) return;
        ts = new_target.ts;
        added = 0;
      }
      await client.reactions.add({
        token: context.botToken!,
        channel: channel,
        name: randomEmoji,
        timestamp: ts,
      });
      added++;
    }
  });

  //respond to pookies
  const pookies = process.env.POOKIES?.split(",") ?? [];
  app.message(async ({ message, client, context }) => {
    if (message.subtype !== undefined || message.edited) return;
    if (!pookies.includes(message.user)) return;

    await client.chat.postMessage({
      token: context.botToken!,
      channel: message.channel,
      text: "Hey, pookie! :sparkling_heart:",
      thread_ts: message.ts,
    });
  });

  //respond to mention
  app.event("app_mention", async ({ event, client, context }) => {
    const ts = event.thread_ts || event.ts;
    client.chat.postMessage({
      token: context.botToken!,
      channel: event.channel,
      text: "Heyo!",
      thread_ts: ts,
    });
  });

  await app.start(process.env.PORT || 3000);

  app.logger.info("Slack bot started!");
})();
