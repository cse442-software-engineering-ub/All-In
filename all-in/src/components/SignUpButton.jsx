import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import './LoginButton.css';

// "Sign Up" button next to the landing page's Login (card 229). It opens the
// create-account form (/create-account) straight away, so new players don't
// have to find "Create free account" on the login screen. Like LoginButton
// it's a real <button>, so Space works too, and a fast double-click only
// adds the page to the history once. `id` and `className` are optional.
function SignUpButton({ id, className = '' }) {
  const navigate = useNavigate();
  const leaving = useRef(false);

  const handleClick = () => {
    if (leaving.current) return;
    leaving.current = true;
    navigate('/create-account');
  };

  return (
    <button
      type="button"
      id={id}
      className={`login-button signup-button${className ? ` ${className}` : ''}`}
      onClick={handleClick}
    >
      Sign Up
    </button>
  );
}

export default SignUpButton;
