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

Both endpoints return JSON. Errors use a non-200 status and
`{ "error": "CODE", "message": "..." }`. The user is found from the
`authToken` cookie:
```sql
SELECT uid FROM userAuth WHERE authToken = ? AND authExpire > NOW()
```

### GET `api/balance.php`
Response `200`: `{ "balance": 250 }` (from `userData.balance`)

### POST `api/coinflip.php`
Request: `{ "call": "heads", "bet": 100 }`
Response `200`: `{ "result": "tails", "won": false, "bet": 100, "balance": 150 }`

| Status | error | When |
|---|---|---|
| 400 | `INVALID_CALL` | `call` isn't `heads` or `tails` |
| 400 | `INVALID_BET` | `bet` isn't a whole number above 0 |
| 400 | `INSUFFICIENT_FUNDS` | `bet` > balance; include `"balance"` |
| 401 | `NOT_LOGGED_IN` | no valid authToken |

Server steps: look up uid, validate input, start a transaction,
`SELECT balance FROM userData WHERE uid = ? FOR UPDATE`, reject if bet > balance,
`random_int(0, 1)` for the result, update balance, commit, return JSON.

Both endpoints only need `userData.uid` and `userData.balance`, which are
already in the schema.

## Merging with the homepage branch
These files exist on both branches, so expect conflicts in:
- `src/App.jsx` – keep the homepage version and add:
  `import CoinFlip from './pages/CoinFlip.jsx'` and
  `<Route path="/games/coin-flip" element={<CoinFlip />} />` above the `<Route element={<Layout />}>` line.
- `src/main.jsx` – keep the homepage version.

Then delete `src/pages/LobbyPlaceholder.jsx`. Everything else merges cleanly.
