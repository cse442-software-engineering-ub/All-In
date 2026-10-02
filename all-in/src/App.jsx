import { Route, Routes } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import './App.css';

function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/home" element={<div>Home page (not built yet)</div>} />
    </Routes>
  );
}

export default App;
