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
      {items.map((n) => (
        <div key={n.id} className={`notification notification-${n.kind}`}>{n.message}</div>
      ))}
    </div>
  );
}
