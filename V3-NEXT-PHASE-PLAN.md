# RemoteVM Class V3 — Reference-Led Upgrade Plan

## Status

- Current working branch: `V3.2` (created from `V3.1` at `780eb83c1b8f6a3539a95e3cffa641feac2695c8`)
- Previous implementation branch: `V3.1` (created from `V3` at `a7da4ee984fe9617a62242c0d23d670d62631fa5`)
- Base: `redesign-gpt` at `ef92f5dc36fa43cd0b254c54c565c62c04a197ce`
- Reference project: [RemoteVM Call — Final-v3](https://github.com/RemoteVm-Live/call.remo/tree/Final-v3)
- Reference revision inspected: `405be07f7a24792c445e63e8d6f6bb4266c7c14a`
- Current scope: fix the classroom iframe lifecycle defect, then perform a real structural and visual redesign on V3.
- Production deployment: not performed.

## 1. Findings and evidence

### 1.1 Exit/re-entry defect

The previous V3 implementation set `mainVideoFrame.src = ''` in `leaveClass()`. This did not explicitly request a classroom hangup and did not guarantee a fresh iframe browsing context before the next room was opened.

The reference project already contains a more deterministic lifecycle pattern:

- Send the external classroom service `{ close: true }` command to the exact configured server origin.
- Allow the embedded page a short task window to process the hangup.
- Detach old callbacks and replace the iframe element, creating a fresh browsing context.
- Keep the room store separate from the live iframe lifecycle.

Reference evidence:
- `call.remo/Final-v3/assets/js/call-app.js`: `requestEmbeddedCallHangup()`, `resetVideoFrame()`, and `leaveCall()`.
- `call.remo/Final-v3/tests/call-lifecycle.dom.test.mjs`: host and guest leave/re-entry regression cases.
- Official external IFRAME API documentation: `close: true` is the normal hangup command.

### 1.2 Why the previous V3 visual update was not a visible redesign

The previous pass mostly added CSS overrides around the existing Class markup. The original page structure, role-selection markup, form composition, and much of the accumulated inline CSS remained in place. This was a foundation/theme pass, not a new visual composition. It should not have been described as a completed visual redesign.

The reference project differs structurally, not only through color tokens:
- A distinctive, restrained signal/network visual anchors the entry experience.
- The entry page uses an asymmetric identity-and-task composition.
- Create/join actions are native, clearly labelled controls with a deliberate hierarchy.
- The active call is video-first, with compact product chrome.
- A consistent inline SVG icon system and Vazirmatn typography are used.
- The help and recovery pages follow the same editorial system.

These are source-level observations. Browser screenshots of either branch have not been captured in this audit.

## 2. Reference direction for Class

**Direction:** Studio Classroom + RemoteVM Signature.

Use RemoteVM Call as a design reference, not as a page to copy. Class is an educational product, so the design must make teacher/student roles and classroom context immediately clear.

### Visual language to adapt

| Area | Reference direction | Class adaptation |
|---|---|---|
| Canvas | Deep navy / near-black | Dark, calm learning environment |
| Primary accent | Cyan | Primary actions, focus, student role |
| Positive state | Mint | Confirmed local UI success only |
| Secondary accent | Violet | Very limited decorative signal detail |
| Teacher identity | Not role-specific | Restrained amber semantic accent |
| Typography | Vazirmatn | Keep Persian-first typography and readable mixed RTL/LTR values |
| Icons | Consistent inline SVG symbols | One consistent icon family; no mixed decorative styles |
| Motion | Slow, restrained signal motion | Only purposeful state transitions; reduced-motion support |
| Composition | Editorial and asymmetric | Role-led entry, then video-first classroom |

Reference tokens to evaluate and adapt (not blindly copy): page `#050a11`, surface `#0b1722`, raised surface `#10212d`, primary text `#effaff`, secondary text `#91a8b8`, cyan `#50e4ef`, mint `#79f2c0`, violet `#9d8cff`, and restrained border `rgba(137,199,220,.17)`.

Do not use the reference's animated hero artwork as a permanent background inside an active classroom. The live video and teaching content must remain dominant.

## 3. Protected functional contracts

The visual redesign must preserve:

- `SERVER_URL = https://server.online-exam.ir`.
- The current teacher and student URL builders and their exact query parameters.
- The current LocalStorage keys, stored values, and room-history behavior.
- Teacher/student role semantics and existing validation.
- Whiteboard launch behavior and its current destination.
- The current iframe permissions: camera, microphone, display-capture, and fullscreen.
- Fullscreen behavior, menu actions, keyboard shortcuts, and class timer semantics.
- The cross-origin boundary: the parent may use documented IFRAME API messages, but must not claim access to private media/device state it cannot observe.

Any required functional change must be isolated, tested, and documented separately from visual-only CSS/markup work.

## 4. Phase plan

### Phase 7.0 — Iframe lifecycle recovery

1. Send normal classroom hangup using `close: true` and the exact backend origin.
2. Replace the iframe element after hangup instead of assigning an empty URL.
3. Rebind the V3 IFRAME API bridge when the iframe element is replaced.
4. Prevent duplicate leave operations and clear the class timer.
5. Add regression tests for host and student exit/re-entry, stale iframe callbacks, origin validation, and iframe attribute preservation.

**Acceptance:** leaving and entering a second time works without refreshing the parent page; the new iframe has a fresh browsing context; the old frame cannot emit accepted events.

### Phase 7.1 — Reference and current-state visual audit

1. Capture the current V3 entry page, teacher form, student form, active classroom, help, and 404 at desktop, tablet, and mobile sizes.
2. Compare each state against the reference design language.
3. Record actual layout, hierarchy, typography, color, spacing, icon, RTL, and overflow findings.
4. Identify and remove obsolete/duplicated CSS only after mapping all selectors and states.

**Acceptance:** an evidence-based audit with screenshots and a prioritized findings list. No visual acceptance based on source inspection alone.

### Phase 7.2 — Design-system consolidation

1. Replace the current layered override approach with one coherent V3 token and component system.
2. Ground colors and typography in the RemoteVM Call reference while preserving Class-specific semantic colors.
3. Establish spacing, typography, borders, surfaces, focus, elevation, motion, and responsive tokens.
4. Standardize iconography and button/input states.
5. Keep the system scoped to Class; do not import Call's business logic or routes.

**Acceptance:** documented tokens, one source of truth for V3 styling, no accidental regressions in existing behavior.

### Phase 7.3 — Entry and role experience

Desktop composition:
- An asymmetric identity/context region paired with a focused task region.
- Teacher and student are two clear primary paths, not generic dashboard cards.
- The selected role reveals a compact, well-structured form with visible labels and inline validation.
- Previous-room/history controls remain discoverable but secondary.

Mobile composition:
- Single-column flow with the role choice and next action immediately visible.
- No horizontal overflow or nested card stacks.
- Inputs remain usable with the on-screen keyboard and browser zoom.

**Acceptance:** teacher and student can complete their current flows using mouse, touch, and keyboard.

### Phase 7.4 — Classroom experience

1. Make the classroom video stage the dominant surface.
2. Reduce header height and visual competition with the teaching area.
3. Group essential actions consistently; preserve whiteboard and leave controls.
4. Use teacher amber and student cyan only as semantic role cues.
5. Keep connection/loading/error labels honest and limited to events the parent can verify.
6. Test portrait and landscape mobile layouts without obscuring the video.

**Acceptance:** the video and shared teaching content remain unobstructed; all existing classroom controls still work.

### Phase 7.5 — Help and recovery pages

- Rebuild help as a readable editorial guide with clear section hierarchy.
- Align 404 with the same Class identity and provide valid recovery links.
- Preserve all correct guidance, destinations, and product instructions.

### Phase 7.6 — Regression and visual QA

Required viewports:
- 320–360 CSS px
- 390–430 CSS px
- 768 CSS px
- 1024 CSS px
- 1280+ CSS px

Required states:
- Initial entry
- Teacher selection/form/validation
- Student selection/form/validation
- Teacher and student active classroom
- Leave and immediate re-entry
- Iframe loading and recoverable failure
- Whiteboard launch
- Help and 404
- Keyboard focus and reduced motion

Run automated tests for lifecycle and protected contracts, then perform manual browser checks and capture screenshots. Any cross-origin behavior that cannot be observed must remain explicitly unverified.

## 5. Current implementation status — updated 2026-12-23

### Completed in V3

- Phase 7.0: lifecycle helper, explicit external classroom service close command, iframe browsing-context replacement, bridge rebind, duplicate-leave guard, and lifecycle regression coverage.
- Phase 7.1: source-level audit identified why the earlier pass had no visible structural effect. A new Playwright capture pass rendered the actual V3 entry, teacher form, student form, classroom shell, Help, and 404 pages. Screenshots were reviewed; no manual screenshot capture of the separate Call reference branch was available, so the reference comparison remains grounded in source inspection.
- Phase 7.2: consolidated Class design tokens and shared component foundations around Deep Navy, Cyan, Mint, limited Violet, and semantic Amber/Cyan role colors. The old inline base CSS remains as a compatibility layer; it was not bulk-deleted without a full selector/state inventory.
- Phase 7.3: replaced the centered login-card composition with an asymmetric identity-and-task layout, a custom SVG signal motif, distinct teacher/student actions, and responsive mobile composition. Existing form fields, IDs, history controls, validation handlers, success state, and URL generation code remain intact.
- Phase 7.4: implemented a compact video-first classroom header and full-viewport video stage, retaining whiteboard, fullscreen, menu, timer, leave controls, iframe permissions, and the connection-status bridge.
- Phase 7.5: connected Help and 404 to the shared editorial design system while preserving instructional content and recovery destinations.
- Phase 7.6 automated contract coverage: lifecycle, design tokens, responsive entry composition, preserved teacher/student DOM contracts, backend URL builders, LocalStorage keys, whiteboard launch, and Help/404 stylesheet integration.
- Added Playwright browser visual QA and screenshot artifacts. The final visual run checks entry layout at 320, 390, 768, 1024, and 1440 CSS-pixel widths; opens both role forms; checks that teacher/student forms are not clipped; and checks Help/404 for horizontal overflow.

### Verification results

- GitHub Actions lifecycle/design regression run 51189680126: **success**.
- Playwright visual QA run 51189704600: **success**; zero failures. All tested entry widths had no horizontal overflow; both teacher/student forms opened and fit their entry shell; Help and 404 had no horizontal overflow at mobile and desktop widths.
- Screenshot artifact: [class-v3-visual-qa](https://github.com/RemoteVm-Live/class.remotevm.ir/actions/runs/51189704600/artifacts/17601269523) (15 PNG screenshots; artifact retention is 14 days).
- Browser screenshots were reviewed. A form clipping issue caused by the legacy login-card max-height/overflow rule was found and corrected; the final visual run includes explicit no-clipping assertions for both forms.
- The classroom screenshot is a local shell-state simulation with a blank iframe; it does not establish a live live host/student session.
- Real camera/microphone permission, whiteboard collaboration, host/student multi-user behavior, and leave/immediate-re-entry against the live backend remain manual runtime checks.
- No Production deployment, merge to main, or merge to redesign-gpt has been performed.
## 6. Release boundary

All work in this continuation remains on branch `V3.1`, created from `V3`. Do not merge to `V3`, `redesign-gpt`, or `main`; do not change the production Pages source or deploy to `class.remotevm.ir` without separate authorization.

## 7.7 — Entry experience refinement

**Status: implemented on `V3.1`; automated regression and multi-viewport browser coverage added.**

The entry page, role actions, teacher/student forms, validation feedback, history shortcuts, and class-created success state have received a dedicated UX pass. The classroom runtime and protected external classroom service contracts remain unchanged.

### Scope

1. **Entry hierarchy and first action**
   - Review the first viewport at 320, 360, 390, 430, 768, 1024, and 1440 CSS px.
   - Make the two primary intents — create a class and join a class — immediately distinguishable.
   - Reduce decorative content that competes with role selection; clarify the value proposition and the next action.
   - Establish a more deliberate hierarchy for page title, short supporting copy, role choices, and secondary help/history actions.

2. **Role-selection interaction**
   - Evaluate whether role choice should remain a two-card selector or become a clearer two-action segmented/side-by-side pattern.
   - Define selected, hover, focus-visible, pressed, and keyboard states.
   - Ensure each role communicates what information is needed before the form opens.
   - Keep teacher and student semantic colors restrained and consistent.

3. **Teacher and student forms**
   - Review field grouping, labels, required/optional cues, helper text, validation timing, and error placement.
   - Improve the visual hierarchy of room creation versus joining an existing room.
   - Make class history a useful secondary shortcut without competing with the primary fields.
   - Improve password visibility and mode affordances where compatible with existing behavior.
   - Keep mobile inputs at 16px minimum and avoid keyboard-induced clipping or scroll traps.

4. **Success and recovery states**
   - Review class-created confirmation, copy feedback, empty history, invalid room credentials, and return-to-role-selection behavior.
   - Make the generated join link, room ID, and password easy to scan and share.
   - Preserve all current IDs, handlers, LocalStorage keys, history data shape, validation rules, and exact teacher/student URL builders unless a separately tested functional change is approved.

### Required evidence and acceptance

- Capture real browser screenshots of initial entry, role selection, teacher form, student form, validation errors, and class-created confirmation at mobile, tablet, and desktop widths.
- Perform keyboard-only and touch-target checks; no horizontal overflow at 320 CSS px.
- Record a short evidence-based findings table before implementation.
- Implement the approved visual/interaction changes in separate commits on V3.1.
- Extend regression tests for role selection, form visibility, field contracts, validation, history controls, and URL generation.
- Do not merge, deploy, or modify main / redesign-gpt as part of this phase.

### Findings recorded before implementation

| Area | Observed issue | Resolution |
|---|---|---|
| Role selection | Role cards were clickable `div` elements with button semantics added manually; this made native keyboard behavior and focus handling less reliable. | Native buttons, explicit accessible descriptions, focus-visible styling, Enter activation, and first-field focus handoff. |
| Form hierarchy | Previous-class selects appeared before required fields and competed with the main task. | Collapsed optional history disclosures placed after primary fields, with explicit empty-history text. |
| Password fields | Password values had no inline reveal affordance. | Accessible reveal/hide controls for teacher and student forms. |
| Required-field feedback | Teacher missing fields relied mainly on a toast; student validation displayed a password error even when other fields were missing. | Per-field inline errors, `aria-invalid`, first-invalid focus, and error clearing as fields are corrected. |
| Mobile typography | Responsive CSS order could reduce input text below the 16px mobile target. | A final mobile-scoped 16px rule in the last-loaded V3 stylesheet, verified in Chromium. |
| Success state | The direct link was already present beside the room credentials; it needed stronger scanability and responsive wrapping. | Retained the existing link and copy action; refined the information grid and narrow-screen wrapping. |
| Theme/header | Mobile header controls, menu theme toggle, and dark-theme support already existed on V3.1; a legacy mobile rule forced the classroom metadata into a column and wrapped the header controls onto a second row. | Preserved theme behavior, overrode legacy mobile rules to force the classroom header, metadata, and controls into one compact non-wrapping horizontal row, and added browser assertions for row layout, icon-only labels, touch targets, and persisted theme switching. |

### Implemented changes

- Replaced the clickable `div[role=button]` role cards with native `button` elements, explicit accessible names/descriptions, clear teacher/student intent, keyboard activation, visible focus, and a direct focus handoff to the first form field.
- Strengthened the role-selection hierarchy with a short decision heading and action-led cards; mobile cards use a compact single-column composition without nested-card clutter.
- Rewrote form introductions and field helper text; teacher/student names and room fields retain their original IDs, input names, validation constraints, handlers, and storage shape.
- Moved optional class history into collapsed `details` disclosures so it no longer competes with primary form fields. Empty histories now show an explicit empty-state option; populated history still loads the same stored class record.
- Added accessible password reveal controls for teacher and student password fields without changing password values or validation modes.
- Added inline required-field errors, `aria-invalid` state, focus to the first invalid field, and clearing of field errors as users correct input. Existing room ID, class name, and password rules remain intact.
- Kept the class-created success panel's room ID, password, and direct join link together, with individual copy actions. The same direct link remains available in the classroom menu.
- Refined success information layout and touch-sized copy controls; responsive form inputs remain at least 16px on mobile.
- Verified mobile top navigation and classroom controls remain icon-only with accessible labels; classroom controls retain touch-sized hit areas and the classroom header stays in a compact single row (58px target height).

### Browser evidence

- `tests/visual-smoke.mjs` now captures initial role selection, teacher form, teacher validation errors, class-created confirmation, student form, student validation errors, dark theme, classroom header, Help, and 404.
- Browser checks run at 320, 390, 768, 1024, and 1440 CSS-pixel widths. They assert no horizontal overflow, native role-button semantics, keyboard activation/focus, form fit, field-level validation, history disclosure/empty states, password reveal, direct-link generation/copy affordance, theme persistence, and mobile icon-only header controls.
- Final Browser Visual QA: [run 51208747114](https://github.com/RemoteVm-Live/class.remotevm.ir/actions/runs/51208747114) — **119 assertions passed, 0 failures**. The run uploads the responsive screenshot artifact (`class-v3-visual-qa`).
- Final design/iframe regression: [run 51207752646](https://github.com/RemoteVm-Live/class.remotevm.ir/actions/runs/51207752646) — **17 tests passed, 0 failures**.
- The browser suite does not create a live classroom or contact the production video backend. Invalid credentials against the real server, camera/microphone permissions, real host/student sessions, whiteboard collaboration, and live leave/re-entry remain runtime checks outside this local browser harness.


## 7.8 — Live classroom iframe theme synchronization

**Status: implemented on `V3.1`; automated regression coverage added.**

### Implementation

- The existing `assets/js/v3-iframe-api.js` bridge remains the only messaging path to the embedded external classroom service page.
- The bridge sends the documented IFRAME API `style` command with a theme-specific CSS stylesheet, using the iframe's exact active origin rather than wildcard `*`.
- The stylesheet adapts the embedded page canvas, text, form controls, links, and common menu/dialog surfaces to the selected RemoteVM Class light/dark palette. Video and media elements are intentionally excluded.
- `setTheme()` dispatches `remotevm:theme-change` after updating the parent theme and persisted preference.
- The bridge applies the current theme after iframe load and re-applies the latest selected theme after iframe replacement/re-entry.
- If the theme changes before the iframe is ready, the event is retained as the current selection and the latest state is sent when the iframe loads.
- Theme changes do not modify iframe `src`, rebuild the iframe, reload the embedded page, or change the teacher/student URL builders.

### Protected contracts

- `SERVER_URL` remains `https://server.online-exam.ir`.
- Teacher URL remains `/?proxy&director=...&password=...&showdirector` with the existing optional `&minidirector`.
- Student URL remains `/?room=...&p=...&sl&broadcast`.
- Existing iframe permissions, lifecycle reset behavior, whiteboard launch, and LocalStorage keys remain unchanged.

### Acceptance and verification

- Node regression tests verify initial theme application, live light/dark updates, pending theme selection before iframe load, origin-targeted messages, and reapplication after iframe replacement.
- Existing design-system tests verify URL builder, backend, theme preference, and UI contracts.
- Browser visual QA runs against the checked-out branch; its classroom view remains a local shell simulation with a blank iframe and does not prove live cross-origin rendering.
- Actual CSS rendering inside the deployed `server.online-exam.ir` fork, camera/microphone sessions, and host/student collaboration require a live runtime check and are not claimed as verified by local browser tests.


## 8. V3.1 execution summary

- Branch: `V3.1`, based on `V3`; no changes to `V3`, `redesign-gpt`, or `main`.
- Implemented phases: `7.0` through `7.8`. Phase `7.7` is now implemented and has expanded browser evidence; phase `7.8` provides live iframe theme synchronization through the existing IFRAME API bridge.
- Protected URL builders, `SERVER_URL`, LocalStorage keys/data shapes, iframe permissions, whiteboard destination, class timer, menu and fullscreen behavior are preserved.
- No merge, Production Pages change, or deployment was performed.
- Remaining boundary: actual cross-origin embedded classroom rendering and real host/student camera, microphone, credentials, whiteboard, and immediate re-entry behavior still require a live class runtime check. Local Playwright screenshots use a classroom shell simulation and do not establish those runtime claims.



## 8 — Phase 8: Adaptive Theme & Classroom Header Redesign

**Status: implemented on `V3.1`. No browser-test phase was requested for this continuation.**

### 8.0 — Adaptive theme preference

- The first visit now defaults to `system`, resolving the initial appearance from `prefers-color-scheme` before the page is painted.
- The menu theme control cycles through three explicit preferences: System → Light → Dark → System.
- `rv3-theme` stores the preference (`system`, `light`, or `dark`); existing `light` and `dark` values remain valid and retain their meaning.
- While System is selected, the page listens for operating-system/browser color-scheme changes and updates the resolved theme without a page reload.
- Manual Light/Dark choices remain authoritative until the user returns to System.
- The document `color-scheme`, theme-color metadata, entry surfaces, menu, classroom header, controls, and external classroom service bridge all follow the resolved theme.
- The existing `remotevm:theme-change` event continues to expose the resolved `theme`; it now also includes the selected `preference`. The iframe bridge continues to receive only `light` or `dark` and uses the existing origin-restricted IFRAME API style command.

### 8.1 — Classroom header and mobile control rail

- Consolidated the final classroom header presentation into one last-loaded responsive layer to neutralize legacy wrap/column rules.
- Desktop keeps readable labels and a horizontal control group.
- Mobile uses one non-wrapping row: class title truncates, role becomes a compact semantic icon, timer remains legible, and teacher whiteboard/menu/leave controls become icon-only with accessible names.
- Control targets remain 40px or larger; the header is constrained to a 58px mobile row and 48px in short landscape layouts.
- The active video stage height is calculated against the compact header height, preserving the available teaching area.
- Fullscreen control and connection status are visually aligned with the shared control/surface tokens. The video itself remains media-first and is not recolored.

### 8.2 — Theme-consistent navigation surfaces

- Replaced fixed classroom-header colors with shared light/dark surface, text, border, control, hover, and menu tokens.
- Aligned the entry top bar, classroom header, hamburger menu, theme preference control, classroom action buttons, and fullscreen affordance.
- Teacher and student colors remain semantic; destructive exit remains visibly distinct in both themes.
- Reduced-motion preferences continue to suppress non-essential transitions.

### 8.3 — Protected contracts

- No changes to `SERVER_URL`, teacher/student URL builders, class-room LocalStorage data shape, role validation, whiteboard destination, timer logic, iframe permissions, or iframe lifecycle.
- No iframe URL parameters, `src` mutation, or reload were introduced for theme changes.
- No changes to `V3`, `redesign-gpt`, or `main`; no merge or deployment.

### 8.4 — Regression coverage and execution boundary

- Updated `tests/v3-design-system.test.mjs` to cover system-default resolution, explicit overrides, three-state theme cycling, system preference change handling, theme-aware surfaces, and compact single-row classroom controls.
- The existing Node design/iframe regression workflow is configured to run on pushes to `V3.1` when the relevant source/test paths change.
- Per the execution instruction for this continuation, no staged browser-test or screenshot-capture phase was performed.
- Actual rendering inside the live external classroom service cross-origin page, device permissions, and live host/student session behavior remain runtime concerns and are not claimed as verified here.


### Phase 8 regression run

- Node-only V3 design and iframe regression workflow: [run 51212302131](https://github.com/RemoteVm-Live/class.remotevm.ir/actions/runs/51212302131) — **success**.
- This run executed the repository's Node regression suite after the adaptive theme, markup, and test changes. The subsequent CSS-only adjustment preserves the teacher-only whiteboard visibility rule; no browser screenshot or browser QA run was started for Phase 8.


## 9 — Phase 9: Reliable Exit/Re-entry, Contextual Entry Banners & Role Actions

**Execution branch:** `V3.2`, forked from the verified `V3.1` head.  
**Deployment boundary:** no merge and no production deployment.  
**Reference implementation:** [call.remo — feat/create-call-auto-scroll](https://github.com/RemoteVm-Live/call.remo/tree/feat/create-call-auto-scroll).

### 9.0 — Reference findings and protected behavior

- The reference sends the external classroom service `{ close: true }` command to the configured backend origin, allows a short processing window, then replaces the old iframe browsing context.
- V3.2 retains the existing external IFRAME API bridge and origin checks. It must not use wildcard `*` targets.
- The configured backend remains `https://server.online-exam.ir`.
- Preserve the exact teacher and student URL builders, including their current query parameters and optional teacher `minidirector` behavior.
- Preserve iframe permissions, whiteboard destination, fullscreen behavior, timer semantics, role validation, and the stored class-history schema.
- Remove only the active-session keys `roomInfo` and `userInfo` on exit. Never remove `teacherClasses` or `studentClasses`.

### 9.1 — Deterministic iframe hangup and replacement

- Send `postMessage({ close: true }, SERVER_ORIGIN)` only when the iframe's current origin exactly matches the configured backend.
- Listen for the bridge's validated `disconnect` / `disconnected` event and allow a bounded 250ms grace period when no acknowledgement arrives.
- Keep teardown idempotent: concurrent exit/reset calls must share one in-flight reset operation.
- Detach old load/error callbacks, clone the iframe without child content, remove `src` and `srcdoc`, and replace the old browsing context.
- Preserve iframe identity attributes and permissions, then dispatch `remotevm:iframe-reset` so the bridge can bind to the replacement.
- On exceptional replacement failure, force the previous frame to unload and return control to the parent entry UI.

### 9.2 — Exit and immediate re-entry without parent reload

- Consolidate successful and exceptional exit cleanup so neither path can strand the page in the classroom view.
- Stop the class timer, exit fullscreen, close the menu, and clear stale classroom UI state.
- Restore the role selector only after the iframe teardown attempt has completed.
- Clear active-session LocalStorage keys while preserving both class-history collections.
- Re-populate both history selectors immediately from LocalStorage.
- Clear validation/error states and reset the contextual entry banner.
- Ensure the next teacher/student entry uses the new iframe browsing context and the existing URL builder.
- Do not use `location.reload()` or require a browser refresh to re-enter a saved class.

### 9.3 — Contextual entry banners

- Default role-selection state: general RemoteVM Class learning-space message and identity.
- Teacher / create-class state: dedicated create-class headline, copy, semantic amber accent, and teacher icon.
- Student / join-class state: dedicated join-class headline, copy, semantic blue accent, and student icon.
- Update the banner when a role is selected; restore the default banner on Back and after leaving a class.
- Use the existing SVG/CSS visual system rather than heavy external image assets.
- Respect light/dark themes, responsive layout, and reduced-motion preferences.

### 9.4 — Create/join role-action visual optimization

- Refine both primary role actions as distinct, native, accessible action cards.
- Improve hierarchy between role label, icon, title, explanatory copy, and the final action affordance.
- Add restrained role-specific accents: amber for create-class / teacher and blue for join-class / student.
- Define hover, active, focus-visible, and keyboard interaction states.
- Improve surface, border, radius, spacing, contrast, and CTA affordance in both themes.
- Preserve the existing role button IDs, labels, descriptions, click handlers, and form transitions.
- At narrow mobile widths, retain the compact grid composition and ensure the entire card remains an obvious touch target.

### 9.5 — Automated regression and acceptance

- Node lifecycle tests must cover exact-origin close messaging, disconnect acknowledgement, bounded timeout, unexpected-origin rejection, iframe replacement, permission preservation, and concurrent reset idempotency.
- Design tests must cover role-specific banner changes/reset, role action states in both themes, and the no-reload exit contract.
- CI must run on pushes to `V3.2` and include design, iframe theme, and lifecycle suites.
- Browser QA should verify mobile/tablet/desktop entry layouts, role transitions, and button states.
- Live runtime acceptance must separately verify real host and student sessions, actual disconnect, and immediate saved-class re-entry against the backend. A local browser harness cannot prove cross-origin media/session teardown.
- Any unobservable live-backend behavior must remain explicitly unverified.

### 9.6 — Execution record

- Branch `V3.2` was created from `V3.1` at `780eb83c1b8f6a3539a95e3cffa641feac2695c8`.
- Implemented files: `assets/js/v3-iframe-lifecycle.js`, `index.html`, `assets/css/v3-redesign.css`, `tests/v3-iframe-lifecycle.test.mjs`, `tests/v3-design-system.test.mjs`, `tests/visual-smoke.mjs`, `.github/workflows/v3.1-iframe-theme-regression.yml`, and `.github/workflows/v3-visual-qa.yml`.
- Node regression: [run 51221919553](https://github.com/RemoteVm-Live/class.remotevm.ir/actions/runs/51221919553) — **26 tests passed, 0 failures**.
- Responsive Browser Visual QA: [run 51221925118](https://github.com/RemoteVm-Live/class.remotevm.ir/actions/runs/51221925118) — **154 assertions passed, 0 failures** across 320, 390, 768, 1024, and 1440 CSS-pixel viewports. The suite includes contextual teacher/student banners, role actions, saved-class return without parent reload, theme switching, and classroom touch-target checks.
- Screenshot artifact: [class-v3-visual-qa](https://github.com/RemoteVm-Live/class.remotevm.ir/actions/runs/51221925118/artifacts/17616627224).
- The leave/re-entry browser scenario uses a deterministic iframe-reset stub. The separate Node lifecycle suite verifies the exact-origin `close: true` message, disconnect acknowledgement, bounded timeout, origin rejection, browsing-context replacement, preserved permissions, and concurrent-reset idempotency.
- **Live backend boundary:** actual live host/student sessions, remote media teardown, and immediate re-entry against `server.online-exam.ir` have not been exercised in a live class. These remain manual runtime acceptance items; no production deployment was performed.
- No merge to `V3.1`, `V3`, `redesign-gpt`, or `main`, and no production deployment was performed.


### 9.7 — Follow-up: deterministic iframe rebind and navigation readiness

- Follow-up implementation on `V3.2`: commit `a0573fa2a3c6b129346d6b349a7c86045b5d174a`.
- The bridge now listens directly for `remotevm:iframe-reset` and binds the supplied replacement iframe synchronously; MutationObserver remains only as a defensive fallback.
- Added a single bridge navigation method that verifies the destination origin against the configured `SERVER_URL`, binds the current iframe, registers load/error handlers before setting `src`, and resolves only after the new browsing context fires `load` (20-second bounded timeout).
- Teacher and student entry flows now use the bridge navigation method rather than assigning `iframe.src` directly. A failed iframe navigation restores the entry screen and stops the class timer.
- Added bridge tests for synchronous replacement binding, waiting for iframe load, accepting messages only from the replacement frame, and rejecting off-origin destinations.
- Expanded the visual QA workflow to run all Node regression tests and to trigger when any `tests/**/*.test.mjs` file changes.
- Follow-up test-alignment commit: `a606cb051ff8979573babac511e75fb99a414009`; updates legacy assertions to the existing lifecycle API and correct null-attribute semantics.
- **Runtime boundary remains:** CI validates the parent-page bridge and iframe event lifecycle with deterministic mocks. Real cross-origin remote media teardown and saved-room re-entry still require a live class/preview session.
- No merge or deployment was performed.
