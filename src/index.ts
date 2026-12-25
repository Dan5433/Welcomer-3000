import { App } from "@slack/bolt";
import { config } from "dotenv";
import { initializeApp, cert } from "firebase-admin/app";
import { getDatabase } from "firebase-admin/database";

config();

const app = new App({
  token: process.env.SLACK_BOT_TOKEN!,
  signingSecret: process.env.SLACK_SIGNING_SECRET!,
});

const firebaseApp = initializeApp({
  credential: cert({
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL!,
    privateKey: process.env.FIREBASE_PRIVATE_KEY!,
    projectId: process.env.FIREBASE_PROJECT_ID!,
  }),
  databaseURL: "https://decor-christmas-tree-default-rtdb.firebaseio.com",
});
const christmasTreeDatabase = getDatabase(firebaseApp);

const dozer =
  "https://static.wikia.nocookie.net/grace-rbx/images/0/0e/DozerAwakeStatic.png/revision/latest/scale-to-width-down/250?cb=20250101111049";
const painter =
  "https://static.wikitide.net/urbanshadewiki/thumb/0/03/Painter_Official_Render_1.png/600px-Painter_Official_Render_1.png";
const sebastian =
  "https://static.wikitide.net/urbanshadewiki/9/92/SebastianOfficialRender2.png";
const responses: Record<string, string> = {
  marco: "polo",
  "luv u welcomer": "aww :sparkling_heart:",
  grace: dozer,
  doze: dozer,
  paint: painter,
  seb: sebastian,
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
  app.message(async ({ message, say }) => {
    if (message.subtype !== undefined) return;

    const text = message.text!.trim().toLowerCase();
    const response = Object.entries(responses).find(([key]) =>
      text.includes(key),
    );
    if (response === undefined) return;

    say({
      text: response[1],
      thread_ts: message.thread_ts || message.ts,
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

  app.command("/hang-ornament", async ({ ack, command, respond }) => {
    await ack();

    const text = command.text.trim();
    if (text.toLowerCase() === "help") {
      respond(`
        name: Name shown on the website
message: Message shown on the website
ornament: Ornament image (circle | star | icicle)
x: Optional x placement from left in percent (0 to 100)
y: Optional y placement from top in percent (0 to 100)`);
      return;
    }
    const args = text.split(" ");
    if (args.length < 3) {
      respond("Too few arguments!");
      return;
    }
    if (args.length > 5) {
      respond("Too many arguments!");
      return;
    }
    if (args.length == 4) {
      respond("Please supply your desired y placement!");
      return;
    }
    if (!args[0] || !args[1] || !args[2]) {
      respond("Arguments can't be empty!");
      return;
    }

    const name = args[0].trim();
    if (name.length <= 0 || name.length > 30) {
      respond("Name has a max of 30 characters!");
      return;
    }
    const message = args[1].trim();
    if (message.length <= 0 || message.length > 200) {
      respond("Message has a max of 200 characters!");
      return;
    }

    const ornament = args[2].trim().toLowerCase();
    if (!["circle", "star", "icicle"].includes(ornament)) {
      respond("Choose circle, star, or icicle for ornament!");
      return;
    }

    const x =
      args.length > 3 ? Number(args.at(3)) : Math.round(Math.random() * 100);
    const y =
      args.length > 3 ? Number(args.at(4)) : Math.round(Math.random() * 100);
    if (x === undefined || isNaN(x)) {
      respond("X is not a valid number!");
      return;
    }
    if (y === undefined || isNaN(y)) {
      respond("Y is not a valid number!");
      return;
    }

    const data = {
      name: args[0],
      message: args[1],
      picture: `images/ornaments/${ornament}.png`,
      x: x,
      y: y,
    };

    christmasTreeDatabase.ref("ornaments").push(data);

    respond(
      `Successfully hung ${ornament} ornament ${x}% from the left and ${y}% from the top!`,
    );
  });

  await app.start(process.env.PORT || 3000);

  app.logger.info("Slack bot started!");
})();
