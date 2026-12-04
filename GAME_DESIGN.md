# VANTA — Social Deduction Rebuild

## Product direction

Replace the Rift Runners arena shooter with an original social-deduction game inspired by the genre, not a reproduction of Among Us or Super Sus assets, characters, maps, names, or UI. The old shooter is not the foundation for the new gameplay.

Target: Android 7+ (API 24), armeabi-v7a and arm64-v8a, landscape-first, optimized for low-memory devices (including 2 GB RAM devices). Expo / React Native remains the delivery shell for the first playable milestone. The game scene must be a dedicated renderer, not a collection of ordinary form controls.

## Core match

- 4–10 players per room; host can configure map, impostor count, discussion and voting timers.
- Roles are assigned privately by the authoritative match service.
- Crew win by completing the shared task quota or voting out every infiltrator.
- Infiltrators win when they reach parity with the remaining crew or complete a successful sabotage countdown.
- Players can move, interact with nearby task stations, report a body, call an emergency meeting, discuss, vote, and spectate after elimination.
- Infiltrator actions: kill with cooldown, sabotage selected systems, use vents/shortcuts where supported, and fake task progress only on the client-facing task list.
- Match phases: waiting room → role reveal → exploration → report/meeting → vote result → continue or end → results/rematch.

## First original map: ORBITAL / Research Deck

A compact, readable top-down map with connected rooms and corridors:
- Command Hub (spawn and emergency console)
- Reactor Wing (stabilization task and reactor sabotage)
- Bio Lab (sample sequence task)
- Communications (signal alignment task)
- Power Core (wiring task)
- Cargo Bay (crate routing task)
- Med Bay (scan/diagnostic task)

The map must have collision boundaries, task interaction radii, clear room labels, navigation cues, and mobile-safe camera framing. Art direction: clean sci-fi facility, deep navy surfaces, warm room lighting, teal/coral accents, readable silhouettes, original character proportions.

## Visual and interaction requirements

- Original rounded crew characters with idle, walk, task, meeting, elimination and victory animations.
- Character color, suit, hat and accessory slots; cosmetics must be data-driven.
- Animated lobby preview, map thumbnails, role reveal, task progress, kill/report feedback, meeting transition, vote reveal, and end-of-round presentation.
- Touch joystick on the left; context-sensitive interact/action buttons on the right; safe-area-aware HUD; adjustable UI scale.
- Reduced-motion option, sound/haptics toggles, color-blind-friendly role cues, and low-effects mode.
- Loading states must be real and bounded; network errors must offer retry/reconnect rather than spinning forever.

## Social systems

- Guest identity with a stable locally persisted guest ID.
- Supabase Auth provider flows for Google and Facebook. These are not live until OAuth credentials and redirect URLs are configured in the Supabase dashboard.
- Profile: display name, unique username, avatar/cosmetic selection, level and match statistics.
- Friends: send/accept/decline/remove, online presence, invite to room, block/report.
- Private rooms with short join code and shareable invite link; public matchmaking only after room lifecycle and capacity are server-controlled.
- Lobby: roster, ready state, host settings, map vote, invite and start controls.

## Backend and trust boundaries

- Supabase Auth for identity and Postgres for profiles, friendships, inventory, match history and reports.
- Realtime is transport/presence only; clients must not be trusted to assign roles, decide kills, accept votes, award currency, or declare winners.
- Authoritative match actions must be validated by a server-side function/service with room membership, phase, cooldown, range, alive-state and rate-limit checks.
- Never expose role assignments or hidden player state to other clients.
- Use row-level security for all user-owned records; keep service-role secrets off-device.
- Use database migrations, deterministic match state transitions, reconnection/resume handling and idempotent rewards.
- No paid services are assumed. If a required backend capability cannot run on the current free tier, disclose the limit rather than silently substituting client-authoritative behavior.

## Delivery gates

### Gate 1 — Playable offline vertical slice
- One map, movement/collision, task stations and at least three functional task mini-games.
- Role reveal, kill/report, meetings, voting, elimination, and both win conditions against local bots or a deterministic test harness.
- Original character animation and polished HUD.
- No login dependency for this gate.

### Gate 2 — Online private rooms
- Guest identity, create/join room, lobby roster, ready state, authoritative role assignment and complete match loop.
- Reconnect and leave handling; room capacity enforced server-side.
- Two-device tests on unstable mobile networks.

### Gate 3 — Accounts and social
- Google/Facebook OAuth after provider setup; guest account linking.
- Profiles, friend requests, invitations, block/report and privacy/RLS tests.

### Gate 4 — Content and release quality
- Second map, additional tasks, cosmetics, progression, sound, accessibility and settings.
- Low-end Android profiling, memory and thermal testing, 32/64-bit release build verification, crash testing and signed APK/AAB.
- Release is not called complete until real-device multiplayer tests pass.

## Non-goals for the first release

- No 3D open world, proximity voice, ranked matchmaking, battle pass, paid currency, or claim of thousands of concurrent players.
- No fake online counts, fake friends, fake leaderboard entries, or nonfunctional store buttons.
- Do not reuse the old shooter screen as a mockup of the finished game.

## Acceptance criteria

A build is only called playable when a full match can be completed from lobby to results, tasks and votes change the authoritative game state, a reconnecting player returns safely, and two physical Android devices can complete a private online match. A successful APK compilation alone is not acceptance.
