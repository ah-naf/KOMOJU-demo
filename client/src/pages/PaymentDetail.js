import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { paymentAPI } from '../services/api';

const PaymentDetail = () => {
  const { id } = useParams();
  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retrying, setRetrying] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [refunding, setRefunding] = useState(false);

  useEffect(() => {
    fetchPayment();
  }, [id]);

  const fetchPayment = async () => {
    try {
      const response = await paymentAPI.getPaymentDetail(id);
      setPayment(response.data.payment);
    } catch (err) {
      setError('Error loading payment details');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!window.confirm('Are you sure you want to cancel this payment?')) {
      return;
    }

    setCancelling(true);
    setError('');

    try {
      await paymentAPI.cancelPayment(payment.komojuSessionId);
      // Refresh payment details
      fetchPayment();
    } catch (err) {
      setError(err.response?.data?.error || 'Error cancelling payment');
    } finally {
      setCancelling(false);
    }
  };

  const handleRetry = async () => {
    if (!window.confirm('This will create a new payment session and remove the current one. Continue?')) {
      return;
    }

    setRetrying(true);
    setError('');

    try {
      const response = await paymentAPI.retryPayment(payment.komojuSessionId);

      if (response.data.sessionUrl) {
        // Redirect to KOMOJU payment page
        window.location.href = response.data.sessionUrl;
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Error retrying payment');
      setRetrying(false);
    }
  };

  const handleRefund = async () => {
    if (!window.confirm('Are you sure you want to refund this payment? This action cannot be undone.')) {
      return;
    }

    setRefunding(true);
    setError('');

    try {
      await paymentAPI.refundPayment(payment.komojuSessionId);
      // Refresh payment details
      fetchPayment();
    } catch (err) {
      setError(err.response?.data?.error || 'Error refunding payment');
    } finally {
      setRefunding(false);
    }
  };

  if (loading) {
    return <div className="loading">Loading payment details...</div>;
  }

  if (error || !payment) {
    return (
      <div className="error-message">
        {error || 'Payment not found'}
        <br />
        <Link to="/dashboard" className="btn btn-primary">Back to Dashboard</Link>
      </div>
    );
  }

  return (
    <div className="detail-container">
      <h1>Payment Details</h1>

      <div className="payment-detail-card">
        <div className="detail-section">
          <h3>Transaction Information</h3>
          <div className="detail-row">
            <span className="label">Amount:</span>
            <span className="value">{payment.amount.toLocaleString()} {payment.currency}</span>
          </div>
          <div className="detail-row">
            <span className="label">Status:</span>
            <span className="value">
              <span className={`status-badge status-${payment.status}`}>
                {payment.status}
              </span>
            </span>
          </div>
          <div className="detail-row">
            <span className="label">Created:</span>
            <span className="value">{new Date(payment.createdAt).toLocaleString()}</span>
          </div>
          <div className="detail-row">
            <span className="label">Last Updated:</span>
            <span className="value">{new Date(payment.updatedAt).toLocaleString()}</span>
          </div>
          {payment.description && (
            <div className="detail-row">
              <span className="label">Description:</span>
              <span className="value">{payment.description}</span>
            </div>
          )}
        </div>

        <div className="detail-section">
          <h3>KOMOJU Information</h3>
          <div className="detail-row">
            <span className="label">Session ID:</span>
            <span className="value code">{payment.komojuSessionId}</span>
          </div>
          {payment.komojuPaymentId && (
            <div className="detail-row">
              <span className="label">Payment ID:</span>
              <span className="value code">{payment.komojuPaymentId}</span>
            </div>
          )}
        </div>

        {payment.customerId && (
          <div className="detail-section">
            <h3>Customer Information</h3>
            <div className="detail-row">
              <span className="label">Name:</span>
              <span className="value">{payment.customerId.name}</span>
            </div>
            <div className="detail-row">
              <span className="label">Email:</span>
              <span className="value">{payment.customerId.email}</span>
            </div>
            {payment.customerId.phone && (
              <div className="detail-row">
                <span className="label">Phone:</span>
                <span className="value">{payment.customerId.phone}</span>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="actions">
        <Link to="/dashboard" className="btn btn-primary">Back to Dashboard</Link>
        {payment.status === 'pending' && (
          <>
            <button
              onClick={handleCancel}
              className="btn btn-secondary"
              disabled={cancelling || retrying || refunding}
            >
              {cancelling ? 'Cancelling...' : 'Cancel Payment'}
            </button>
            <button
              onClick={handleRetry}
              className="btn btn-secondary"
              disabled={cancelling || retrying || refunding}
            >
              {retrying ? 'Processing...' : 'Retry Payment'}
            </button>
          </>
        )}
        {payment.status === 'failed' && (
          <button
            onClick={handleRetry}
            className="btn btn-secondary"
            disabled={retrying || refunding}
          >
            {retrying ? 'Processing...' : 'Retry Payment'}
          </button>
        )}
        {payment.status === 'completed' && (
          <button
            onClick={handleRefund}
            className="btn btn-secondary"
            disabled={refunding}
          >
            {refunding ? 'Refunding...' : 'Refund Payment'}
          </button>
        )}
      </div>
    </div>
  );
};

export default PaymentDetail;
