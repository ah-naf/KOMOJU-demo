import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { dashboardAPI, paymentAPI } from '../services/api';

const Dashboard = () => {
  const [data, setData] = useState({ user: null, customer: null, payments: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryingPaymentId, setRetryingPaymentId] = useState(null);

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    try {
      const response = await dashboardAPI.getDashboard();
      setData(response.data);
    } catch (err) {
      setError('Error loading dashboard');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async (payment) => {
    if (!window.confirm('Are you sure you want to cancel this payment?')) {
      return;
    }

    setRetryingPaymentId(payment._id);
    setError('');

    try {
      await paymentAPI.cancelPayment(payment.komojuSessionId);
      // Refresh dashboard
      fetchDashboard();
    } catch (err) {
      setError(err.response?.data?.error || 'Error cancelling payment');
    } finally {
      setRetryingPaymentId(null);
    }
  };

  const handleRetry = async (payment) => {
    if (!window.confirm('This will create a new payment session and remove the current one. Continue?')) {
      return;
    }

    setRetryingPaymentId(payment._id);
    setError('');

    try {
      const response = await paymentAPI.retryPayment(payment.komojuSessionId);

      if (response.data.sessionUrl) {
        // Redirect to KOMOJU payment page
        window.location.href = response.data.sessionUrl;
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Error retrying payment');
      setRetryingPaymentId(null);
    }
  };

  const handleRefund = async (payment) => {
    if (!window.confirm('Are you sure you want to refund this payment? This action cannot be undone.')) {
      return;
    }

    setRetryingPaymentId(payment._id);
    setError('');

    try {
      await paymentAPI.refundPayment(payment.komojuSessionId);
      // Refresh dashboard
      fetchDashboard();
    } catch (err) {
      setError(err.response?.data?.error || 'Error refunding payment');
    } finally {
      setRetryingPaymentId(null);
    }
  };

  if (loading) {
    return <div className="loading">Loading dashboard...</div>;
  }

  if (error) {
    return <div className="error-message">{error}</div>;
  }

  return (
    <div className="dashboard">
      <h1>Dashboard</h1>

      <div className="welcome-section">
        <h2>Welcome, {data.user?.username}!</h2>
        <p>Email: {data.user?.email}</p>
      </div>

      <div className="customer-section">
        <h3>Customer Information</h3>
        {data.customer ? (
          <div className="customer-info">
            <p><strong>Name:</strong> {data.customer.name}</p>
            <p><strong>Email:</strong> {data.customer.email}</p>
            {data.customer.phone && <p><strong>Phone:</strong> {data.customer.phone}</p>}
            {data.customer.address && <p><strong>Address:</strong> {data.customer.address}</p>}
            <Link to="/customer" className="btn btn-secondary">Edit Customer Info</Link>
          </div>
        ) : (
          <>
            <p>No customer information on file.</p>
            <Link to="/customer" className="btn btn-primary">Add Customer Info</Link>
          </>
        )}
      </div>

      <div className="payment-section">
        <div className="section-header">
          <h3>Payment History</h3>
          <Link to="/payment/new" className="btn btn-primary">Create New Payment</Link>
        </div>

        {data.payments && data.payments.length > 0 ? (
          <table className="payment-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Amount</th>
                <th>Currency</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.payments.map(payment => (
                <tr key={payment._id}>
                  <td>{new Date(payment.createdAt).toLocaleDateString()}</td>
                  <td>{payment.amount.toLocaleString()}</td>
                  <td>{payment.currency}</td>
                  <td>
                    <span className={`status-badge status-${payment.status}`}>
                      {payment.status}
                    </span>
                  </td>
                  <td>
                    <Link to={`/payment/${payment._id}`} className="btn btn-small">View</Link>
                    {payment.status === 'pending' && (
                      <>
                        <button
                          onClick={() => handleCancel(payment)}
                          className="btn btn-small btn-secondary"
                          disabled={retryingPaymentId === payment._id}
                          style={{ marginLeft: '8px' }}
                        >
                          {retryingPaymentId === payment._id ? 'Cancelling...' : 'Cancel'}
                        </button>
                        <button
                          onClick={() => handleRetry(payment)}
                          className="btn btn-small btn-secondary"
                          disabled={retryingPaymentId === payment._id}
                          style={{ marginLeft: '8px' }}
                        >
                          {retryingPaymentId === payment._id ? 'Retrying...' : 'Retry'}
                        </button>
                      </>
                    )}
                    {payment.status === 'failed' && (
                      <button
                        onClick={() => handleRetry(payment)}
                        className="btn btn-small btn-secondary"
                        disabled={retryingPaymentId === payment._id}
                        style={{ marginLeft: '8px' }}
                      >
                        {retryingPaymentId === payment._id ? 'Retrying...' : 'Retry'}
                      </button>
                    )}
                    {payment.status === 'completed' && (
                      <button
                        onClick={() => handleRefund(payment)}
                        className="btn btn-small btn-secondary"
                        disabled={retryingPaymentId === payment._id}
                        style={{ marginLeft: '8px' }}
                      >
                        {retryingPaymentId === payment._id ? 'Refunding...' : 'Refund'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="no-data">No payment history yet. Create your first payment to get started!</p>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
