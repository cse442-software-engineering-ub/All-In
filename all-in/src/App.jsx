import { Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import BackgroundMusic from './components/BackgroundMusic';
import LoginPage from './pages/LoginPage';
import CreateAccountPage from './pages/CreateAccountPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import LandingPage from './pages/LandingPage';
import ProfilePage from './pages/ProfilePage';
import StatisticsPage from './pages/StatisticsPage';
import SettingsPage from './pages/SettingsPage';
import HomePage from './pages/HomePage';
import GamePage from './pages/GamePage';
import GameSelectionPage from './pages/GameSelectionPage';
import Placeholder from './pages/Placeholder';
import FriendsPage from './pages/FriendsPage';
import AppLayout from './layout/AppLayout.jsx';
import { BalanceProvider } from './context/BalanceContext.jsx';
import LuckySevens from './pages/LuckySevens.jsx';
import CoinFlip from './pages/CoinFlip.jsx';
import Poker from './pages/Poker.jsx';
import SettingsLoader from './settings/SettingsLoader';
import './App.css';

const BACK_TO_SETTINGS = { to: '/settings', label: 'Back to Settings' };
const BACK_TO_PROFILE = { to: '/profile', label: 'Back to Profile' };

function App() {
  return (
    <AuthProvider>
      {/* One background music player for every page (card 147) */}
      <BackgroundMusic />
      <SettingsLoader />
      <Routes>
        {/* Outside AppLayout so the site header (title, level, balance)
            doesn't show on the settings page */}
        <Route path="/settings" element={<SettingsPage />} />
        {/* Outside AppLayout: the landing page covers the whole screen and
            has its own top bar, so the site header would cover its Login button */}
        <Route path="/" element={<LandingPage />} />
        {/* Outside AppLayout so the black site header doesn't show; the page
            has its own header row with the balance chip, so it still needs
            BalanceProvider (AppLayout normally provides it) */}
        <Route path="/games/coin-flip" element={<BalanceProvider><CoinFlip /></BalanceProvider>} />
        <Route element={<AppLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/create-account" element={<CreateAccountPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/statistics" element={<StatisticsPage />} />
          <Route path="/friends" element={<FriendsPage />} />
          <Route path="/home" element={<HomePage />} />
          <Route path="/games" element={<GameSelectionPage />} />
          <Route path="/games/lucky-sevens" element={<LuckySevens />} />
          <Route path="/games/poker" element={<Poker />} />
          {/* Games that aren't built yet show a "coming soon" stub */}
          <Route path="/games/:gameId" element={<GamePage />} />
          {/* Home's bottom nav links; pages not built yet */}
          <Route path="/leaderboard" element={<Placeholder title="Leaderboard" />} />
          <Route path="/history" element={<Placeholder title="History" />} />
          {/* Settings page links; pages not built yet */}
          <Route path="/terms" element={<Placeholder title="Terms & Privacy" back={BACK_TO_SETTINGS} />} />
          <Route path="/responsible-play" element={<Placeholder title="Responsible Play" back={BACK_TO_SETTINGS} />} />
          {/* Profile's Account Settings links; pages not built yet */}
          <Route path="/change-password" element={<Placeholder title="Change Password" back={BACK_TO_PROFILE} />} />
          <Route path="/account-details" element={<Placeholder title="Account Details" back={BACK_TO_PROFILE} />} />
          <Route path="/game-history" element={<Placeholder title="Game History" back={BACK_TO_PROFILE} />} />
          <Route path="/email" element={<Placeholder title="Email Address" back={BACK_TO_PROFILE} />} />
          {/* Any other address: a "work in progress" page instead of a blank screen */}
          <Route
            path="*"
            element={<Placeholder title="Page not found" message="This page doesn't exist yet. It may still be in the works." />}
          />
        </Route>
      </Routes>
    </AuthProvider>
  );
}

export default App;