import React, { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { HashRouter } from 'react-router-dom';
import SettingsProvider from './settings/SettingsProvider';
import Notifications from './components/Notifications';

// HashRouter keeps the route after the # (e.g. /cse-442ae/#/reset-password),
// so the server only ever loads index.html. Aptitude ignores .htaccess, so
// with BrowserRouter any typed-in or emailed link returned a 404.
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <StrictMode>
    <SettingsProvider>
      <HashRouter>
        <App />
      </HashRouter>
      <Notifications />
    </SettingsProvider>
  </StrictMode>
);