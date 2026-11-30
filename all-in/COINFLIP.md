# Coin Flip page

Route: `#/games/coin-flip`. Opened from the Coin Flip card on the game
selection page (`#/games`) and from Recently Played on the homepage.

## Run it
    npm install
    npm run dev
Then open http://localhost:5173/, log in (or run
`localStorage.setItem('authToken', 'test')` in the console to see the page
without the backend), and open http://localhost:5173/#/games/coin-flip.

Flips need the backend: `api/gameLogic/coinFlipGame.php` (branch
`95-implement-coin-flip-backend`, PR #39) and a real login token.

## Files
- `src/pages/CoinFlip.jsx` + `CoinFlip.css` – the page (all classes start with `cf-`)
- `src/components/InsufficientFundsModal.jsx` – the pop-up for bets over the balance
- `src/api/coinflip.js` – the only place the page talks to the server

The page sits inside `AppLayout`, so the balance is the site header's
(`BalanceContext`, `api/getBalance.php`). After each flip the page calls
`refreshBalance()` to re-fetch it.

## Backend contract

Matches `api/gameLogic/coinFlipGame.php`. Every response is JSON with
`success` and `errorMsg`; the frontend reads those, not the HTTP status. The
`authToken` is the one `auth/login.php` returns, saved by the login page.

### POST `api/gameLogic/coinFlipGame.php`
Request: `{ "guess": "heads", "betAmount": 1000, "authToken": "<token from login.php>" }`

Response: `{ "success": true, "balanceChange": 1000, "errorMsg": "" }`

`betAmount` is a whole number from 1,000 (card 225) to 100,000 (card 220).

`balanceChange` is `+betAmount` on a win and `-betAmount` on a loss. The page
works out the landed side from the sign (win = the guess, loss = the other
side).

On failure: `{ "success": false, "balanceChange": 0, "errorMsg": "..." }`, e.g.

| errorMsg | When |
|---|---|
| `insufficient funds` | `betAmount` > balance (opens the Insufficient Funds pop-up) |
| `invalid guess: must be 'heads' or 'tails'` | bad `guess` |
| `invalid bet: must be a whole number of at least 1000` | `betAmount` under 1,000 or not a whole number |
| `invalid bet: must be at most 100000` | `betAmount` over 100,000 |
| `invalid auth token` / `invalid or expired auth token` | not logged in / token expired |
