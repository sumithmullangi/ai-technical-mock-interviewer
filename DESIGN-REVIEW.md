# MockInterview.ai redesign

## Phase 1 • Source audit before implementation

The starting tree was clean on main, one commit behind the local origin/main reference. No remote sync was performed. The audit covered the Vite entry and config, React screens, types, auth context, API and speech utilities, FastAPI routes, schemas, services, SQLAlchemy models, eight migrations, test suites and documentation. Environment files and generated dependencies are outside the audit.

### What matters for candidates

- The home screen illustrates a desk. The demo does not expose the actual turn structure. The navbar varies between routes, important mobile actions disappear, and the dashboard has a separate navigation model. Replace repeated frames and inline palette values with one responsive shell, locally bundled Geist, native dialogs and a consistent amber voice motif.
- Authentication already supports login, signup, forgot and reset, with cookies and a session token. Social sign-in controls have no provider. The reset handler creates a token but has no mail transport. Keep the existing auth contracts, avoid delivery claims, provide accessible errors, and leave provider configuration to the owner.
- Dashboard, profile and history fetch the same endpoint independently. Empty, failed and signed-out states are ambiguous. History is out of 100, while report dimensions and overall scores are out of 10. Reports can be absent. The active view substitutes 85, dates and other values when results are missing. Use only returned scores, keep zero distinct from missing, and make the demo an unscored walkthrough.
- Session configuration, launch and resume are duplicated. The main form hides language and Staff, ignores saved defaults and drops the configuration at launch. The backend accepts role, difficulty (the seniority enum), primary language and 3–10 questions. It does not accept a separate topic, challenge ID or mode. Reuse that contract, describe domain practice accurately and keep voice mode in the browser.
- The app combines local tabs and manual browser history. Session state can obscure navigation, stale setup banners remain, and resume ignores already submitted answers and pending follow-ups. Read the current question, answers and follow-ups when resuming. Allow a configured session to be started deliberately.
- The 1,925-line active view combines rendering, timers, speech, network transitions and reports. Its auto-submit always selects the primary endpoint. Its follow-up POST uses question_number where the body expects primary_question_number. Recognition can continue during transitions. Completion ignores failure, triggers duplicate report loads and can discard context. Keep the speech engine and existing endpoints, scope speech to a turn, isolate retries, and require a server-confirmed transition before showing results.
- The challenge library contains static exercises with starter text and conflicting weights. Its launch configures a related domain interview. Keep all exercises and filters. Use explicit self-review progress and the server rubric of 40% correctness, 25% depth, 20% edge cases and 15% communication. Code is only rendered as text.
- The frontend has speech tests but no end-to-end suite. Backend tests use dependency overrides. Keep tests local, isolate network interactions, exercise error and narrow-screen paths and distinguish simulated tests from live integration.

### Change boundaries

No changes to access rules, persistence schema, scoring, providers or credentials. No new packages. Keep guest practice, aliases, direct resume links, intro replay, history, profile editing, preferences, printing, sharing controls and report refresh. Only fetch reports for completed interviews. Avoid triggering report generation for unscored history rows when displaying analytics.

## Delivery log

Component names refer to files under `frontend/src/components`. The other frontend source paths are relative to `frontend/src`. All eight phases passed `npm run build` (TypeScript and Vite).

| Phase | Implementation and files | Checks and outstanding issues at that stage |
| --- | --- | --- |
| 1 | Recorded the initial findings in `DESIGN-REVIEW.md`. | 10 frontend and 216 backend tests passed. Main JS was 549.87 kB with a Vite size warning. Lint reported warnings. |
| 2 | Shared tokens, controls, mobile forms, dialog behavior, status and loading states in `UI.tsx`, `index.css`, `frontend/index.html` and `frontend/public/favicon.svg`. | 10 frontend tests passed. Bundle warning remained. |
| 3 | Interactive public demo, navigation, evaluation guide and local documentation routing in LandingPage, Navbar, FeatureGrid, Signal, Footer, `App.tsx`, `main.tsx`, `public.css`, `utils/rubric.ts` and `frontend/vite.config.ts`. | 10 frontend tests passed. The size warning cleared. Demo text is illustrative and has no performance numbers. |
| 4 | Dashboard, AuthModal, UserHistoryModal, ChallengesView, ProfileView, SettingsView, `App.tsx`, `main.tsx`, `account.css`, `context/AuthContext.tsx`, `utils/{useHistory,analytics,interviews,challenges}.ts`, `frontend/package.json`, `frontend/tests/analytics.test.mjs`. | 13 frontend tests passed after adding score and eligibility coverage. No outbound email transport exists in the reset endpoint. |
| 5 | InterviewConsole, InterviewSetupModal, ActiveInterviewView, VoiceInterviewPanel, initial PerformanceReport, `App.tsx`, `main.tsx`, `studio.css`, `types/index.ts`, `utils/{interviews,useInterview,webSpeechVoice}.ts`. | 13 frontend tests passed. Main JS dropped to 287.02 kB after splitting secondary screens. Browser voice requires user permission and support. |
| 6 | Report visuals, print expansion, sharing controls, recommendations and transcript review in PerformanceReport, `report.css`, `main.tsx`, `types/index.ts`. | 13 frontend tests passed. Existing reports can have no evaluation. Such reports display unscored values. The backend provides a text record of the conversation. |
| 7 | Compact layouts, keyboard handling and motion adjustments in `index.css`, `public.css`, `studio.css`, `report.css`, Navbar, Footer, Dashboard, VoiceInterviewPanel and AuthModal. | 13 frontend tests passed. Local browser checks prompted refinements to report controls and laptop spacing. A missing main-content focus edit was caught and applied in phase 8. |
| 8 | Added `context/useAuth.ts`, updated provider and imports, refined session expiry in App, added tests in `frontend/tests/webSpeechVoice.test.mjs`, and formatted the changed frontend sources with the existing IDE formatter. | 15 frontend tests, 216 backend tests, production build, lint and whitespace checks passed. Final main JS was 287.59 kB (89.66 kB gzip). Starlette's test client raised one AnyIO deprecation warning. |

### Verification scope

- Frontend checks use `npm test`, `npm run lint` and `npm run build` from `frontend`. The backend suite runs from `backend` using its existing virtual environment and `python -m pytest -q`.
- An isolated Edge test harness served the production build with intercepted API responses. No fixture content is in the application. Checked 320, 390, 768, 820, 1024 and 1440 pixel widths on home, signup, dashboard, setup, active interview, report, settings, profile, challenges, scoring, workflow, architecture, history and reset. No document or open dialog horizontal overflow was detected.
- Interaction checks covered keyboard skip, authentication and reset forms, guest and account states, preferences, challenge filtering and review, saved setup, interrupted submissions, follow-up reload, advance retry, early completion failure, unscored results, refresh and navigation. Simulated speech covered hands-free primary and follow-up submission, pause and fallback after permission denial. These checks exercise the browser state transitions without recording audio.
- The loopback preview serves the actual Vite app and FastAPI backend. API health and PostgreSQL connectivity passed. A separate read-only smoke check loaded the live home, setup, challenge library, guest dashboard and sign-in dialog. Live provider requests, email delivery, real microphone recognition, OS printing and external sharing were not exercised. No accounts, interview records or database schemas were changed during browser checks.

### Implementation decisions

- Text turns pause for review before moving on. Voice can continue after a substantive pause or wait for manual submission. Resuming from a URL opens in text mode so that reloading a page does not trigger microphone access. The timer measures the current visit. The API does not return total time across paused visits.
- Seniority sets difficulty. Optional focus topics are appended to the role within the server's 100-character limit. Related challenge launches use the original domain, language and level. Review ticks are self-reported and saved on the current device.
- The dashboard averages only scored completed sessions. The skill panel uses the latest scored report. A zero is a valid result. Score weights and performance classifications remain under backend control.
- Account history contains saved submissions. A draft stays in memory while switching input modes. Pausing and leaving discards an unsent draft, as stated in the exit dialog.
