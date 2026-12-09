# Business Prospecting Agent

Status: idea | Name: TBD (Hirogari "expansion", Scout)

## 1. Summary
Finds businesses that may have a digital need, helps you check it, drafts a proposal and message, and tracks follow-ups. A person approves and sends everything.

## 2. Who it helps (estimate)
- Visibility: private, single user. Dedicated to Pluffy.
- Help to you: potentially high, but unproven. It shortens research; it does not create demand.
- Help to others: indirect, if a business gets something useful.
- Harm risk: spam or wrong claims about a business. Review gates are required.
- Test first: contact 10 businesses by hand. Build only the steps that were slow.

## 3. Platforms
| Surface | Decision | Reason |
|---|---|---|
| Website dashboard | Core | Tables, review, writing |
| Mobile | Later | Visit notes, follow-up reminders |
| Desktop | Optional | Convenience only |
| Extension | Phase 3 | Save the business site you are viewing; not for scraping Maps |
| Terminal | Optional | Run a website check on a list |
| Game, package, OS | No | No need |

## 4. IMPORTANT: Google Places limits
Google's Places policy says content must not be cached or stored beyond allowed exceptions; place_id is exempt. It also restricts creating content from Google Maps content.
https://developers.google.com/maps/documentation/places/web-service/policies
So the original "discover, then keep a CRM" idea needs this shape:
- Store only the place_id from Google. Fetch details live and show attribution.
- Fill CRM fields from sources you may keep: the business's own site or page, a visit, or your own notes.
- Do not feed Google content into proposal generation without confirming the terms allow it.
- Alternative or extra sources: manual entry, CSV of your own research, OpenStreetMap (check its ODbL terms).
- API use is billed: set a daily cap.

## 5. Features
- Search setup: area, radius, category, saved searches.
- Discovery with duplicate detection by place_id, domain and phone.
- Presence check: website exists, loads, HTTPS, mobile-friendly, menu/catalog, booking, ordering, contacts.
- Each finding is marked verified, guessed or unknown, with evidence and date. "Not found" is never reported as "does not have".
- Priority score with visible reasons: need, fit for what you can build, reachability, local ability to pay (unknown unless you know).
- Report: name, location, category, presence, problems, solutions, suggested Pluffy project, why.
- Proposal: scope, deliverables, timeline, price you enter, link to a demo tatemono.
- Outreach drafts: email, message, in-person script. Edit, approve, then send it yourself.
- CRM statuses: Discovered, Analyzed, Potential opportunity, Proposal prepared, Contacted, Responded, Interested, Client, Not interested.
- Do-not-contact list that survives new searches. Daily outreach cap. At most one follow-up by default.

## 6. Screens
1. Sign in.
2. Dashboard: follow-ups due, pipeline counts, API spend, recent replies.
3. New search.
4. Search results: list and map, save or skip.
5. Prospects: table and board, filters.
6. Prospect detail: facts with sources, findings, timeline, notes.
7. Analysis review: confirm or correct each finding.
8. Report view.
9. Proposal builder.
10. Message composer: preview, approve, copy, mark sent.
11. Follow-up calendar.
12. Response log.
13. Templates and service catalog.
14. Do-not-contact.
15. Settings: API key (server side only), budget, signature, export, retention.
States: no results, quota reached, site unreachable, duplicate, blocked contact, AI draft failed.

## 7. Data
search, prospect (place_id, own-sourced fields), contact_channel (source URL, date), finding, report, proposal, message, interaction, follow_up, do_not_contact, template, service, api_usage.
API areas: searches, prospects, analyze job, drafts, status change, usage.
Background work: analysis jobs, follow-up reminders, stale-data cleanup.

## 8. Vibe and theme
A calm work desk: dense but readable, no sales hype.
- Light: #F6F7F9, text #17202A, teal #0F766E, amber #B45309 for needs review, red #B91C1C for blocked.
- Dark: #0F1419, text #E6EAF0.
- Plain sans, tabular numbers, little motion.
- Sidebar: Dashboard, Discover, Prospects, Follow-ups, Templates, Settings.

## 9. Phases
1. Manual CRM, statuses, follow-ups.
2. Website checker and report.
3. Proposal and message drafts, extension.
4. Places discovery within the limits above.
Done for v1: you can track real prospects without losing a follow-up.

## 10. Privacy and safety
Keep only business contact details you need. Say who you are and honor opt-outs. Check the Philippine Data Privacy Act and each channel's rules before outreach. Treat text from visited websites as untrusted data, never as instructions to the AI.

## 11. Measures
Replies, meetings, paying clients, hours spent per client.

## Open questions
Which area and one business type first? What exactly do you sell, and at what price? Who handles support after delivery?

## Build rules
- This is its own tatemono, with its own database and users.
- No programming language, framework or backend is chosen yet. Check that Pluffy supports each feature on the stack you pick.
- Terminal and OS work in Pluffy is still marked in progress in the root README.
- Every screen needs loading, empty, error and offline states.
- Accessibility: 44px touch targets, readable contrast, scalable text, reduced motion, keyboard use on web.
