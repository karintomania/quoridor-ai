# Quoridor

**Play it here: <https://karintomania.github.io/quoridor-ai/>**

A Quoridor board game that runs in the browser and works offline. Play against a friend on one
device, or against the computer.

For practice against less predictable play, pick the Improviser: it searches like the Strategist,
but about 20% of the time plays its second choice, as long as that is not much worse.

If the computer is too strong, give it a handicap on the setup screen: it can start with anywhere from
3 to 10 walls, while you always have 10.

Against the computer, Undo takes back your last move along with the computer's reply, up to 3 turns
back.

The Analysis pane, during a game, shows who is ahead (in pawn steps, from a one second search) and
each player's shortest path, which is also drawn on the board. The "Show analysis" checkbox under the
board hides both.

## Run

Needs Node and pnpm.

```sh
pnpm install
pnpm dev                      # development server
pnpm build && pnpm preview    # production build, at http://localhost:4173
```

Offline play and installing only work with the production build, since `pnpm dev` has no service
worker.

## Install

Open the preview URL once, then:

- **Chrome or Edge (desktop):** the install icon in the address bar.
- **Safari (macOS):** File → Add to Dock.
- **Phone:** Share → Add to Home Screen (iOS), or the browser menu → Install app (Android).

A phone needs the app served over HTTPS; `localhost` only counts on the computer itself. Once
installed it needs no network. When a newer build is served, the app offers to reload.

## Test

```sh
pnpm test                                 # engine, AI, session and component tests
pnpm check                                # type check
pnpm exec playwright install chromium     # first time only
pnpm test:e2e                             # builds, then tests in a browser, offline included
```

`pnpm icons` regenerates the app icons from `public/icon.svg`.

## Layout

- `src/engine`: the rules, in plain TypeScript. Game states are immutable.
- `src/ai`: computer opponents. Runner follows its shortest path; Strategist (`minimax`) searches ahead
  for a second per move, using alpha-beta pruning; Improviser is the same search, not always playing
  the best move.
- `src/ui`: Svelte components and the turn flow (`session.svelte.ts`).
- `e2e`: browser tests.

## Adding an AI

1. Add a file in `src/ai` that exports an `Agent` (see `agent.ts`):

   ```ts
   export const myAgent: Agent = {
     id: 'my-agent',
     name: 'My agent',
     strength: 'Weak', // or 'Medium' or 'Strong'; shown in the opponent picker
     async chooseMove(state) {
       return legalMoves(state)[0]
     },
   }
   ```

2. Add it to the list in `src/ai/registry.ts`. It then appears in the opponent picker on the
   setup screen.

A slow search should run in a Web Worker behind `chooseMove`, so the screen stays responsive. See
`minimax.ts` for an example.
