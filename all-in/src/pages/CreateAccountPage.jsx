import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';

// Card 234: the email is checked before the form is sent, the same way
// api/auth/register.php checks it (card 233): something before the @, and
// after it a domain with a dot and a 2+ letter ending, like name@site.com.
// test@test is refused here instead of making an account.
const EMAIL_PATTERN = /^[^\s@]+@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}$/;
const EMAIL_INVALID = 'Please enter a valid email address, like name@site.com.';
// register.php's email errors, shown under the Email field
const EMAIL_ERRORS = {
  'invalid email format': EMAIL_INVALID,
  'invalid email': 'An account with this email already exists. Try signing in.',
};

function emailProblem(email) {
  return EMAIL_PATTERN.test(email.trim()) ? '' : EMAIL_INVALID;
}

function CreateAccountPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  // the error under the Email field ('' when there's none)
  const [emailError, setEmailError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setEmailError('');

    if (!email || !password) {
      setErrorMsg('Please fill in both fields.');
      return;
    }

    const problem = emailProblem(email);
    if (problem) {
      setEmailError(problem);
      return;
    }

    if (password.length < 5) {
      setErrorMsg('Password must be at least 5 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(
        `${import.meta.env.BASE_URL}api/auth/register.php`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim(), password }),
        }
      );
      const data = await response.json();

      if (data.success) {
        navigate('/login', { state: { accountCreated: true } });
      } else if (EMAIL_ERRORS[data.errorMsg]) {
        setEmailError(EMAIL_ERRORS[data.errorMsg]);
      } else {
        setErrorMsg(data.errorMsg || 'Something went wrong.');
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
        <p className="auth-tagline">Join the table — no real money, just the thrill.</p>
      </div>

      <div className="auth-split-right">
        {/* noValidate: the browser's own pop-up let test@test through, so
            the email is checked here instead (card 234) */}
        <form className="signup-card" onSubmit={handleSubmit} noValidate>
          <h2>Create your account</h2>
          <p className="auth-subtitle">Sign up to start playing</p>

          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            maxLength={255}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              // once an error shows, it clears as soon as the email is fixed
              if (emailError) setEmailError(emailProblem(e.target.value));
            }}
            onBlur={() => { if (email.trim()) setEmailError(emailProblem(email)); }}
            aria-invalid={emailError ? true : undefined}
            aria-describedby={emailError ? 'email_error' : undefined}
          />
          {emailError && <p id="email_error" className="signup-field-error" role="alert">{emailError}</p>}

          <label htmlFor="password">Password</label>
          <div className="password-field">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              maxLength={255}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? '🙈' : '👁️'}
            </button>
          </div>

          {errorMsg && <p className="signup-error">{errorMsg}</p>}

          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Creating account...' : 'Create Account'}
          </button>

          <div className="login-links">
            <Link to="/login">Sign In</Link>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateAccountPage;