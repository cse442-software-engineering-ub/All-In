import { useEffect, useState } from 'react';
import { onNotification } from '../audio/sharedPlayer';
import './Notifications.css';

const SHOW_MS = 4000;

// Displays the notifications the shared player lets through.
export default function Notifications() {
  const [items, setItems] = useState([]);

  useEffect(() => onNotification((n) => {
    setItems((prev) => [...prev, n]);
    setTimeout(() => setItems((prev) => prev.filter((i) => i.id !== n.id)), SHOW_MS);
  }), []);

  return (
    <div className="notifications" aria-live="polite">
      {items.map((n) => (n.href ? (
        // a plain link: this sits outside the router, and the app's
        // addresses are #/... ones, so the browser opens the page itself
        <a key={n.id} href={n.href} className={`notification notification-${n.kind} notification-link`}>{n.message}</a>
      ) : (
        <div key={n.id} className={`notification notification-${n.kind}`}>{n.message}</div>
      )))}
    </div>
  );
}
