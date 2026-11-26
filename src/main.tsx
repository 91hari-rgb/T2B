import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter, MemoryRouter } from 'react-router-dom';
import App from './App';
import { StoreProvider } from './data/store';
import './styles/app.css';

// Hosted single-file build keeps navigation in memory: the host only passes plain #name hashes.
const Router = import.meta.env.MODE === 'artifact' ? MemoryRouter : HashRouter;

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Router>
      <StoreProvider>
        <App />
      </StoreProvider>
    </Router>
  </React.StrictMode>,
);
