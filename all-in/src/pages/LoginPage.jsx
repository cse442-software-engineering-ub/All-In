import { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// What login.php's errors mean, for the message under the form
const LOGIN_ERRORS = {
  'invalid email/password': "That email and password don't match an account. Check both and try again.",
  'missing required fields': 'Please fill in both fields.',
};

function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  // Banner from the page that sent us here. Captured once in state: the
  // effect below clears location.state (so a refresh doesn't re-show it),
  // and reading location.state directly would hide the banner right away.
  const [notice] = useState(() => {
    if (location.state?.accountCreated) return 'Account created! Please sign in.';
    if (location.state?.passwordReset) {
      return 'Password updated! Sign in with your new password.';
    }
    return '';
  });

  useEffect(() => {
    if (location.state?.accountCreated || location.state?.passwordReset) {
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, navigate, location.pathname]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!email || !password) {
      setErrorMsg('Please fill in both fields.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(
        `${import.meta.env.BASE_URL}api/auth/login.php`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        }
      );
      const data = await response.json();

      if (data.success) {
        login(data.authToken);
        navigate('/home');
      } else {
        // login.php's short codes in plain words (card 234)
        setErrorMsg(LOGIN_ERRORS[data.errorMsg] || data.errorMsg || 'Something went wrong. Please try again.');
      }
    } catch (err) {
      setErrorMsg('Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="auth-split">
      <div className="auth-split-left">
         <img src={`${import.meta.env.BASE_URL}casinologo-removebg-preview.png`}
        alt="All In logo"
        className="auth-logo"
        />
        <h1 className="auth-wordmark">
        <span className="word-all">ALL</span>
        <span className="word-in">In</span>
       </h1>
        <p className="auth-tagline">
          Social casino play | no real money | just the thrill.
        </p>
      </div>

      <div className="auth-split-right">
        <form className="login-card" onSubmit={handleSubmit}>
          <h2>Welcome back</h2>
          <p className="auth-subtitle">Sign in to keep playing</p>

          {notice && (
            <p className="login-success" role="status">
              {notice}
            </p>
          )}

          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            maxLength={255}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <label htmlFor="password">Password</label>
          <div className="password-field">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              maxLength={255}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((v) => !v)}
              aria-label="Show password"
              aria-pressed={showPassword}
              aria-controls="password"
            >
              {showPassword ? '🙈' : '👁️'}
            </button>
          </div>

          {errorMsg && (
            <p className="login-error" role="alert">
              {errorMsg}
            </p>
          )}

          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in...' : 'Log In'}
          </button>

          <div className="login-links">
            <Link to="/forgot-password">Forgot Password?</Link>
            <Link to="/create-account">Create free account</Link>
          </div>
        </form>
      </div>
    </div>
  );
}

export default LoginPage;