import { request, ApiError } from './client.js'
import { getAuthToken } from './auth.js'

// One Blackjack action (api/gameLogic/blackjackGame.php, card 140).
// action: 'state' | 'deal' | 'insurance' | 'no_insurance' | 'even_money' |
//         'hit' | 'stand' | 'double' | 'split' | 'surrender'
// betAmount is only sent with 'deal'.
// Resolves with { success: true, round, balance, balanceChange, shuffled }.
// round: { phase: 'betting' | 'insurance' | 'player' | 'over', bet, hands,
//   activeHand, dealer: { cards, total, soft, blackjack }, insurance,
//   actions, net, shoe: { cardsLeft, reshuffleNext } }; the dealer's hole
// card is '??' until the round is over.
// Throws ApiError with the server's errorMsg; err.data holds the full reply.
export function blackjackAction(action, betAmount) {
  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('invalid auth token', 401))
  }
  const body = { authToken, action }
  if (action === 'deal') body.betAmount = betAmount
  return request('gameLogic/blackjackGame.php', { method: 'POST', body })
}
