import { useState } from 'react';
import { Link } from 'react-router-dom';

function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmationShown, setConfirmationShown] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!email) {
      setErrorMsg('Please enter your email.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(
        `${import.meta.env.BASE_URL}api/auth/reset_request.php`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        }
      );
      const data = await response.json();

      if (data.success) {
        setConfirmationShown(true);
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
    <div className="forgot-password-page">
      <form className="forgot-password-card" onSubmit={handleSubmit}>
        <h1>Reset Password</h1>

        {confirmationShown ? (
          <p className="reset-confirmation">
            If that email is registered, a reset link has been sent.
          </p>
        ) : (
          <>
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            {errorMsg && <p className="reset-error">{errorMsg}</p>}

            <button
              type="submit"
              className="btn-primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Sending...' : 'Send Reset Link'}
            </button>
          </>
        )}

        <Link to="/login">Back to Sign In</Link>
      </form>
    </div>
  );
}

export default ForgotPasswordPage;