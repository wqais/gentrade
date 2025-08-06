import React, { useState, useEffect } from 'react';

function PortfolioPage() {
  const [portfolio, setPortfolio] = useState({ trades: [], holdings: {} });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPortfolio = async () => {
      setLoading(true);
      try {
        const res = await fetch('http://127.0.0.1:5000/api/portfolio');
        const data = await res.json();
        setPortfolio(data);
      } catch {
        setPortfolio({ trades: [], holdings: {} });
      }
      setLoading(false);
    };
    fetchPortfolio();
  }, []);

  return (
    <div className="main-container">
      <main className="content">
        <div className="portfolio-container">
          <h3>Portfolio</h3>
          <h4>Current Holdings</h4>
          <table className="portfolio-table">
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Quantity</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(portfolio.holdings || {}).map(([sym, qty]) => (
                <tr key={sym}>
                  <td>{sym}</td>
                  <td>{qty}</td>
                </tr>
              ))}
              {Object.keys(portfolio.holdings || {}).length === 0 && (
                <tr>
                  <td colSpan={2}>No holdings</td>
                </tr>
              )}
            </tbody>
          </table>
          <h4>Trade History</h4>
          <table className="portfolio-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Symbol</th>
                <th>Action</th>
                <th>Quantity</th>
                <th>Price</th>
              </tr>
            </thead>
            <tbody>
              {(portfolio.trades || []).slice().reverse().map((t, i) => (
                <tr key={i}>
                  <td>{t.timestamp}</td>
                  <td>{t.symbol}</td>
                  <td>{t.action}</td>
                  <td>{t.quantity}</td>
                  <td>{t.price}</td>
                </tr>
              ))}
              {(portfolio.trades || []).length === 0 && (
                <tr>
                  <td colSpan={5}>No trades executed</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}

export default PortfolioPage;