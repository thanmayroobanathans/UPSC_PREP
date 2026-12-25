# AIR 1 portal

A preparation portal for the UPSC Civil Services Examination, with a simulator that sits the exam millions of times to show where you stand. Plain HTML, CSS and JavaScript: no build step and no dependencies.

## Run it

Open the folder with any static server:

```
npx serve .
```

For a public link, turn on GitHub Pages: Settings, Pages, Deploy from a branch, `main`, `/ (root)`.

## What it does

| Screen | Use |
| --- | --- |
| Today | Countdown, five daily tasks, study clock, and the syllabus as an OMR sheet that fills in |
| Syllabus | Every topic with four stages: read, notes, revised, tested |
| Answers | Timed Mains answers and essays |
| Prelims | Objective tests with negative marking and a "how sure were you" tag |
| Revision | Topics and cards that return after 1, 3, 7, 21, 60 and 120 days |
| Current affairs | A log tied to the syllabus |
| Marks | Mock scores against ten years of AIR 1 marksheets |
| Simulator | Odds of selection and first rank, how many Prelims questions to attempt, where the next hours should go |
| Interview, Plan | Mock board, phases, books, optional subject, backup |

Marking, fresh questions, explanations and the mock interview use AI: Claude in the claude.ai copy, Gemini on the website. Everything else works without it.

## Login, saving and free AI

**AI works straight away.** On the website open Plan, press **Get a free key**, copy the key from Google AI Studio and save it in the box. The key stays in that browser and goes only to Google. On the free tier Google may use what you send to improve its products, so leave out private details.

**Login and saving need a free Firebase project.** The owner does this once, in about ten minutes. No card is needed on the Spark plan.

1. Open <https://console.firebase.google.com> and create a project. Google Analytics is not needed.
2. **Authentication**: Get started, Sign-in method, Google, Enable, Save. Then Settings, Authorised domains, add `thanmayroobanathans.github.io`.
3. **Firestore Database**: Create database, Standard edition, a location near you (Mumbai is `asia-south1`), **production mode**.
4. Firestore, **Rules**: replace everything with the contents of [`firestore.rules`](https://github.com/thanmayroobanathans/UPSC_PREP/blob/main/firestore.rules) and publish. Do not skip this. It is what keeps each person's data private.
5. Project settings (the gear), Your apps, the web icon `</>`, register an app. Copy the `{ ... }` part of `firebaseConfig`.
6. Edit [`config.js`](https://github.com/thanmayroobanathans/UPSC_PREP/edit/main/config.js), put that in place of `null`, and commit. In a few minutes the site shows **Sign in**.

The values in `config.js` are meant to be public. A Gemini key is not: never put one in a file here.

If sign-in fails inside another app, such as Telegram's own browser, open the site in Chrome.

## The simulator

`engine.js` has no dependencies and runs in the page, in Web Workers and in Node.

```
npm run simulate                                             # 20 million exams at the 2025 cut-off level
node simulate.js 100000000 114 121 104 124 130 154 158 185   # 100 million at your own marks
npm test
```

**One run is one whole Mains and interview.** Eight papers are drawn around your marks with a small shared good-day or bad-day factor. The Mains and final cut-offs come from a real year, 2020 to 2025, smoothed.

**First rank is the best mark in a simulated field.** Marks are taken as normal among the 14,161 people who qualified for Mains in 2025. The spread is fitted so that first rank lands on average as far above the General cut-off as it did from 2018 to 2025 (about 125 marks). The best of the field is an extreme value, drawn by inverting the distribution of the largest of N normals.

**Prelims** are simulated question by question, in four groups by how sure you are. Accuracy starts at a guess and moves to your own as you tag answers.

**Hours** are not searched for by trial and error. With diminishing returns the best split has an exact solution, found by bisection.

### How it is checked

- Selection odds match the closed-form normal answer; Prelims odds match the exact binomial answer.
- All eight real gaps between first rank and cut-off fall inside the model's range, and the spread it predicts is close to the real one.
- Odds of AIR 1 summed over the whole field come to one person.
- 200,000 random ways to split the hours never beat the solved one.

### What is assumed

These are judgement calls, not data. Change them in `engine.js` or on the page.

- About 500 people finish above the General cut-off.
- The same candidate moves about 10 marks a paper and 15 in the interview between sittings.
- Your mocks are marked like UPSC. Most are not, so use the odds to compare plans, not to forecast a result.
- Learning speeds are starting guesses.
- General category only.

## The morning newspaper bot

Every day at about 6:41 am in India, GitHub Actions runs `bot/daily.js`. It reads the public feeds of The Hindu, The Economic Times, The Wall Street Journal (world news), PIB and RBI, drops sport, crime and party quarrels, merges repeats, ranks what is left by how well it fits the syllabus, and sends you:

- up to 12 stories sorted by GS paper, with links
- one Mains question, with the points hidden until you tap
- three Prelims quiz polls

It sends headlines and links. It does not download or share newspaper PDFs, which are copyrighted. The same list appears under Current affairs in the portal.

### Set it up once

1. In Telegram, open **@BotFather**, send `/newbot`, and copy the token it gives you.
2. In this repository: Settings, Secrets and variables, Actions, New repository secret. Name it `TELEGRAM_BOT_TOKEN` and paste the token. Never put the token in a file or a chat.
3. Open your new bot in Telegram and press **Start**.
4. In the Actions tab, open **daily news** and press **Run workflow**. The bot waits up to five minutes for your message, then replies with your chat id and today's news.
5. Save that number as a second secret, `TELEGRAM_CHAT_ID`. For more people, separate the ids with commas.
6. That is all. It runs by itself every morning.

If a paper refuses GitHub's servers, the run log says which feed was skipped and the rest still arrive. To see the messages without sending them: `node bot/daily.js --dry`. To change sources or topics, edit `bot/feeds.js`.

## Your Telegram channels

A bot can only read channels it has been made an admin of. To read the channels you follow, `bot/channels.py` logs in as you. Every morning at about 6:51 am in India it reads the channels you list and puts a digest in your **Saved Messages**: new posts, and PDFs such as notes, compilations and government documents.

It never joins a channel, never writes to anyone but you, and leaves alone channels whose owner has switched forwarding off. It leaves out copies of newspapers' paid e-papers, and channels named after a newspaper, unless the channel has Telegram's verified mark. For the full paper as a PDF, use the paper's own e-paper subscription.

### Set it up once (works on an Android phone)

1. Open <https://my.telegram.org>, sign in, choose **API development tools** and create an app. Note the API id and hash.
2. In Termux:
   ```
   pkg install python git
   git clone https://github.com/thanmayroobanathans/UPSC_PREP
   cd UPSC_PREP
   python -m venv ~/tg && . ~/tg/bin/activate
   pip install -r bot/requirements.txt
   python bot/login.py
   ```
   Type your phone number and the login code there. It prints a session key.
3. In this repository: Settings, Secrets and variables, Actions. Add four secrets: `TG_API_ID`, `TG_API_HASH`, `TG_SESSION` (the key) and `TG_CHANNELS` (for example `@one_channel, https://t.me/another, My private group`).
4. Actions, **my channels**, Run workflow.

**The session key opens your whole Telegram account.** Keep it only in GitHub's secrets, and do not give anyone else write access to this repository, because they could read it. To cancel it: Telegram, Settings, Devices, "AIR 1 portal", Terminate.

## Sources

AIR 1 marks: UPSC marksheets as compiled by [LotusArise](https://lotusarise.com/upsc/upsc-toppers/upsc-topper-marksheet/). Cut-offs and candidate numbers: UPSC figures as reported by exam sites in 2026. Exam dates after 2027 are estimates. Check everything that matters on [upsc.gov.in](https://upsc.gov.in).

The practice questions were written for this portal. They are not past UPSC questions.
