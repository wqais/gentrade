import React, { useState, useEffect } from 'react';

function TradePage() {
  const [symbol, setSymbol] = useState('MSFT');
  const [action, setAction] = useState('BUY');
  const [quantity, setQuantity] = useState(1);
  const [price, setPrice] = useState('');
  const [livePrice, setLivePrice] = useState(null);
  const [status, setStatus] = useState('');
  const [isTradingHours, setIsTradingHours] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const stockList = ['MSFT', 'AAPL', 'WMT', 'TSLA', 'UL', 'GOOG', 'IBM'];

  useEffect(() => {
    let interval;
    const fetchLive = async () => {
      try {
        const res = await fetch(`http://127.0.0.1:5000/api/live_price/${symbol}`);
        const data = await res.json();
        if (data.price) setLivePrice(data.price);
        else setLivePrice(null);
      } catch {
        setLivePrice(null);
      }
      try {
        const now = new Date();
        const hour = now.getHours();
        const minute = now.getMinutes();
        setIsTradingHours(hour === 10 || (hour === 11 && minute === 0));
      } catch {
        setIsTradingHours(true);
      }
    };
    fetchLive();
    interval = setInterval(fetchLive, 5000);
    return () => clearInterval(interval);
  }, [symbol]);

  const handleTrade = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setStatus('');
    try {
      const res = await fetch('http://127.0.0.1:5000/api/trade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symbol,
          action,
          quantity,
          price: price || livePrice,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setStatus('Trade executed successfully!');
      } else {
        setStatus(data.error || 'Trade failed.');
      }
    } catch {
      setStatus('Trade failed.');
    }
    setIsSubmitting(false);
  };

  return (
    <div className="main-container">
      <main className="content">
        <div className="trade-form-container">
          <h3>Trade</h3>
          <form className="trade-form" onSubmit={handleTrade}>
            <label>
              Symbol:
              <select value={symbol} onChange={e => setSymbol(e.target.value)}>
                {stockList.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Action:
              <select value={action} onChange={e => setAction(e.target.value)}>
                <option value="BUY">Buy</option>
                <option value="SELL">Sell</option>
              </select>
            </label>
            <label>
              Quantity:
              <input
                type="number"
                min="1"
                value={quantity}
                onChange={e => setQuantity(Number(e.target.value))}
                required
              />
            </label>
            <label>
              Price:
              <input
                type="number"
                min="0"
                step="0.0001"
                value={price}
                onChange={e => setPrice(e.target.value)}
                placeholder={livePrice ? `Live: ${livePrice}` : 'Enter price'}
                disabled
              />
            </label>
            <div className="live-price">
              Live Price: {livePrice !== null ? livePrice : 'Loading...'}
            </div>
            <button
              type="submit"
              disabled={!isTradingHours || isSubmitting || !livePrice}
              className="trade-btn"
            >
              {isTradingHours ? (isSubmitting ? 'Processing...' : 'Execute Trade') : 'Trading Closed'}
            </button>
          </form>
          {status && <div className="trade-status">{status}</div>}
          {!isTradingHours && (
            <div className="trade-warning">
              Trading is allowed only during trading hours (10:00-11:00).
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default TradePage;