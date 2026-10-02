import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';

function CreateAccountPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!email || !password) {
      setErrorMsg('Please fill in both fields.');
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
          body: JSON.stringify({ email, password }),
        }
      );
      const data = await response.json();

      if (data.success) {
        navigate('/login', { state: { accountCreated: true } });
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
    <div className="signup-page">
      <form className="signup-card" onSubmit={handleSubmit}>
        <h1>Create Account</h1>

        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          maxLength={255}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          maxLength={255}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        {errorMsg && <p className="signup-error">{errorMsg}</p>}

        <button type="submit" className="btn-primary" disabled={isSubmitting}>
          {isSubmitting ? 'Creating account...' : 'Create Account'}
        </button>

        <Link to="/login">Sign In</Link>
      </form>
    </div>
  );
}

export default CreateAccountPage;