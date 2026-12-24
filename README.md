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

Marking, news briefs and the mock interview use Claude and work only in the claude.ai copy. Everything else works here. Progress in this copy stays in your browser; use Plan, Backup to move it.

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

## Sources

AIR 1 marks: UPSC marksheets as compiled by [LotusArise](https://lotusarise.com/upsc/upsc-toppers/upsc-topper-marksheet/). Cut-offs and candidate numbers: UPSC figures as reported by exam sites in 2026. Exam dates after 2027 are estimates. Check everything that matters on [upsc.gov.in](https://upsc.gov.in).

The practice questions were written for this portal. They are not past UPSC questions.
