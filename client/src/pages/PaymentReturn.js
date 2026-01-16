import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { paymentAPI } from '../services/api';

const PaymentReturn = () => {
  const [searchParams] = useSearchParams();
  const [session, setSession] = useState(null);
  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const sessionId = searchParams.get('session_id');
    if (sessionId) {
      fetchPaymentStatus(sessionId);
    } else {
      setError('No session ID provided');
      setLoading(false);
    }
  }, [searchParams]);

  const fetchPaymentStatus = async (sessionId) => {
    try {
      const response = await paymentAPI.getPaymentStatus(sessionId);
      setSession(response.data.session);
      setPayment(response.data.payment);
    } catch (err) {
      setError('Error fetching payment status');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="loading">Loading payment status...</div>;
  }

  if (error) {
    return (
      <div className="success-container">
        <div className="error-icon">✗</div>
        <h1>Payment Status Unknown</h1>
        <p>{error}</p>
        <div className="actions">
          <Link to="/dashboard" className="btn btn-primary">Return to Dashboard</Link>
        </div>
      </div>
    );
  }

  if (session && session.status === 'completed') {
    return (
      <div className="success-container">
        <div className="success-icon">✓</div>
        <h1>Payment Successful!</h1>

        <div className="payment-summary">
          <h3>Payment Details</h3>
          <div className="detail-row">
            <span className="label">Amount:</span>
            <span className="value">{(payment?.amount || session.amount).toLocaleString()} {session.currency.toUpperCase()}</span>
          </div>
          <div className="detail-row">
            <span className="label">Session ID:</span>
            <span className="value">{session.id}</span>
          </div>
          <div className="detail-row">
            <span className="label">Status:</span>
            <span className="value status-badge status-completed">Completed</span>
          </div>
          <div className="detail-row">
            <span className="label">Date:</span>
            <span className="value">{new Date().toLocaleString()}</span>
          </div>
        </div>

        <div className="actions">
          <Link to="/dashboard" className="btn btn-primary">Return to Dashboard</Link>
          <Link to="/payment/new" className="btn btn-secondary">Create Another Payment</Link>
        </div>
      </div>
    );
  }

  if (session && session.status === 'cancelled') {
    return (
      <div className="success-container">
        <div className="warning-icon">!</div>
        <h1>Payment Cancelled</h1>
        <p>Your payment was cancelled. No charges were made.</p>

        <div className="payment-summary">
          <div className="detail-row">
            <span className="label">Session ID:</span>
            <span className="value">{session.id}</span>
          </div>
          <div className="detail-row">
            <span className="label">Status:</span>
            <span className="value status-badge status-cancelled">Cancelled</span>
          </div>
        </div>

        <div className="actions">
          <Link to="/dashboard" className="btn btn-primary">Return to Dashboard</Link>
          <Link to="/payment/new" className="btn btn-secondary">Try Again</Link>
        </div>
      </div>
    );
  }

  if (session && session.status === 'pending') {
    return (
      <div className="success-container">
        <div className="pending-icon">⏳</div>
        <h1>Payment Pending</h1>
        <p>Your payment is being processed. This may take a few moments.</p>

        <div className="payment-summary">
          <div className="detail-row">
            <span className="label">Amount:</span>
            <span className="value">{(payment?.amount || session.amount).toLocaleString()} {session.currency.toUpperCase()}</span>
          </div>
          <div className="detail-row">
            <span className="label">Session ID:</span>
            <span className="value">{session.id}</span>
          </div>
          <div className="detail-row">
            <span className="label">Status:</span>
            <span className="value status-badge status-pending">Pending</span>
          </div>
        </div>

        <div className="actions">
          <Link to="/dashboard" className="btn btn-primary">Return to Dashboard</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="success-container">
      <div className="error-icon">✗</div>
      <h1>Payment Status Unknown</h1>
      <p>We couldn't retrieve the payment status. Please check your dashboard or contact support.</p>
      <div className="actions">
        <Link to="/dashboard" className="btn btn-primary">Return to Dashboard</Link>
      </div>
    </div>
  );
};

export default PaymentReturn;
