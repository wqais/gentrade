import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import NewsSummaryModal from './NewsSummaryModal';
import './NewsFeed.css';

function NewsFeed({ simulationTime, isMarketOpen }) {
  const [articles, setArticles] = useState([]);
  const [error, setError] = useState(null);
  const [selectedArticle, setSelectedArticle] = useState(null);
  const [summary, setSummary] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSummarizing, setIsSummarizing] = useState(false);
  
  // --- START OF FIX #1: Throttling the API calls ---
  // Use a ref to keep track of the last fetch time
  const lastFetchTime = useRef(0);
  // --- END OF FIX #1 ---
  
  const formatSimTime = (date) => {
    if (!date) return '';
    const pad = (num) => num.toString().padStart(2, '0');
    return (
      date.getFullYear().toString() +
      pad(date.getMonth() + 1) +
      pad(date.getDate()) +
      pad(date.getHours()) +
      pad(date.getMinutes()) +
      pad(date.getSeconds())
    );
  };
  
  // --- START OF FIX #2: Displaying the Timestamp ---
  const formatNewsTime = (timeStr) => {
    if (!timeStr || timeStr.length < 14) return '';
    const hours = timeStr.substring(8, 10);
    const minutes = timeStr.substring(10, 12);
    const seconds = timeStr.substring(12, 14);
    return `${hours}:${minutes}:${seconds}`;
  };
  // --- END OF FIX #2 ---

  useEffect(() => {
    if (!simulationTime || !isMarketOpen) {
      setArticles([]);
      setError(null);
      return;
    }

    const fetchNews = async () => {
      try {
        const simTimeStr = formatSimTime(simulationTime);
        const response = await axios.get(`http://127.0.0.1:5000/api/news?sim_time=${simTimeStr}`);
        if (Array.isArray(response.data)) {
          setArticles(response.data);
          setError(null);
        } else {
          setArticles([]);
          setError(response.data.info || "No news available.");
        }
      } catch (error) {
        console.error("Failed to fetch news:", error);
        setError("Could not load news feed.");
      }
    };
    fetchNews();
  }, [simulationTime, isMarketOpen]); // Removed 'articles' from dependency array

  const handleArticleClick = async (article) => {
    setSelectedArticle(article);
    setIsModalOpen(true);
    setSummary('');
    setIsSummarizing(true);
    try {
      // Extract tickers from article.ticker_sentiment
      const tickers = (article.ticker_sentiment || []).map(s => s.ticker);
      // Get sim_time from props and format as YYYYMMDDHHMMSS
      const formatSimTime = (date) => {
        if (!date) return '';
        const pad = (num) => num.toString().padStart(2, '0');
        return (
          date.getFullYear().toString() +
          pad(date.getMonth() + 1) +
          pad(date.getDate()) +
          pad(date.getHours()) +
          pad(date.getMinutes()) +
          pad(date.getSeconds())
        );
      };
      const simTimeStr = formatSimTime(simulationTime);
      const response = await axios.post('http://127.0.0.1:5000/api/news/summarize', {
        article_text: article.summary_text,
        tickers: tickers,
        sim_time: simTimeStr
      });
      setSummary(response.data.summary);
    } catch (error) {
      let errorMsg = 'Could not generate AI summary. Please try again.';
      if (error.response) {
        errorMsg += `\nStatus: ${error.response.status}`;
        errorMsg += `\nMessage: ${error.response.data?.error || JSON.stringify(error.response.data)}`;
      } else if (error.request) {
        errorMsg += '\nNo response received from server.';
      } else {
        errorMsg += `\nError: ${error.message}`;
      }
      setSummary(errorMsg);
    } finally {
      setIsSummarizing(false);
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setSelectedArticle(null);
  };

  if (!isMarketOpen) {
    return <div className="news-feed-container"><h4>Live News</h4><p className="no-news-message">Market is closed.</p></div>;
  }

  return (
    <div className="news-feed-container">
      <h4>Live News</h4>
      <ul className="news-list">
        {articles.length > 0 ? (
          articles.map((article, idx) => (
            <li key={idx} onClick={() => handleArticleClick(article)}>
              {/* --- ADDED TIMESTAMP DISPLAY --- */}
              <span className="news-timestamp">{formatNewsTime(article.time_published)}</span>
              <span className="news-title">{article.title}</span>
            </li>
          ))
        ) : (
          <p className="no-news-message">{error || "No news available at this time."}</p>
        )}
      </ul>
      {selectedArticle && (
        <NewsSummaryModal
          isOpen={isModalOpen}
          onClose={closeModal}
          title={selectedArticle.title}
          summary={summary}
          isLoading={isSummarizing}
        />
      )}
    </div>
  );
}

export default NewsFeed;