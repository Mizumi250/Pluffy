# Japanese Learning System

Status: idea | Name: TBD (Kakitori "dictation", Omoidasu "to recall")

## 1. Summary
A personal Japanese trainer built on active recall: recognize, recall, type, write, listen, read, under time pressure when wanted.

## 2. Who it helps (estimate)
- Visibility: personal first. Single user, login only to sync devices.
- Help to you: high if used daily. Help to others: low now, medium if opened later.
- Pluffy value: high. It tests mobile, audio, drawing, offline and large data.
- Business value: low. Many established apps exist; your own recordings and exam style are the difference.

## 3. Platforms
| Surface | Decision | Reason |
|---|---|---|
| Mobile app | Core | Short sessions, finger or stylus writing, microphone |
| Website | Later | Managing words, typing drills, stats |
| Desktop | Later | Wraps the web version for keyboard study |
| Extension | Later | Save a word from any page into a deck |
| Terminal | Optional | Quick kana typing drill |
| Game | Inside the app | Falling kana, speed run, memory match |
| Package | Maybe | Review scheduler and answer checker, once stable |
| OS | No | No need |

## 4. Features
Learning: hiragana, katakana, kanji, vocabulary, grammar, sentences, reading, listening.
- Character card: glyph, reading (on/kun for kanji), meaning, stroke order animation, example words, your audio.
- Vocabulary: word, kana, kanji, meanings, sentences, audio, difficulty, related words, tags, notes.
- Writing: demo, trace, freehand, overlay comparison with self-grading. Automatic grading only later.
- Recording: record, replay, redo, pick best take, delete.
- Quiz modes: recognition, recall, typing, writing, listening, reading, speed, mixed exam.
- Review scheduling: each item has a separate state per skill. Wrong answers return sooner, correct ones later.
- Speed and accuracy are scored separately. Typed answers need agreed romaji and kana variants.
- Weak list: most missed items and confused pairs (シ/ツ, ソ/ン, ぬ/め).

## 5. Screens
1. Welcome / sign in: start offline or sign in to sync.
2. Setup: current level, daily minutes, romaji on/off.
3. Today (home): due reviews, continue lesson, weak items, one Start button.
4. Learn: stage path (Hiragana > Katakana > Basic words > Grammar > Kanji > Sentences > Reading > Listening). Stages suggest, never lock.
5. Lesson: introduce, show, try, short check.
6. Character grid: gojuon table and kanji list with filters.
7. Character detail.
8. Writing canvas: trace/freehand toggle, undo, clear, show answer, self-grade.
9. Vocabulary list: search, filter, sort.
10. Word detail.
11. Add / edit word.
12. Recorder.
13. Quiz setup: mode, source, count, timer.
14. Quiz play: prompt, input, timer, quit.
15. Feedback: your answer, correct answer, audio.
16. Results: score, time, misses, retry misses.
17. Exam: no hints, feedback only at the end.
18. Progress: accuracy and speed per skill, review forecast.
19. Decks: create, import, export.
20. Settings: theme, romaji, timer, sound, backup, delete data.
21. Credits and licenses.
States: nothing due, no words yet, mic denied, missing audio, offline, sync conflict, quiz interrupted.

## 6. Data
character, word, sentence, grammar_point, recording, deck, deck_item, lesson, review_state (item + skill + due), attempt (answer, correct, time_ms), quiz_session, setting.
Keep learning content separate from quiz logic and from your progress, so each can be replaced alone.

API areas: content search, deck CRUD, recording upload, due items, submit attempt, sync, export.

## 7. Content sources and licenses
- JMdict and KANJIDIC (EDRDG): Creative Commons Attribution-ShareAlike. https://www.edrdg.org/edrdg/license.html
- KanjiVG stroke data: CC BY-SA 3.0.
- Show credits in the app and read the current terms before publishing.
- Start with a small checked set. Quality over size.

## 8. Vibe and theme
Quiet study desk: paper, ink, one red seal accent. Calm, no mascot, no streak guilt.
- Light: paper #F7F3EA, ink #1F1D1A, vermilion #C8402F, indigo #2F4B7C, moss #4F7A52.
- Dark: #161513, text #EDE8DC, same accents lightened.
- Type: a clear Japanese textbook-style face for study glyphs; simple sans for UI.
- Motion: brush-like stroke drawing, short card transitions. Correct/wrong shown by icon and text, not color alone.
- Navigation: Today, Learn, Quiz, Words, Progress.

## 9. Phases
1. Kana data, character screens, recognition and typing quiz.
2. Review scheduling, progress, weak list.
3. Writing canvas and stroke order.
4. Recording and listening.
5. Vocabulary, kanji, sentences, exam.
6. Offline sync, web, extras.
Done for v1: you can learn and be tested on all kana on your phone.

## 10. Risks and checks
- Microphone recording was not found in Pluffy's guidelines or tatemonos (keyword search only). Prototype it first.
- Offline storage and sync must be tested early.
- Stroke-order animation and drawing need a spike on the chosen mobile stack.
- Building content can eat all your study time. Set a weekly limit.

## Open questions
Native app or PWA first? Follow a JLPT level? Will others ever get accounts?

## Build rules
- This is its own tatemono, with its own database and users.
- No programming language, framework or backend is chosen yet. Check that Pluffy supports each feature on the stack you pick.
- Terminal and OS work in Pluffy is still marked in progress in the root README.
- Every screen needs loading, empty, error and offline states.
- Accessibility: 44px touch targets, readable contrast, scalable text, reduced motion, keyboard use on web.
