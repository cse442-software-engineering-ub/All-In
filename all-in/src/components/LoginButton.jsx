import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import './LoginButton.css';

// "Login" button that takes the player to the login screen (/login).
// Used in the landing page's top-right corner. `id` and `className` are
// optional so a page can add its own test ID and styling on top.
//
// It's a real <button> rather than a link so both Enter and Space
// activate it (links ignore Space).
function LoginButton({ id, className = '' }) {
  const navigate = useNavigate();
  const leaving = useRef(false);

  const handleClick = () => {
    // A fast double-click would otherwise add /login to the history twice,
    // so Back would land on the login screen again instead of the landing page.
    if (leaving.current) return;
    leaving.current = true;
    navigate('/login');
  };

  return (
    <button
      type="button"
      id={id}
      className={`login-button${className ? ` ${className}` : ''}`}
      onClick={handleClick}
    >
      Login
    </button>
  );
}

export default LoginButton;