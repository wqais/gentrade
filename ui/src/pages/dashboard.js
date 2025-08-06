import React, { useState, useEffect, useRef, useCallback } from 'react';
import './dashboard.css';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import Portfolio from '../components/portfolio';
import axios from 'axios';
import NewsFeed from '../components/NewsFeed';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

// The onLogout prop is passed down from App.js
function Dashboard({ onLogout, simulationTime, isMarketOpen, minutesToOpen }) {
  // States for live data simulation
  const [minuteData, setMinuteData] = useState([]);
  const [isPolling, setIsPolling] = useState(false);
  const [currentTime, setCurrentTime] = useState(null);
  const [currentPhase, setCurrentPhase] = useState(null);

  // States for historical chart
  const [selectedStock, setSelectedStock] = useState(null);
  const [historicalData, setHistoricalData] = useState(null);
  const [isLoadingChart, setIsLoadingChart] = useState(false);

  // NEW: State for trade quantity inputs
  const [tradeQuantities, setTradeQuantities] = useState({});
  const endTime = new Date('2025-07-10T11:00:00');

  const pollIntervalRef = useRef(null);
  const stateRef = useRef();
  stateRef.current = { currentTime, currentPhase };

  const phaseOrder = ['open', 'high', 'low', 'close'];
  const watchlist = ['WMT', 'UL', 'TSLA', 'MSFT', 'IBM', 'GOOG', 'AAPL'];

  // All your existing functions (formatDateTime, stopPolling, fetchMinuteData) remain the same
  const formatDateTime = (date) => {
    if (!date) return '';
    const pad = (num) => num.toString().padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  };

  const stopPolling = useCallback(() => {
    if (pollIntervalRef.current) {
      console.log("Stopping simulation.");
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
    setIsPolling(false);
    setCurrentPhase(null);
  }, []);
  
  const fetchMinuteData = useCallback(async (timeToFetch) => {
    const formattedTime = formatDateTime(timeToFetch);
    try {
      const response = await fetch(`http://127.0.0.1:5000/api/get_live_data?timestamp=${formattedTime}`);
      const data = await response.json();
      if (data.error) {
        console.error("API Error:", data.error);
        stopPolling();
        return null;
      }
      return data;
    } catch (error) {
      console.error("Fetch Error:", error);
      stopPolling();
      return null;
    }
  }, [stopPolling]);


  useEffect(() => {
    const startTime = new Date('2025-07-10T10:00:00');
    const initialize = async () => {
        const initialData = await fetchMinuteData(startTime);
        if (initialData) {
            setMinuteData(initialData);
            setCurrentTime(startTime);
            setCurrentPhase('open');
            setIsPolling(true);
        }
    };
    initialize();
    
    const advanceSimulation = async () => {
      const { currentTime, currentPhase } = stateRef.current;
      if (!currentTime) return;
      const currentIndex = phaseOrder.indexOf(currentPhase);
      const isMinuteRollover = currentIndex === phaseOrder.length - 1;
      if (isMinuteRollover) {
        const nextMinuteTime = new Date(currentTime.getTime() + 60 * 1000);
        if (nextMinuteTime >= endTime) {
          stopPolling();
          return;
        }
        const newData = await fetchMinuteData(nextMinuteTime);
        if (newData) {
          setMinuteData(newData);
          setCurrentTime(nextMinuteTime);
          setCurrentPhase('open');
        }
      } else {
        const nextPhase = phaseOrder[currentIndex + 1];
        setCurrentPhase(nextPhase);
      }
    };
    pollIntervalRef.current = setInterval(advanceSimulation, 2500);
    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, [fetchMinuteData, stopPolling]);


  const handleStockClick = async (symbol) => {
    // This function remains the same
    console.log(`Fetching historical data for ${symbol}...`);
    setSelectedStock(symbol);
    setIsLoadingChart(true);
    setHistoricalData(null);

    try {
      const response = await fetch(`http://127.0.0.1:5000/api/historical/${symbol}`);
      if (!response.ok) {
        const errorData = await response.json().catch(() => null); 
        const errorMessage = errorData?.error || `Server responded with status: ${response.status}`;
        throw new Error(errorMessage);
      }
      const data = await response.json();
      const chartData = {
        labels: data.labels,
        datasets: [
          {
            label: `${symbol} Close Price`,
            data: data.values,
            borderColor: 'rgb(75, 192, 192)',
            backgroundColor: 'rgba(75, 192, 192, 0.5)',
            tension: 0.1
          },
        ],
      };
      setHistoricalData(chartData);
    } catch (error) {
      console.error("Failed to fetch historical data:", error.message);
      setHistoricalData(null); 
    } finally {
      setIsLoadingChart(false);
    }
  };

  const chartOptions = {
    // This object remains the same
    responsive: true,
    plugins: {
      legend: { position: 'top' },
      title: { display: true, text: `Historical Daily Close Price for ${selectedStock}`, font: { size: 16 } },
    },
    scales: {
      x: { title: { display: true, text: 'Date' } },
      y: { title: { display: true, text: 'Close Price (USD)' } }
    }
  };

  // --- NEW FUNCTIONS FOR TRADING ---
  const handleQuantityChange = (symbol, value) => {
    setTradeQuantities(prev => ({ ...prev, [symbol]: value }));
  };
  
  const handleBuyStock = async (symbol, price) => {
    const quantity = parseInt(tradeQuantities[symbol], 10);
    if (!quantity || quantity <= 0) {
      alert("Please enter a valid quantity.");
      return;
    }

    try {
      const token = localStorage.getItem('access_token');
      await axios.post('http://127.0.0.1:5000/api/trade', 
        { symbol, quantity, price, trade_type: 'BUY' },
        { headers: { 'Authorization': `Bearer ${token}` } }
      );
      alert(`Successfully bought ${quantity} of ${symbol}`);
      // After a successful trade, the simplest way to see the update is to reload.
      // A more advanced solution would involve a shared state or callback to refetch the portfolio.
      window.location.reload();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to execute trade.');
    }
  };

  // Only show live prices if market is open
  const getDisplayValue = (stockData) => {
    if (!isMarketOpen) return null;
    return isPolling && stockData && currentPhase && stockData[currentPhase] 
      ? stockData[currentPhase] : null;
  };

  return (
    <div className="App">
      <div className="main-container">
        <aside className="watchlist">
          <NewsFeed simulationTime={simulationTime} isMarketOpen={isMarketOpen} />
          <h2>Watchlist</h2>
          <ul>
            {watchlist.map(stockSymbol => {
              const stockData = minuteData.find(d => d.symbol === stockSymbol);
              const displayValue = getDisplayValue(stockData);

              return (
                // Changed the li to a container
                <li key={stockSymbol}>
                  <div className="stock-info" onClick={() => handleStockClick(stockSymbol)}>
                    <span className={`stock-symbol ${selectedStock === stockSymbol ? 'active' : ''}`}>{stockSymbol}</span>
                    <span className="stock-value">{displayValue ? displayValue.toFixed(4) : '---'}</span>
                  </div>

                  {/* NEW: Trade execution UI */}
                  <div className="trade-controls">
                    <input 
                      type="number"
                      min="1"
                      placeholder="Qty"
                      className="quantity-input"
                      value={tradeQuantities[stockSymbol] || ''}
                      onChange={(e) => handleQuantityChange(stockSymbol, e.target.value)}
                      onClick={(e) => e.stopPropagation()} // Prevents stock click
                    />
                    <button 
                      className="buy-button" 
                      onClick={(e) => {
                        e.stopPropagation();
                        if (displayValue) handleBuyStock(stockSymbol, displayValue);
                        else alert("Cannot trade, price not available.");
                      }}
                    >
                      Buy
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </aside>

        <main className="content">
          {/* NEW: Portfolio Component */}
          <Portfolio />
          
          {isLoadingChart && <p>Loading chart...</p>}
          
          {!isLoadingChart && historicalData && (
            <div className="chart-container">
              <Line options={chartOptions} data={historicalData} />
            </div>
          )}

          {!isLoadingChart && !historicalData && (
            <div className="placeholder">
              <h3>Welcome to the Trading Dashboard</h3>
              <p>Click on a stock from the watchlist to view its historical price chart.</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default Dashboard;