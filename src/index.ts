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

  app.message(async ({ message, say }) => {
    if (message.subtype != undefined) return;
    if (message.text?.trim().toLowerCase() != "marco" || message.edited) return;

    await app.client.chat.postMessage({
      token: process.env.SLACK_BOT_TOKEN!,
      channel: message.channel,
      thread_ts: message.ts,
      username: "marco",
      text: "Polo!",
    });
  });

  await app.start(process.env.PORT || 3000);

  app.logger.info("Slack bot started!");
})();
