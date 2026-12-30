# AIR 1 portal

A preparation tool for the UPSC Civil Services Examination, built on UPSC's own papers. You sit a real paper, it is marked with UPSC's key, every miss comes back until you get it right, and each day's session goes to the topic with the most marks still open. Plain HTML, CSS and JavaScript: no build step and no dependencies.

## Run it

Open the folder with any static server:

```
npx serve .
```

For a public link, turn on GitHub Pages: Settings, Pages, Deploy from a branch, `main`, `/ (root)`.

## What it does

| Screen | Use |
| --- | --- |
| Today | One session for the time you have: retest old mistakes, learn one topic, answer UPSC's questions on it, write an answer, read the paper |
| Newspaper | AIR 1 Daily: a fresh issue each morning as a LaTeX PDF and on the page, with sources, study notes, a test and an archive you can search |
| Prelims | The real 2021 to 2026 papers on a 100-question answer sheet, marked with the official key against that year's cut-off; ten-question drills by topic; what your guesses really earn |
| Mains answers | 474 real GS questions of 2021 to 2026, indexed by syllabus topic; timed writing; marking on five parts of the answer; rewrite the weakest part |
| Mistakes | Every miss, why you missed it, and retests after 3, 10 and 30 days until it is right three times running |
| Syllabus | For each topic: what UPSC asked, where to read it, recall from memory with a check, then a test |
| Library | Ask anything. It searches research papers, Wikipedia, the Constitution, World Bank figures and the news log, answers only from what it found, and checks each sentence |
| Revision, Current affairs | Cards and topics on a widening schedule; a log tied to the syllabus |
| Marks | Mock scores against ten years of AIR 1 marksheets |
| Interview, Plan | Mock board, phases, books, optional subject, backup |

Answer marking, recall checks, explanations, extra questions and the mock interview use AI: Claude in the claude.ai copy, Gemini on the website. Sitting papers, drills, the mistake book and the daily plan need no AI.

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

## How it works out what to study

`mastery.js` holds every sum, and `npm test` checks them. There is no forecast in it.

- **Marks open in a topic** = questions a year UPSC asked on it (2021 to 2026) × 2 marks × the share you get wrong.
- **The share you get wrong** starts at 65% for every topic, with the weight of three answers, and moves to your own record. An answer loses half its weight in 180 days. A right answer you called a guess counts for less than one you were sure of.
- **Prelims marking** is UPSC's: 200 marks shared over the questions UPSC kept, one-third off for a wrong answer.
- **Guessing**: one right in four breaks even. The Prelims screen shows your own record at each level of sureness.
- 2025 and 2026 are kept out of drills until you sit them, so they still work as full mocks.

### Where the paper data comes from

`papers.js` holds links to the papers on upsc.gov.in, UPSC's answer letters, the page each question sits on, and topic tags. It does not hold any question. UPSC allows direct links to its papers but not copies without permission.

- Answer letters were read from scans of UPSC's keys for Series A, the series UPSC has put online. The number of dropped questions matches each key. **2026 is UPSC's provisional key.**
- Topic tags, and the short labels on Mains questions, were made for this portal by reading the papers. UPSC does not publish either. If a tag looks wrong, change it in `papers.js`.
- UPSC may move its files. If a link breaks, find the new one on its [question paper page](https://upsc.gov.in/examinations/previous-question-papers) and edit the address.

## The library

`library.js` searches live from the reader's own browser. No copy of these collections is kept here, and none needs a key.

| Shelf | Size | Used for |
| --- | --- | --- |
| [OpenAlex](https://openalex.org) | over 300 million research works | abstracts of papers cited at least three times |
| [Wikipedia](https://en.wikipedia.org) | the whole English edition | background, picked paragraph by paragraph |
| [Wikisource](https://en.wikisource.org) | the Constitution, 2020 print | the exact text of the Articles in question |
| [World Bank](https://data.worldbank.org) | 28 figures for India | the newest value, with its year |
| News log | every syllabus story the bot has read | what has been in the news |

How an answer is made: the AI turns your question into searches, the passages that fit best are picked by word match (BM25), and the AI writes from those passages only, naming one for each sentence. Then plain code, not the AI, checks the result. A sentence with no source, or with a figure its source does not show, is underlined. The check covers figures, not meaning, so open the link before you rely on a line.

Without an AI key you still get the passages. OpenAlex allows about 100 free searches a day for each internet connection. In the claude.ai copy, Claude searches the web instead.

## AIR 1 Daily, the newspaper

Each morning `bot/edition.js` picks up to eight stories that fit the syllabus and turns them into a paper. Every article ends with facts for Prelims, a Mains question with points, two real UPSC questions on the same topic, and its sources. A test on the issue closes the paper. The PDF is set with XeLaTeX and filed for good:

- `editions/2026/2026-12-30.pdf` is the paper
- `editions/2026/2026-12-30.tex` is its LaTeX source. To build it yourself: `cd editions/2026 && xelatex 2026-12-30.tex` (run it twice for the page numbers)
- `editions/2026/2026-12-30.json` holds the articles for the website
- `editions/index.json` lists every issue for the archive

**What the articles are written from.** The full text of RBI and UN News releases, and of PIB's when its site allows; the headline and summary line that newspapers put in their public feeds, never the article itself; and background from Wikipedia, the Constitution, research abstracts and the World Bank. Each sentence names its source by number.

**What checks them.** A sentence is cut if it names no source, if it holds a figure its source does not have, or if a second reading by the AI finds that the source does not back it. The last page says how many were cut. This catches most errors, not all, so open the source before you rely on a fact.

### Switch on full articles

1. Get a free key at [Google AI Studio](https://aistudio.google.com/apikey).
2. In this repository: Settings, Secrets and variables, Actions, New repository secret. Name it `GEMINI_API_KEY` and paste the key. Never put it in a file here.
3. In the Actions tab, open **daily news** and press **Run workflow**, or wait for the morning.

Without the key the paper is simpler: up to eight of the day's headlines, each with the idea behind the topic as Wikipedia explains it, and what UPSC has asked. There are no study notes and no test. PIB's site refuses GitHub's servers, so PIB releases usually come in as headlines only.

No newspaper can promise a rank. This one gives you the day's issues in the shape UPSC asks for them, and tells you what you did not take in.

## The morning news bot

Every morning after 5 am in India, GitHub Actions runs `bot/daily.js`. It reads the public feeds of The Hindu, The Economic Times, BusinessLine, Mint, The Wall Street Journal, BBC, The Diplomat, LiveLaw, Mongabay India, Carbon Brief, UN News, NASA, PIB and RBI, drops sport, crime and party quarrels, merges repeats, ranks what is left by how well it fits the syllabus, and sends you:

- up to 12 stories sorted by GS paper, with links
- one Mains question, with the points hidden until you tap
- three Prelims quiz polls
- the day's AIR 1 Daily as a PDF

It sends headlines and links. It does not download or share newspaper PDFs, which are copyrighted. The same list appears under Current affairs in the portal, and every story that fits the syllabus is added to a monthly log in `news/`, which the Library searches.

### Set it up once

1. In Telegram, open **@BotFather**, send `/newbot`, and copy the token it gives you.
2. In this repository: Settings, Secrets and variables, Actions, New repository secret. Name it `TELEGRAM_BOT_TOKEN` and paste the token. Never put the token in a file or a chat.
3. Open your new bot in Telegram and press **Start**.
4. In the Actions tab, open **daily news** and press **Run workflow**. The bot waits up to five minutes for your message, then replies with your chat id and today's news.
5. Save that number as a second secret, `TELEGRAM_CHAT_ID`. For more people, separate the ids with commas.
6. That is all. It runs by itself every morning. GitHub can start a timed run hours late, so several are booked through the night; the first one after 5 am does the work and the rest stop.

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

The 47 objective and 31 written practice questions in `data.js` were written for this portal. They are not past UPSC questions.
