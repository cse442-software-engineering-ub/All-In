import { Route, Routes } from 'react-router-dom'
import './App.css'
import AppLayout from './layout/AppLayout.jsx'
import Index from './assets/pages/Index.jsx'
import LuckySevens from './pages/LuckySevens.jsx'

function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<Index />} />
        <Route path="/games/lucky-sevens" element={<LuckySevens />} />
      </Route>
    </Routes>
  )
}

export default App
