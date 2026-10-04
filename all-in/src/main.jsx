// import { StrictMode } from 'react'
// import { createRoot } from 'react-dom/client'
// import './index.css'
// import App from './App.jsx'

// createRoot(document.getElementById('root')).render(
//   <StrictMode>
//     <App />
//   </StrictMode>,
// )


import React, { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css'; 
import { BrowserRouter } from 'react-router-dom';
import SettingsProvider from './settings/SettingsProvider';
import Notifications from './components/Notifications';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <StrictMode>
    <SettingsProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <App />
      </BrowserRouter>
      <Notifications />
    </SettingsProvider>
  </StrictMode>
);