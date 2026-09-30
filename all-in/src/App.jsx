import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import Home from './pages/Home.jsx'
import Placeholder from './pages/Placeholder.jsx'
import GamePage from './pages/GamePage.jsx'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/leaderboard" element={<Placeholder title="Leaderboard" />} />
        <Route path="/profile" element={<Placeholder title="Profile" />} />
        <Route path="/history" element={<Placeholder title="History" />} />
        <Route path="/settings" element={<Placeholder title="Settings" />} />
        <Route path="/games/:gameId" element={<GamePage />} />
        <Route path="*" element={<Placeholder title="Page not found" />} />
      </Route>
    </Routes>
  )
}
