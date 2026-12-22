# RemoteVM Class V3 — Reference-Led Upgrade Plan

## Status

- Working branch: `V3`
- Base: `redesign-gpt` at `ef92f5dc36fa43cd0b254c54c565c62c04a197ce`
- Reference project: [RemoteVM Call — Final-v3](https://github.com/RemoteVm-Live/call.remo/tree/Final-v3)
- Reference revision inspected: `405be07f7a24792c445e63e8d6f6bb4266c7c14a`
- Current scope: fix the classroom iframe lifecycle defect, then perform a real structural and visual redesign on V3.
- Production deployment: not performed.

## 1. Findings and evidence

### 1.1 Exit/re-entry defect

The previous V3 implementation set `mainVideoFrame.src = ''` in `leaveClass()`. This did not explicitly request a VDO.Ninja hangup and did not guarantee a fresh iframe browsing context before the next room was opened.

The reference project already contains a more deterministic lifecycle pattern:

- Send the VDO.Ninja `{ close: true }` command to the exact configured server origin.
- Allow the embedded page a short task window to process the hangup.
- Detach old callbacks and replace the iframe element, creating a fresh browsing context.
- Keep the room store separate from the live iframe lifecycle.

Reference evidence:
- `call.remo/Final-v3/assets/js/call-app.js`: `requestEmbeddedCallHangup()`, `resetVideoFrame()`, and `leaveCall()`.
- `call.remo/Final-v3/tests/call-lifecycle.dom.test.mjs`: host and guest leave/re-entry regression cases.
- Official VDO.Ninja IFRAME API documentation: `close: true` is the normal hangup command.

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

1. Send normal VDO.Ninja hangup using `close: true` and the exact backend origin.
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

## 5. Current implementation status

- The iframe lifecycle recovery helper has been added on V3.
- The leave action now awaits the reset helper and prevents duplicate exit operations.
- The IFRAME API bridge now rebinds to a newly created iframe.
- A Node built-in regression test file and GitHub Actions workflow have been added.
- Automated regression workflow passed: 4/4 lifecycle tests on commit `a608b5ce2ff6025e8794a62e162a37f75f0c8c51` (GitHub Actions run `51167429709`).
- Real browser verification and an actual host/student multi-user re-entry test are still pending.
- The reference-led visual redesign described in Phases 7.1–7.5 has **not** been implemented by this lifecycle fix.

## 6. Release boundary

All work remains on branch `V3`. Do not merge to `redesign-gpt` or `main`, change the production Pages source, or deploy to `class.remotevm.ir` without separate authorization.