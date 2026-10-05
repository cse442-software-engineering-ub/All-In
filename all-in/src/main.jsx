import React, { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { HashRouter } from 'react-router-dom';
import SettingsProvider from './settings/SettingsProvider';
import Notifications from './components/Notifications';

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
