import { useState } from 'react';
import { Link } from 'react-router-dom';

// initPasswordReset.php answers { success, errorMsg }. Turn its raw
// errorMsg into something a player can act on; anything unexpected
// (email sending or database failures) gets a generic retry message so
// server details never show on screen.
function friendlyError(errorMsg) {
  if (errorMsg === 'unregistered email') {
    return "We couldn't find an account with that email.";
  }
  return "We couldn't send the reset email. Please try again in a minute.";
}

function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmationShown, setConfirmationShown] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMsg('Please enter your email.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(
        `${import.meta.env.BASE_URL}api/auth/initPasswordReset.php`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: trimmedEmail }),
        }
      );
      const data = await response.json();

      if (data.success) {
        setConfirmationShown(true);
      } else {
        setErrorMsg(friendlyError(data.errorMsg));
      }
    } catch {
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
        <p className="auth-tagline">We'll get you back to the table.</p>
      </div>

      <div className="auth-split-right">
        <form className="forgot-password-card" onSubmit={handleSubmit}>
          <h2>Reset your password</h2>
          <p className="auth-subtitle">Enter the email on your account</p>

          {confirmationShown ? (
            <p className="reset-confirmation" role="status">
              A reset link has been sent to your email.
            </p>
          ) : (
            <>
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                maxLength={255}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              {errorMsg && (
                <p className="reset-error" role="alert">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                className="btn-primary"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Sending...' : 'Send Reset Link'}
              </button>
            </>
          )}

          <div className="login-links">
            <Link to="/login">Back to Sign In</Link>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ForgotPasswordPage;