import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './portfolio.css';

function Portfolio() {
  const [portfolio, setPortfolio] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchPortfolio = async () => {
    try {
      const token = localStorage.getItem('access_token');
      if (!token) {
        throw new Error('No access token found.');
      }

      const response = await axios.get('http://127.0.0.1:5000/api/portfolio', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      setPortfolio(response.data);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to fetch portfolio.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPortfolio();
  }, []);

  if (isLoading) return <div className="portfolio-container"><p>Loading portfolio...</p></div>;
  if (error) return <div className="portfolio-container"><p className="error-message">{error}</p></div>;
  if (!portfolio) return null;

  return (
    <div className="portfolio-container">
      <h3>My Portfolio</h3>
      <div className="cash-balance">
        Cash: <span>${parseFloat(portfolio.cash_balance).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
      </div>
      <table className="holdings-table">
        <thead>
          <tr>
            <th>Symbol</th>
            <th>Quantity</th>
            <th>Avg. Cost/Share</th>
            <th>Total Cost</th>
          </tr>
        </thead>
        <tbody>
          {portfolio.holdings.length > 0 ? (
            portfolio.holdings.map(holding => (
              <tr key={holding.symbol}>
                <td>{holding.symbol}</td>
                <td>{holding.quantity}</td>
                <td>${parseFloat(holding.average_purchase_price).toFixed(2)}</td>
                <td>${(holding.quantity * holding.average_purchase_price).toFixed(2)}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan="4">You have no holdings.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export default Portfolio;