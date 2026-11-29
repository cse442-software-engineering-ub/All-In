import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/client';
import { changePassword } from '../api/password';
import './ChangePasswordModal.css';

// Change Password pop-up on Profile (card 184), styled like the login box
// (.login-card in App.css). It asks for the player's current password (card
// 223), then the new password twice. It checks the same rules as the reset
// page before sending to api/auth/changePassword.php (card 183), which refuses
// the change when the current password is wrong (card 222).
// onDone runs after the password is saved (the server has ended the login);
// onLoggedOut runs when the server says the login has expired;
// onClose runs on Cancel, Esc or a click outside the box.

const MIN_LENGTH = 5; // same as register.php and changePassword.php
const EMPTY = 'Please fill in all three fields.';
const TOO_SHORT = 'Password must be at least 5 characters.';
const NO_MATCH = 'Passwords do not match.';
const SAME = 'New password must be different from your current one.';
const WRONG_CURRENT = 'Current password is incorrect.';
const FAILED = 'Something went wrong. Please try again.';

function PasswordInput({ id, label, value, onChange, shown, onToggle, inputRef, autoComplete = 'new-password' }) {
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <div className="password-field">
        <input
          ref={inputRef}
          id={id}
          type={shown ? 'text' : 'password'}
          autoComplete={autoComplete}
          maxLength={255}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          className="password-toggle"
          onClick={onToggle}
          aria-label={`Show ${label.toLowerCase()}`}
          aria-pressed={shown}
          aria-controls={id}
        >
          {shown ? '🙈' : '👁️'}
        </button>
      </div>
    </>
  );
}

export default function ChangePasswordModal({ onClose, onDone, onLoggedOut }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);
  // Set right away on submit, before React re-renders, so a fast
  // double-click can't send twice
  const sendLock = useRef(false);
  const firstInput = useRef(null);

  useEffect(() => {
    firstInput.current?.focus();
  }, []);

  // Esc closes the pop-up, except while the new password is being saved
  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape' && !sendLock.current) onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (sendLock.current) return;
    setErrorMsg('');

    if (!currentPassword || !newPassword || !confirmPassword) {
      setErrorMsg(EMPTY);
      return;
    }
    if (newPassword.length < MIN_LENGTH) {
      setErrorMsg(TOO_SHORT);
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg(NO_MATCH);
      return;
    }
    if (newPassword === currentPassword) {
      setErrorMsg(SAME);
      return;
    }

    sendLock.current = true;
    setSaving(true);
    try {
      await changePassword({ currentPassword, newPassword });
    } catch (err) {
      sendLock.current = false;
      setSaving(false);
      const msg = err instanceof ApiError ? err.message : '';
      if (msg === 'not logged in') {
        onLoggedOut();
        return;
      }
      if (msg === 'wrong current password') {
        // nothing was saved: clear the wrong password so it can be typed again
        setErrorMsg(WRONG_CURRENT);
        setCurrentPassword('');
        firstInput.current?.focus();
        return;
      }
      setErrorMsg(msg === 'invalid password' ? TOO_SHORT : FAILED);
      return;
    }
    onDone();
  }

  return (
    <div
      className="cpw-backdrop"
      role="presentation"
      // a click on the dark area (not on the box) closes it
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !sendLock.current) onClose();
      }}
    >
      <form
        id="change_password_dialog"
        className="login-card cpw-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="change_password_title"
        onSubmit={handleSubmit}
        noValidate
      >
        <h2 id="change_password_title">Change Password</h2>
        <p className="auth-subtitle">Enter your current password, then pick a new one</p>

        <PasswordInput
          id="change_password_current"
          label="Current Password"
          value={currentPassword}
          onChange={setCurrentPassword}
          shown={showCurrent}
          onToggle={() => setShowCurrent((v) => !v)}
          inputRef={firstInput}
          autoComplete="current-password"
        />
        <PasswordInput
          id="change_password_new"
          label="New Password"
          value={newPassword}
          onChange={setNewPassword}
          shown={showNew}
          onToggle={() => setShowNew((v) => !v)}
        />
        <PasswordInput
          id="change_password_confirm"
          label="Confirm Password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          shown={showConfirm}
          onToggle={() => setShowConfirm((v) => !v)}
        />

        {errorMsg && (
          <p id="change_password_error" className="login-error" role="alert">
            {errorMsg}
          </p>
        )}

        <button id="change_password_submit" type="submit" className="btn-primary" disabled={saving}>
          {saving ? 'Changing...' : 'Change Password'}
        </button>

        <div className="login-links">
          <button id="change_password_cancel" type="button" className="cpw-cancel" onClick={onClose} disabled={saving}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
