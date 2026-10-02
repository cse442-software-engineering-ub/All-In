import { Route, Routes } from 'react-router-dom';
import ProfilePage from './pages/ProfilePage';
import './App.css';

function App() {
  return (
    <Routes>
      <Route path="/profile" element={<ProfilePage />} />
      <Route path="/home" element={<div>Home page (not built yet)</div>} />
    </Routes>
  );
}

export default App;
