import { Routes, Route } from 'react-router-dom'
import CoinFlip from './pages/CoinFlip.jsx'
import LobbyPlaceholder from './pages/LobbyPlaceholder.jsx'

export default function App() {
  return (
    <Routes>
      <Route path="/games/coin-flip" element={<CoinFlip />} />
      {/* Stand-in for the homepage, which lives on its own branch */}
      <Route path="*" element={<LobbyPlaceholder />} />
    </Routes>
  )
}
