# Complete Game Catalog — 24 Playable Couple Games (+2 Bonus)

**Design Rules Applied to Every Game:**
1. Every game has real rules, real state transitions, win/co-op scoring, restart/rematch, mobile-first touch UI, and clean empty/reconnect states.
2. **Consent & Safety First:** Default prompt pools are **age-appropriate, warm, and consensual**. Every personal-question game supports **Gentle Consent Mode** (with Skip) by default, while hosts can optionally toggle **Strict Party Mode** (no skip) for consenting adults inside private rooms.
3. **Sync Tag:** `[LOCAL/SOLO]` = frontend playable immediately without rooms; `[ONLINE]` = benefits from or requires Supabase Realtime room + server persistence; `[HYBRID]` = works both pass-and-play & live online!

---

## CATEGORY A: ROMANTIC GAMES (8 Games)

### 1. Truth or Dare `[HYBRID]` *(Already Built — Upgrade to Reusable Engine)*
- **Objective:** Take turns completing honest truths or playful dares together.
- **Rules:** Round 1 spins Name Dish to pick starter; turns strictly alternate (`A → B → A → B`). Host chooses **Consent Mode** (allow Skip) or **Strict Party Mode** (no skip, wheel picks Truth/Dare).
- **Players:** 2 | **Modes:** Online Live (synced wheel), Local Pass-and-Play.
- **Gameplay:** Join lobby → Name Dish picks starter → Active player spins Truth/Dare Dish → Card revealed identically on both devices → Optional dare countdown timer + short note → Mark Done / Skip (if enabled) → Turn alternates.
- **Winning / Scoring:** Co-op completion points (`+10` done, `+0` skip); streak bonus at 5/10 rounds.
- **State Machine:** `lobby → pick_first → spin_kind → card_active → round_result → spin_kind / summary`.
- **Screens:** Rules modal, Name Dish, Truth/Dare Dish, Locked Card, Summary.
- **Mobile:** Centered `240px` SVG wheel, bottom action pill, `aria-live` turn announcements.
- **Multiplayer Req:** Presence gate, synced spin RNG seed (server-generated!), card lock broadcast, DB persistence.
- **Edge Cases:** Refresh mid-card (restore from `game_sessions.state_json`), partner disconnect (pause & show reconnect bar), empty filtered deck (auto-reshuffle).
- **Restart/Rematch:** `Play Another Round` / `Reset Starter Dish`.

### 2. Would You Rather? `[HYBRID]`
- **Objective:** Pick between two playful/romantic dilemmas and see if you match!
- **Rules:** 10 rounds; both pick Option A or Option B simultaneously (hidden until both lock in).
- **Players:** 2 | **Modes:** Online Simultaneous, Local Pass-and-Play.
- **Gameplay:** Prompt appears → Both tap A or B (secret lock) → Simultaneous flip reveal → Match check + optional voice/text comment → Next question.
- **Winning / Scoring:** Co-op **Match Score** (`+15` when both match, `+5` for fun discussion on mismatch).
- **State Machine:** `lobby → question → locked_waiting → reveal → summary`.
- **Screens:** Prompt Card (split A/B), Waiting Pill, Reveal Comparison, Match % Summary.
- **Mobile:** Two tall stacked thumb-friendly gradient choice cards (`min-h-[120px]`).
- **Multiplayer Req:** Secret choice submission (server reveals only after both players submit — prevents peeking!).
- **Edge Cases:** Timeout (auto-unlock after 30s), skip prompt.
- **Restart/Rematch:** New 10-question pack / rematch with opposite theme.

### 3. How Well Do You Know Your Partner? `[ONLINE]`
- **Objective:** Answer trivia about your partner's favorites, habits, and dreams.
- **Rules:** Phase 1: Partner A privately sets 5–8 answers (from preset prompts like "Favorite comfort food?"). Phase 2: Partner B guesses each one live!
- **Players:** 2 | **Modes:** Online Turn-Based, Local (hide screen while answering).
- **Gameplay:** Setup secret answers → Swap roles → Partner guesses multiple-choice or typed hint → Instant score reveal + heart burst on match → Swap so both get tested.
- **Winning / Scoring:** `+20` exact match, `+10` partner-approved "close enough!". Best accuracy wins trophy or co-op badge (`80%+ = Soulmate Sync`).
- **State Machine:** `setup_a → guess_b → setup_b → guess_a → results`.
- **Screens:** Secret Answer Sheet, Guessing Quiz, Partner Approval Prompt, Scoreboard.
- **Mobile:** Card carousel with progress dots + keyboard-safe input.
- **Multiplayer Req:** Server stores secret answers encrypted/scoped so opponent never receives them before reveal.
- **Edge Cases:** Custom answer typo tolerance (manual "Count it!" button).
- **Restart/Rematch:** Fresh random prompt set.

### 4. Love Quiz `[HYBRID]`
- **Objective:** Play curated relationship quiz packs (Communication, Japan Dreams, Food, Memories).
- **Rules:** 10 timed questions (20s each); answer individually or discuss together.
- **Players:** 1–2 | **Modes:** Solo Reflection, 2-Player Synced Quiz.
- **Gameplay:** Pick pack → Answer card → Reveal explanation / couple tip → Next.
- **Winning / Scoring:** Score out of 100 + category insight ("Quality Time Champions").
- **State Machine:** `pack_select → question → feedback → summary`.
- **Screens:** Pack Picker, Timed Quiz Card, Results Card.
- **Mobile:** Single-column MCQ cards with progress bar.
- **Multiplayer Req:** Optional real-time answer lock & match % display.
- **Edge Cases:** Timer expiration defaults to "Discuss together" (`+0`).
- **Restart/Rematch:** Pick another pack or retry missed questions.

### 5. Spin the Love Wheel `[HYBRID]`
- **Objective:** Spin a customizable wheel of sweet gestures, date ideas, voice challenges, and rewards.
- **Rules:** Reuses `SpinWheel` engine with customizable segments (Date Ideas, Food Treats, Hugs/Compliments, Custom Couple Slices).
- **Players:** 1–2 | **Modes:** Live Synced Wheel, Solo Idea Picker.
- **Gameplay:** Select preset or add custom slices → Spin → Action card pops up with **"Schedule Reminder"** or **"Send Coupon"** button!
- **Winning / Scoring:** `+10` per completed wheel challenge; adds directly to history.
- **State Machine:** `customize → idle → spinning → landed → done`.
- **Screens:** Wheel Stage, Slice Editor Drawer, Action Card.
- **Mobile:** Touch-to-spin gesture + large center button.
- **Multiplayer Req:** Server-picked landing index broadcast to both screens.
- **Edge Cases:** Min 2 / max 12 slices; sanitize custom slice labels.
- **Restart/Rematch:** Spin again or save custom wheel preset.

### 6. Complete My Sentence `[HYBRID]`
- **Objective:** One player starts a heartfelt/funny sentence; the partner finishes it!
- **Rules:** 6 rounds alternating starter & finisher (e.g. *"The moment I knew you cared was when..."*).
- **Players:** 2 | **Modes:** Online Live, Async Keepsake Mode.
- **Gameplay:** Starter prompt shown → Finisher types response → Reveal framed as a handwritten quote card → Option **"Save to Diary"**!
- **Winning / Scoring:** Co-op (`+15` per completed pair + heart reaction bonus).
- **State Machine:** `prompt → typing_wait → reveal → next_round → keepsake_summary`.
- **Screens:** Prompt Card, Reveal Polaroid Quote, Save-to-Diary Sheet.
- **Mobile:** `visualViewport`-safe textarea above keyboard.
- **Multiplayer Req:** Realtime typing indicator + turn sync + DB keepsake insert.
- **Edge Cases:** Blank submit blocked; skip personal prompt allowed.
- **Restart/Rematch:** New starter pack.

### 7. Guess My Answer `[ONLINE]`
- **Objective:** Predict what your partner will say to open-ended prompts before they reveal it.
- **Rules:** Both answer a prompt AND guess the partner's answer (2 fields or MCQ) simultaneously!
- **Players:** 2 | **Modes:** Online Simultaneous.
- **Gameplay:** Prompt displays → Both enter *My Answer* & *My Guess for Partner* → Simultaneous reveal → Partner taps `Match! ✓` or `Close! ~` or `Nope 😂`.
- **Winning / Scoring:** `+20` exact prediction, `+10` close; highest predictor wins round!
- **State Machine:** `prompt → answering → grading → reveal → summary`.
- **Screens:** Dual Input Card, Grading Reveal, Winner Summary.
- **Mobile:** Stepper pill (`1. You` → `2. Guess`) to avoid cramped form.
- **Multiplayer Req:** Server-side blind submission until both complete.
- **Edge Cases:** Grading dispute defaults to `+10` tie; timeout gracefully skips.
- **Restart/Rematch:** Rematch 5/10 rounds.

### 8. Love Compatibility Challenge `[HYBRID]`
- **Objective:** Take a multi-dimension couple synergy challenge (Travel, Food, Night Owl vs Early Bird, Conflict Style, Future Dreams).
- **Rules:** 12 rapid 1–5 scale slider items + 3 scenario choices.
- **Players:** 2 | **Modes:** Online Simultaneous, Pass-and-Play.
- **Gameplay:** Rate statements on 1–5 heart scale → Calculate real overlap score per category → Display **mini radar/bar chart** of actual matching dimensions!
- **Winning / Scoring:** Co-op Compatibility % (`0–100%`, computed genuinely from submitted answers).
- **State Machine:** `intro → slider_rounds → waiting_partner → breakdown_chart`.
- **Screens:** Heart Slider Card, Compatibility Breakdown Chart.
- **Mobile:** Large tactile slider thumb with live label feedback.
- **Multiplayer Req:** Both submit answers server-side; reveal computed breakdown together.
- **Edge Cases:** Works solo? No — requires both answers before computing % (no fake score!).
- **Restart/Rematch:** Retake with a different category pack.

---

## CATEGORY B: FUN COUPLE GAMES (8 Games)

### 9. Who Is More Likely To? `[HYBRID]`
- **Objective:** Vote on which partner matches funny everyday prompts (*"Who falls asleep first during a movie?"*).
- **Rules:** 10 rounds; simultaneous secret vote (`Vinay` vs `Ririn`).
- **Players:** 2 | **Modes:** Online Simultaneous, Pass-and-Play.
- **Gameplay:** Prompt shows → Tap Vinay or Ririn avatar → Simultaneous flip reveal → Match awards bonus + reaction burst!
- **Winning / Scoring:** `+15` match, `+5` disagreement (tracks funny stats like "Voted Most Likely to Cry at Anime").
- **State Machine:** `question → secret_vote → reveal → summary`.
- **Screens:** Dual Avatar Vote Stage, Reveal Card, Fun Superlatives Summary.
- **Mobile:** Big left/right avatar cards with tactile bounce.
- **Multiplayer Req:** Server-side blind vote reveal.
- **Edge Cases:** Skip button for sensitive prompts.
- **Restart/Rematch:** Play new deck (`Daily Life`, `Travel`, `Food`).

### 10. Never Have I Ever `[HYBRID]`
- **Objective:** Start with 5 hearts each; lose a heart if you *have* done the prompt!
- **Rules:** Toggle `I Have` / `Never` simultaneously; share the funny story behind every `I Have`!
- **Players:** 2 | **Modes:** Online Simultaneous, Local.
- **Gameplay:** Prompt appears → Both tap `I Have` or `Never` → Reveal → Lose heart + prompt for short story note → Continue until 0 hearts or 12 rounds.
- **Winning / Scoring:** Last player with hearts remaining wins (or tie celebration).
- **State Machine:** `deal → respond → reveal → next / end`.
- **Screens:** Hearts HUD, Prompt Card, Story Popover, Results.
- **Mobile:** Big color-coded thumb pills + heart shatter animation.
- **Multiplayer Req:** Realtime lock + heart tally validated on server.
- **Edge Cases:** Age-appropriate packs (`Wholesome`, `Travel`, `Silly`) by default; optional skip.
- **Restart/Rematch:** Reset hearts to 5.

### 11. Emoji Love Story `[HYBRID]`
- **Objective:** Build a cute/hilarious story using only 4–6 emojis; the partner guesses the story!
- **Rules:** Reuses the app's **new `EmojiStickerPicker`** (100+ emojis)!
- **Players:** 2 | **Modes:** Online Turn-Based, Local.
- **Gameplay:** Storyteller gets secret prompt (or free-create) → Picks 5 emojis → Sends to partner → Partner types guess (3 attempts or multiple-choice hint) → Reveal!
- **Winning / Scoring:** `+20` guesser & `+15` storyteller on right guess.
- **State Machine:** `prompt → build_emojis → guess → reveal → swap`.
- **Screens:** Emoji Slot Tray (integrated with `EmojiStickerPicker`), Guess Input, Reveal.
- **Mobile:** Built-in horizontal emoji strip + 5 big preview slots.
- **Multiplayer Req:** Broadcast emoji sequence + server-verified secret answer.
- **Edge Cases:** Empty slots disabled; backspace/clear controls.
- **Restart/Rematch:** Swap roles / new prompt pack.

### 12. Guess the Movie `[HYBRID]`
- **Objective:** Guess movies, anime, or dramas from emoji clues, plot hints, or famous quotes!
- **Rules:** 10 rounds; 3 progressive clues (`Clue 1: 30 pts`, `Clue 2: 20 pts`, `Clue 3: 10 pts`).
- **Players:** 1–2 | **Modes:** Solo Challenge, 2-Player Buzz-In Race.
- **Gameplay:** Reveal Clue 1 → Race to pick from 4 titles (or type!) → If wrong, locked briefly & Clue 2 unlocks → Winner gets points!
- **Winning / Scoring:** Highest points after 10 movies wins.
- **State Machine:** `clue_1 → clue_2 → clue_3 → round_result → summary`.
- **Screens:** Clue Card (links to **Watchlist** if you want to watch it!), 4-Choice Pad, Results.
- **Mobile:** Stacked 2×2 buttons + buzzer pulse.
- **Multiplayer Req:** Server timestamps first valid answer to prevent latency cheating.
- **Edge Cases:** Integration bonus: `"Add to Watch Together List"` CTA on reveal!
- **Restart/Rematch:** Filter pack (`Romance`, `Anime/Ghibli`, `Bollywood`, `Hollywood`).

### 13. This or That `[HYBRID]`
- **Objective:** Fast 5-second rapid-choice duel (*"Ramen vs Sushi"*, *"Beach vs Mountains"*).
- **Rules:** 15 lightning rounds, 5s countdown per round.
- **Players:** 1–2 | **Modes:** Online Speed Match, Solo Profile Quiz.
- **Gameplay:** Countdown ticks → Both tap left or right → Instant split-screen reveal + Match % counter rises!
- **Winning / Scoring:** Co-op Match Streak (`+10` match, `+5` combo bonus at 3+ matches in a row).
- **State Machine:** `ready → countdown_5s → reveal_1s → next → summary`.
- **Screens:** Split Vertical Cards, Live Match Combo Bar, Favorites Summary.
- **Mobile:** Split top/bottom or wide side-by-side thumb tap zones.
- **Multiplayer Req:** Server round start timestamp + simultaneous reveal.
- **Edge Cases:** Timeout records `No pick` without crashing.
- **Restart/Rematch:** Replay with new category (`Japan`, `Food`, `Cozy Night`).

### 14. Memory Match `[HYBRID]`
- **Objective:** Flip matching pairs of romantic icons — or **your own uploaded Gallery photos!**
- **Rules:** `4×3` (Easy / 6 pairs), `4×4` (Medium / 8 pairs), `5×4` (Hard / 10 pairs).
- **Players:** 1–2 | **Modes:** Solo Best Time, 2-Player Alternating Turns.
- **Gameplay:** Flip 2 cards → Match = keep pair + **go again!** / Mismatch = flip back after `900ms` & switch turn.
- **Winning / Scoring:** Most pairs wins (2P); fewest moves + fastest time wins (Solo).
- **State Machine:** `difficulty → flip_1 → flip_2 → check_match → next / results`.
- **Screens:** Grid Board, Turn & Pairs HUD, Photo-Pack Toggle (`Icons` / `Our Photos`), Results.
- **Mobile:** Responsive square tiles (`aspect-square`, `gap-2`) that fit inside `100dvh` with zero scrolling.
- **Multiplayer Req:** Server-shuffled deck seed + validated flip indices.
- **Edge Cases:** Double-tap guard while mismatch animation plays; fallback to icons if <6 Gallery photos exist.
- **Restart/Rematch:** Instant reshuffle / bump difficulty.

### 15. Word Association `[ONLINE]`
- **Objective:** Chain connected words back-and-forth before the 7-second timer expires!
- **Rules:** No repeating words, no blank submissions, English or Indonesian mode (consistent per match).
- **Players:** 2 | **Modes:** Online Live Chain.
- **Gameplay:** Starter word given (e.g. `Tokyo`) → Partner A submits connected word (`Ramen`) → Partner B (`Soup`) → Keep streak alive or break timer!
- **Winning / Scoring:** Co-op **Longest Chain Record** + bonus points per 5 words.
- **State Machine:** `start_word → turn_typing → validate → next_turn / busted`.
- **Screens:** Live Word Chain Bubbles, 7s Ring Timer, Word Input, Best Chain Badge.
- **Mobile:** `enterKeyHint="send"` input kept above keyboard with `visualViewport`.
- **Multiplayer Req:** Server checks duplicates & enforces authoritative timer deadline.
- **Edge Cases:** Graceful typo retry without losing heart if rejected for duplicate; partner can tap `"Nice!"` or `"Stretch? 🤔"`.
- **Restart/Rematch:** Fresh starter word.

### 16. Rapid Fire Questions `[HYBRID]`
- **Objective:** Answer 10 fun questions in 60 seconds!
- **Rules:** One player is in the hot seat (60s clock); partner reads or triggers Next!
- **Players:** 2 | **Modes:** Online Voice/Text, Local Pass-and-Play.
- **Gameplay:** Start 60s clock → Question pops up → Answer aloud on call or quick-type → Partner taps `Next (+10)` → Swap hot seat!
- **Winning / Scoring:** Most questions answered clearly in 60s wins.
- **State Machine:** `ready → hotseat_a → swap → hotseat_b → results`.
- **Screens:** Big Countdown Clock, Flash Question Card, Partner Judge Controls.
- **Mobile:** Full-width bold question + giant green `NEXT` thumb button.
- **Multiplayer Req:** Synced timer & prompt index over Realtime.
- **Edge Cases:** Pause button for laughter/lag; optional skip.
- **Restart/Rematch:** Swap starter / new question pack.

---

## CATEGORY C: COMPETITIVE MULTIPLAYER GAMES (6 Games)

### 17. Tic Tac Toe `[HYBRID]`
- **Objective:** Get 3 of your symbols (`🤍` vs `💛` or custom stickers!) in a row on a `3×3` grid.
- **Rules:** Standard Tic Tac Toe with Best-of-3 / Best-of-5 series support.
- **Players:** 2 | **Modes:** Online PvP, Local Pass-and-Play, Solo vs Smart Bot.
- **Gameplay:** Tap empty cell → Server validates turn & occupancy → Check 8 win lines → Highlight winning line + confetti!
- **Winning / Scoring:** `+25` win, `+10` draw, `+50` series win.
- **State Machine:** `waiting → playing → win / draw → next_game / series_end`.
- **Screens:** `3×3` Board, Series Score Strip, Winning Line Animation, Rematch Bar.
- **Mobile:** Centered square grid (`max-w-[340px] w-full aspect-square`).
- **Multiplayer Req:** Server validates cell index, turn order & computes winner strictly.
- **Edge Cases:** Simultaneous tap race condition (atomic check via server turn counter).
- **Restart/Rematch:** Instant zero-latency rematch swapping starter.

### 18. Rock Paper Scissors `[HYBRID]`
- **Objective:** Classic RPS (+ optional **Love Edition**: `Heart / Kiss / Hug`!) in Best-of-3 or Best-of-5!
- **Rules:** Simultaneous blind throw; reveals together after 3-2-1 shake!
- **Players:** 2 | **Modes:** Online Simultaneous, Solo vs Bot.
- **Gameplay:** Countdown shake → Secret pick (`✊ ✋ ✌️`) → Simultaneous reveal → Winner celebration → First to 3 wins!
- **Winning / Scoring:** `+20` match win, tracks win streak & most-used move.
- **State Machine:** `choose → locked → countdown_reveal → round_result → match_end`.
- **Screens:** Arena Stage, 3 Giant Choice Pills, Round Pips, Rematch.
- **Mobile:** Bottom 3-column thumb dock with haptic vibration (`navigator.vibrate?.(20)`).
- **Multiplayer Req:** **Server-held blind commits** (opponent cannot inspect network packet before reveal!).
- **Edge Cases:** Both timeout → draw replay.
- **Restart/Rematch:** Instant rematch.

### 19. Connect Four `[ONLINE]`
- **Objective:** Drop tokens into a `7×6` vertical grid to connect 4 horizontally, vertically, or diagonally.
- **Rules:** Tokens fall smoothly to the lowest open row in the chosen column.
- **Players:** 2 | **Modes:** Online PvP, Local Pass-and-Play, Solo vs Bot.
- **Gameplay:** Tap column → Gravity drop animation → Server validates column not full & checks 4-in-a-row → Highlight winning 4 discs!
- **Winning / Scoring:** `+40` win, `+15` draw.
- **State Machine:** `lobby → turn_play → win / draw → rematch`.
- **Screens:** Interactive `7×6` Board (amber gold vs rose/espresso discs), Column Hover Arrows, Rematch.
- **Mobile:** Full-width responsive board (`aspect-[7/6]`), fat-finger column hit targets.
- **Multiplayer Req:** Server-validated board matrix + turn index.
- **Edge Cases:** Column full rejection, reconnect restores exact 42-cell board.
- **Restart/Rematch:** Swap starter & clear board.

### 20. Reaction Speed Challenge `[ONLINE]`
- **Objective:** Tap faster than your partner the instant the screen flashes **GOLD**!
- **Rules:** 5 rounds; tapping early while red triggers a **False Start (`-10` / round lost)**!
- **Players:** 1–2 | **Modes:** Online Reflex Duel, Solo Personal Best.
- **Gameplay:** Screen turns warm red (`Wait...`) → Random `1.5–5.0s` delay → Flashes Gold (`TAP!`) → Record reaction ms → Compare!
- **Winning / Scoring:** Lowest ms wins round; Best-of-5 match winner earns `+30`. Tracks fastest `ms` record!
- **State Machine:** `ready → waiting_red → go_gold → round_result → match_end`.
- **Screens:** Full-Stage Tap Arena, Live ms Comparison Bars, PB Badge.
- **Mobile:** Giant edge-to-edge tap surface (`touch-action: manipulation` removes 300ms delay!).
- **Multiplayer Req:** Uses server-generated random delay & relative client monotonic delta (`performance.now()`) with sanity cap (`>= 80ms`, guards fake `1ms` cheats!).
- **Edge Cases:** High-latency fairness indicator showing ping warning if `> 250ms`.
- **Restart/Rematch:** Instant 5-round rematch.

### 21. Number Guess Battle `[ONLINE]`
- **Objective:** Out-guess your partner! Both pick a secret number (`1–100`) and race to crack each other's code using `Higher ↑` / `Lower ↓` clues!
- **Rules:** Alternating guesses (or simultaneous speed guess); first to hit exact number wins!
- **Players:** 2 | **Modes:** Online PvP, Solo vs Secret Bot.
- **Gameplay:** Lock secret number (`1–100`) → Guess opponent's number → Instant `Higher / Lower / Hot! (±5)` feedback → Narrow visual range slider (`[1..100]`)!
- **Winning / Scoring:** `+35` win + bonus for `≤ 5 guesses`.
- **State Machine:** `pick_secret → guessing → win → rematch`.
- **Screens:** Number Keypad, Dynamic Range Bar (`min–max` shrinking!), Guess Log.
- **Mobile:** Clean custom numeric input / stepper pad (no awkward keyboard jumping).
- **Multiplayer Req:** **Secret numbers stay strictly server-side** (client only receives `higher`/`lower`/`exact`!).
- **Edge Cases:** Invalid range rejected; rematch swaps secrets cleanly.
- **Restart/Rematch:** Choose difficulty (`1–50`, `1–100`, `1–500`).

### 22. Draw and Guess `[ONLINE]`
- **Objective:** Sketch a secret word/phrase on a live canvas while your partner guesses it in real time!
- **Rules:** 60 seconds per turn; drawer cannot write letters/numbers (honor rule + hint bar). Colors, brush size, undo & clear included.
- **Players:** 2 | **Modes:** Online Live Canvas.
- **Gameplay:** Pick 1 of 3 secret words → Draw on HTML5 Canvas (strokes streamed via throttled Realtime broadcast!) → Partner guesses in chat → Exact match (case-insensitive) awards points scaled by time left!
- **Winning / Scoring:** Guesser `+10 to +50` (faster = higher!), Drawer `+20` when guessed.
- **State Machine:** `pick_word → drawing → round_end → swap → match_end`.
- **Screens:** Touch-Friendly Drawing Canvas, Toolbar (Colors/Size/Undo/Clear), Live Guess Input, Gallery Save (`"Save Drawing!"` optional!).
- **Mobile:** `touch-action: none` on canvas so finger drawing never scrolls the page!
- **Multiplayer Req:** Throttled batched stroke broadcast (`[{x,y,c,w}]` normalized `0..1` coordinates so phone↔desktop match identically!). Server checks secret word hash/value.
- **Edge Cases:** Undo stack syncs cleanly; canvas redraw on resize without losing drawing.
- **Restart/Rematch:** 4/6 rounds alternating drawer.

---

## CATEGORY D: RELATIONSHIP & DATE NIGHT GAMES (2 Core + 2 Bonus)

### 23. Virtual Date Night `[ONLINE]`
- **Objective:** A guided 4-stage interactive long-distance date session inside one room!
- **Rules:** Walks both partners smoothly through: (1) **Mood Check-in**, (2) **Mini-Game Warmup** (5 rapid `This or That` prompts), (3) **Cozy Activity** (Watch Party link / Food Order / Drawing together), (4) **Goodnight Reflection** (saved directly to **Diary / Time Capsule**!).
- **Players:** 2 | **Modes:** Online Guided Date.
- **Gameplay:** Pick Date Theme (`Tokyo Cozy Night`, `Movie & Snacks`, `Deep Midnight Talk`, `Birthday Special`) → Progress step-by-step together → Unlock Date Night Completion Badge!
- **Winning / Scoring:** Co-op (`+50` Date Night XP + streak increment + saved keepsake card).
- **State Machine:** `theme_pick → step_1 → step_2 → step_3 → step_4 → keepsake`.
- **Screens:** Date Theme Picker, Guided Progress Bar, Embedded Mini-Activities, Date Memory Card.
- **Mobile:** Swipe/step navigation with bottom CTA.
- **Multiplayer Req:** Synced step state + links directly to existing `/dates`, `/treats`, `/booth`.
- **Edge Cases:** Pause & resume anytime via DB session persistence.
- **Restart/Rematch:** Pick next date theme.

### 24. Daily Couple Challenge `[HYBRID]`
- **Objective:** One fresh, bite-sized romantic/fun mini-challenge every single day to build your shared streak!
- **Rules:** Rotates deterministically by UTC date (e.g., Mon = Gratitude Quiz, Tue = Emoji Story, Wed = Memory Photo Prompt, Thu = This or That, Fri = Date Idea Spin, Sat = Draw Together, Sun = Love Letter). Both must complete it to extend the **Couple Streak**!
- **Players:** 1–2 | **Modes:** Daily Async or Live.
- **Gameplay:** Open Daily card → Complete task (text / emoji / photo / mini-game) → Partner notified via Web Push (optional) → Streak flame increments!
- **Winning / Scoring:** `+25` daily completion + Streak milestone achievements (`3d`, `7d`, `14d`, `30d`, `100d`).
- **State Machine:** `available → partner_1_done → both_done / missed`.
- **Screens:** Daily Featured Hero Card, Countdown to Next Reset, 7-Day Streak Strip, Calendar History.
- **Mobile:** Instant 1-tap launch from Home Dashboard.
- **Multiplayer Req:** Server UTC date check + idempotent upsert (`unique(couple_id, challenge_date, user_id)`).
- **Edge Cases:** Timezone fairness (UTC + WIB/IST clear reset countdown); no double-claiming points.
- **Restart/Rematch:** New challenge automatically unlocks daily.

---

### Bonus Games (Phase 5 Expansion Ideas — Optional #25–#26)
- **25. Song Lyric / Hum Challenge `[HYBRID]`:** Integrates directly with existing `/songs` + Voice Note recorder — hum/record a 5s clip or read 1 translated lyric, partner guesses the song!
- **26. Purikura Caption Battle `[HYBRID]`:** Pulls a random photo from existing `/gallery` — both write the funniest/cutest caption, vote together, optionally stamp it onto the photo!

---

## Summary Matrix: Frontend-Only vs. Backend-Assisted

| Implementation Tier | Games |
|---------------------|-------|
| **Frontend-First (Pass-and-Play / Solo works immediately + Optional Persistence)** | #1 Truth or Dare, #2 Would You Rather, #4 Love Quiz, #5 Love Wheel, #6 Complete My Sentence, #9 Who Is More Likely, #10 Never Have I Ever, #11 Emoji Story, #12 Guess the Movie, #13 This or That, #14 Memory Match, #16 Rapid Fire, #17 Tic Tac Toe, #18 RPS (vs Bot), #19 Connect Four (vs Bot), #20 Reaction Speed (Solo) |
| **Full Backend + Server-Validated Multiplayer (Blind Commits / Timers / Secret State)** | #3 How Well Do You Know Partner, #7 Guess My Answer, #8 Love Compatibility, #15 Word Association, #17–#22 Online PvP rooms, #23 Virtual Date Night, #24 Daily Couple Challenge |
