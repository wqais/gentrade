import React from 'react';
import { NavLink } from 'react-router-dom';
import './Navbar.css';

// The onLogout prop is passed from App.js
function Navbar({ onLogout, simulationTime, isMarketOpen, minutesToOpen }) {
  // A simple way to get the username stored during login
  const getUsername = () => {
    try {
      const token = localStorage.getItem('access_token');
      if (!token) return 'User';
      // The username is not in the token, so we can't decode it here.
      // For now, let's just use a generic greeting.
      // A better way would be to store the username in localStorage at login.
      return 'Trader';
    } catch (e) {
      return 'User';
    }
  };

  // Format simulation time with seconds
  const formatSimTime = (date) => {
    if (!date) return '';
    const pad = (num) => num.toString().padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  };

  return (
    <nav className="navbar">
      <div className="navbar-brand">
        <NavLink to="/">GenTrade</NavLink>
      </div>
      <div className="navbar-links">
        <NavLink to="/" end className="nav-link">
          Dashboard
        </NavLink>
        <NavLink to="/trade" className="nav-link">
          Trade
        </NavLink>
        <NavLink to="/portfolio" className="nav-link">
          Portfolio
        </NavLink>
        <NavLink to="/profile" className="nav-link">
          Profile
        </NavLink>
      </div>
      <div className="navbar-user">
        <span>Welcome, {getUsername()}</span>
        <span className="sim-time">
          Sim Time: {formatSimTime(simulationTime)}
        </span>
        {!isMarketOpen && (
          <span className="market-status">
            Market is closed. Opens in {minutesToOpen} min.
          </span>
        )}
        <button onClick={onLogout} className="logout-button-nav">
          Logout
        </button>
      </div>
    </nav>
  );
}

export default Navbar;