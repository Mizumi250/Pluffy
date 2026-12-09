# Everyday Life Guide

Status: idea | Name: TBD (Okay Lang, First Time)
Line: "It's okay not to know. It's okay to be doing it for the first time."

## 1. Summary
A searchable, judgment-free guide to ordinary things, starting with the Philippines.

## 2. Who it helps (estimate)
- Visibility: public, free, no account to read.
- Social help: high potential for first-timers, students, people moving to cities, anxious people, returning OFWs, visitors. This is an assumption; test with 5 real people.
- Your benefit: portfolio and public showcase. Revenue: low.
- Main cost: writing and keeping content true.

## 3. Platforms
| Surface | Decision | Reason |
|---|---|---|
| Website (mobile-first, PWA) | Core | A link opens instantly, search engines can find it |
| Mobile app | Later | Reliable offline reading |
| Desktop | No | Little benefit |
| Extension | Later | Tips on government sites |
| Terminal | Optional | Check content for stale dates |
| Game | Maybe later | Practice a counter or bus scene, no points or levels |
| Package, OS | No | No need |

## 4. Features
- Search first, with English, Filipino and Taglish wording and common misspellings.
- Guides: before you go, steps, what to say, social expectations, what can go wrong, FAQ, last checked date, sources.
- "I'm there right now" mode: one big step at a time.
- "Something went wrong" entries: missed stop, lost receipt, wrong vehicle, forgot what to say.
- Localization: country, city, branch differences. Say "this varies" when it does.
- Anonymous questions, moderated before anything is public. No names, no IP shown.
- Save for offline on the device, no account.
- Report outdated information.
- No XP, levels, streaks, achievements or progress tracking.

## 5. Public screens
1. Home: search box, "What are you about to do?", categories.
2. Search results, with a "nothing found, ask us" state.
3. Category: Food, Transport, Buildings, Travel, Government, Money, Health visits.
4. Guide.
5. Step mode.
6. Question detail.
7. What if (problem solver).
8. Ask anonymously.
9. Question sent: private code to check the answer.
10. Check my question.
11. Saved / offline.
12. Report a mistake.
13. About and how we check facts.
14. Privacy and disclaimer.
15. Not found / offline.

## 6. Admin screens
Sign in, dashboard, guide editor (draft, review, publish), categories, question queue, reports, stale content, versions.

## 7. First 10 guides
Order at fast food; ride a jeepney; ride a city bus; use a terminal; use an elevator and escalator; first flight (airport); first flight (on board); get a government ID (choose one); pay a bill; what to do when you do not understand someone.
Flight safety answers must follow crew instructions and airline rules. Fares and government requirements need a source and date.

## 8. Data
category, location, guide, step, phrase, faq, problem, source, revision, question, report, admin.
API areas: search, read, submit question, report, admin CRUD.

## 9. Vibe and theme
A kind friend beside you. Warm, plain, never childish.
- Light: cream #FFF8EF, text #2B2622, teal #1F7A74, coral #E4745A for accents, soft yellow #F6D57A.
- Dark: #1B1917, text #F3EDE4.
- Large rounded sans, short sentences, simple original illustrations, one idea per step.
- Almost no motion. Works on cheap phones and slow data.
- Voice: "Here's what usually happens", never "Obviously" or "Just".

## 10. Phases
1. Ten guides, search, reading, mobile layout.
2. Offline saving, step mode, report a mistake.
3. Anonymous questions and moderation.
4. More places and languages, app.
Done for v1: a first-timer can follow a guide on their phone without help.

## 11. Risks
Outdated or wrong information; abusive or personal submissions (moderate, rate limit); medical or legal questions (point to official help); offline support must be verified on the chosen stack.

## 12. Measures
Searches with no result, "this helped" taps (anonymous), mistake reports, guides overdue for checking.

## Open questions
English, Filipino or both at launch? Which city first? Who checks facts besides you?

## Build rules
- This is its own tatemono, with its own database and users.
- No programming language, framework or backend is chosen yet. Check that Pluffy supports each feature on the stack you pick.
- Terminal and OS work in Pluffy is still marked in progress in the root README.
- Every screen needs loading, empty, error and offline states.
- Accessibility: 44px touch targets, readable contrast, scalable text, reduced motion, keyboard use on web.
