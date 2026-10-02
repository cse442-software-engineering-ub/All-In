# Coin Flip page (frontend only)

Route: `#/games/coin-flip`

## Run it
    npm install
    npm run dev
Then open http://localhost:5173/#/games/coin-flip

## Files on this branch
- `src/pages/CoinFlip.jsx` + `CoinFlip.css` – the page (all classes start with `cf-`)
- `src/components/InsufficientFundsModal.jsx` – the pop-up for bets over the balance
- `src/api/coinflip.js` – the only place the page talks to the server
- `src/api/coinflipMock.js` – pretend server, used while `USE_MOCK = true`
- `src/api/client.js`, `src/api/config.js` – shared fetch helper and the mock switch
- `src/pages/LobbyPlaceholder.jsx` – **temporary** stand-in for the homepage; delete on merge

Mock balance starts at 250 (change `MOCK_START_BALANCE` in `coinflipMock.js`).

## Backend contract

Matches `api/gameLogic/coinFlipGame.php` on branch `95-implement-coin-flip-backend`.
Every response is JSON with `success` and `errorMsg`; the frontend reads those,
not the HTTP status. The `authToken` comes from `localStorage.authToken`,
which the login page saves.

### POST `api/gameLogic/coinFlipGame.php`
Request: `{ "guess": "heads", "betAmount": 50, "authToken": "<64 hex chars>" }`

Response: `{ "success": true, "balanceChange": 50, "errorMsg": "" }`

`balanceChange` is `+betAmount` on a win and `-betAmount` on a loss. The page
adds it to the balance it shows, and works out the landed side from the sign
(win = the guess, loss = the other side).

On failure: `{ "success": false, "balanceChange": 0, "errorMsg": "..." }`, e.g.

| errorMsg | When |
|---|---|
| `insufficient funds` | `betAmount` > balance (opens the Insufficient Funds pop-up) |
| `invalid guess: must be 'heads' or 'tails'` | bad `guess` |
| `invalid bet: must be a whole number greater than 0` | bad `betAmount` |
| `invalid or expired auth token` | not logged in / token expired |

### GET `api/balance.php` (not built yet)
Response: `{ "balance": 250 }` (from `userData.balance`). Until it exists the
page only loads with `USE_MOCK = true`.

## Merging with the homepage branch
These files exist on both branches, so expect conflicts in:
- `src/App.jsx` – keep the homepage version and add:
  `import CoinFlip from './pages/CoinFlip.jsx'` and
  `<Route path="/games/coin-flip" element={<CoinFlip />} />` above the `<Route element={<Layout />}>` line.
- `src/main.jsx` – keep the homepage version.

Then delete `src/pages/LobbyPlaceholder.jsx`. Everything else merges cleanly.
