import { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const accountCreated = location.state?.accountCreated;

  useEffect(() => {
    if (accountCreated) {
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [accountCreated, navigate, location.pathname]);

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
        setErrorMsg(data.errorMsg || 'Invalid email/password');
      }
    } catch (err) {
      setErrorMsg('Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={handleSubmit}>
        <h1>All In</h1>

        {accountCreated && (
          <p className="login-success">
            Account created! Please sign in.
          </p>
        )}

        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          value={email}
          maxLength={255}
          onChange={(e) => setEmail(e.target.value)}
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          value={password}
          maxLength={255}
          onChange={(e) => setPassword(e.target.value)}
        />

        {errorMsg && <p className="login-error">{errorMsg}</p>}

        <button type="submit" className="btn-primary" disabled={isSubmitting}>
          {isSubmitting ? 'Signing in...' : 'Log In'}
        </button>

        <div className="login-links">
          <Link to="/forgot-password">Forgot Password?</Link>
          <Link to="/create-account">Create free account</Link>
        </div>
      </form>
    </div>
  );
}

export default LoginPage;