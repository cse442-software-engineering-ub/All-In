import './SaveToast.css';

// "Settings saved" / "Settings not saved" pop-up at the top of the page
// (the sound settings on Profile). It never takes clicks, so it can't block
// the controls.
// `toast` is { id, ok } or null; `visible` drives the fade.
export default function SaveToast({ toast, visible }) {
  return (
    <div className="save-toast-wrap" aria-live="polite" role="status">
      {toast && (
        <div
          id="settings_save_toast"
          key={toast.id}
          className={`save-toast ${toast.ok ? 'is-ok' : 'is-error'}${visible ? ' is-visible' : ''}`}
        >
          <span aria-hidden="true">{toast.ok ? '✓' : '✕'}</span>
          {toast.ok ? 'Settings saved' : 'Settings not saved'}
        </div>
      )}
    </div>
  );
}
