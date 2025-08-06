import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Dashboard from './pages/dashboard';
import LoginPage from './pages/loginpage';
import RegisterPage from './pages/registerpage';
import Navbar from './components/Navbar'; // Import Navbar
import TradeHistoryPage from './pages/TradeHistoryPage';
import TechnicalAnalysisPage from './pages/TechnicalAnalysisPage'; // Import new pages
import TradePage from './pages/TradePage';
import PortfolioPage from './pages/PortfolioPage';
import ProfilePage from './pages/ProfilePage';
import './App.css'; // A main CSS file for layout

function App() {
  const [token, setToken] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  // --- SIMULATION TIME STATE ---
  const [simulationTime, setSimulationTime] = useState(new Date('2025-07-30T09:24:00'));
  useEffect(() => {
    // 1 sim second = 0.1667 real second (10s real = 1m sim)
    const interval = setInterval(() => {
      setSimulationTime(prev => new Date(prev.getTime() + 1000)); // +1 sim second
    }, 167); // 1000ms / 6
    return () => clearInterval(interval);
  }, []);

  // Market open/close logic
  const marketOpenTime = new Date('2025-07-30T09:30:00');
  const isMarketOpen = simulationTime >= marketOpenTime;
  const minutesToOpen = Math.max(0, Math.ceil((marketOpenTime - simulationTime) / 60000));

  useEffect(() => {
    const storedToken = localStorage.getItem('access_token');
    if (storedToken) {
      setToken(storedToken);
    }
    setIsAuthLoading(false);
  }, []);

  const handleLogin = (newToken) => {
    setToken(newToken);
    localStorage.setItem('access_token', newToken);
  };

  const handleLogout = () => {
    setToken(null);
    localStorage.removeItem('access_token');
  };
  
  // To prevent a flicker while checking for the token
  if (isAuthLoading) {
    return <div>Loading...</div>;
  }

  return (
    <Router>
      {token ? (
        // Authenticated user view
        <div className="app-layout">
          <Navbar onLogout={handleLogout} simulationTime={simulationTime} isMarketOpen={isMarketOpen} minutesToOpen={minutesToOpen} />
          <main className="app-content">
            <Routes>
              <Route path="/" element={<Dashboard simulationTime={simulationTime} isMarketOpen={isMarketOpen} minutesToOpen={minutesToOpen} />} />
              <Route path="/trade" element={<TradePage />} />
              <Route path="/portfolio" element={<PortfolioPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="*" element={<Navigate to="/" />} />
            </Routes>
          </main>
        </div>
      ) : (
        // Public view for non-authenticated users
        <Routes>
          <Route path="/login" element={<LoginPage onLogin={handleLogin} />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="*" element={<Navigate to="/login" />} />
        </Routes>
      )}
    </Router>
  );
}

export default App;