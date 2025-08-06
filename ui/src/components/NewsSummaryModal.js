import React from 'react';
import './NewsSummaryModal.css';

function NewsSummaryModal({ isOpen, onClose, title, summary, isLoading }) {
  if (!isOpen) return null;

  // A simple markdown-to-HTML converter for bullet points
  const formatSummary = (text) => {
    return text
      .split('\n')
      .map((line, i) => {
        if (line.trim().startsWith('*')) {
          return <li key={i}>{line.trim().substring(1).trim()}</li>;
        }
        return null;
      })
      .filter(Boolean);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close-button" onClick={onClose}>&times;</button>
        <h3>{title}</h3>
        <div className="modal-body">
          <h4>AI-Powered Summary:</h4>
          {isLoading ? (
            <div className="spinner"></div>
          ) : (
            <ul>{formatSummary(summary)}</ul>
          )}
        </div>
      </div>
    </div>
  );
}

export default NewsSummaryModal;