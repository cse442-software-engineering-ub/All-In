import { Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import CreateAccountPage from './pages/CreateAccountPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import LandingPage from './pages/LandingPage';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';
import AppLayout from './layout/AppLayout.jsx';
import LuckySevens from './pages/LuckySevens.jsx';
import './App.css';

function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Outside AppLayout so the site header (title, level, balance)
            doesn't show on the settings page */}
        <Route path="/settings" element={<SettingsPage />} />
        <Route element={<AppLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/create-account" element={<CreateAccountPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/home" element={<div>Home page (not built yet)</div>} />
          <Route path="/games/lucky-sevens" element={<LuckySevens />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}

export default App;
