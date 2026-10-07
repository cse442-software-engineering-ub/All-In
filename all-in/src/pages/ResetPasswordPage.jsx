import { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';

function Shell({ children }) {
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
        <p className="auth-tagline">Almost there — set your new password.</p>
      </div>
      <div className="auth-split-right">{children}</div>
    </div>
  );
}

// Shown instead of the form when the link itself can't be used, so the
// player isn't asked to type a new password that will be rejected anyway.
function DeadLink({ message }) {
  return (
    <Shell>
      <div className="reset-password-card">
        <p className="reset-error" role="alert">
          {message}
        </p>
        <div className="login-links">
          <Link to="/forgot-password">Request a new link</Link>
        </div>
      </div>
    </Shell>
  );
}

const MISSING_LINK_MSG =
  'This reset link is missing or invalid. Please request a new one.';
const EXPIRED_LINK_MSG =
  'This reset link has expired. Reset links only work for 15 minutes, so please request a new one.';

function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  // The emailed link should look like /reset-password?token=<token>.
  // initPasswordReset.php currently builds /reset-password?=<token> (no key),
  // which URLSearchParams files under the empty-string key, so accept both.
  const token = searchParams.get('token') || searchParams.get('') || null;

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [linkProblem, setLinkProblem] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!newPassword || !confirmPassword) {
      setErrorMsg('Please fill in both fields.');
      return;
    }
    if (newPassword.length < 5) {
      setErrorMsg('Password must be at least 5 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(
        `${import.meta.env.BASE_URL}api/auth/endPasswordReset.php`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ resetToken: token, newPassword }),
        }
      );
      const data = await response.json();

      if (data.success) {
        navigate('/login', { state: { passwordReset: true } });
      } else if (data.errorMsg === 'token expired') {
        setLinkProblem(EXPIRED_LINK_MSG);
      } else if (data.errorMsg === 'invalid token') {
        setLinkProblem(MISSING_LINK_MSG);
      } else if (data.errorMsg === 'invalid password') {
        setErrorMsg('Password must be at least 5 characters.');
      } else {
        setErrorMsg('Something went wrong. Please try again.');
      }
    } catch {
      setErrorMsg('Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!token) {
    return <DeadLink message={MISSING_LINK_MSG} />;
  }
  if (linkProblem) {
    return <DeadLink message={linkProblem} />;
  }

  return (
    <Shell>
      <form className="reset-password-card" onSubmit={handleSubmit}>
        <h2>Fresh deck, fresh password</h2>
        <p className="auth-subtitle">Choose something you'll remember</p>

        <label htmlFor="newPassword">New Password</label>
        <input
          id="newPassword"
          type="password"
          maxLength={255}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />

        <label htmlFor="confirmPassword">Confirm Password</label>
        <input
          id="confirmPassword"
          type="password"
          maxLength={255}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />

        {errorMsg && (
          <p className="reset-error" role="alert">
            {errorMsg}
          </p>
        )}

        <button type="submit" className="btn-primary" disabled={isSubmitting}>
          {isSubmitting ? 'Resetting...' : 'Reset Password'}
        </button>

        <div className="login-links">
          <Link to="/login">Back to Sign In</Link>
        </div>
      </form>
    </Shell>
  );
}

export default ResetPasswordPage;