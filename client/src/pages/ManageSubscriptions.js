import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { subscriptionAPI } from '../services/api';
import './ManageSubscriptions.css';

function ManageSubscriptions() {
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  const fetchSubscriptions = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await subscriptionAPI.getAll();
      setSubscriptions(response.data.subscriptions);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load subscriptions');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async (subscriptionId) => {
    const confirmed = window.confirm(
      'Are you sure you want to cancel this subscription?\n\nYou will continue to have access until the end of the current billing period.'
    );

    if (!confirmed) return;

    try {
      setActionLoading(true);
      setError('');

      await subscriptionAPI.cancel(subscriptionId);
      alert('Subscription cancelled successfully');
      await fetchSubscriptions();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to cancel subscription');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReactivate = async (subscriptionId) => {
    const confirmed = window.confirm(
      'Reactivate this subscription?\n\nBilling will resume immediately.'
    );

    if (!confirmed) return;

    try {
      setActionLoading(true);
      setError('');

      await subscriptionAPI.reactivate(subscriptionId);
      alert('Subscription reactivated successfully');
      await fetchSubscriptions();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to reactivate subscription');
    } finally {
      setActionLoading(false);
    }
  };

  const handleUpdatePlan = async (subscription) => {
    navigate(`/subscriptions/${subscription._id}/update`);
  };

  const getStatusBadge = (status) => {
    const statusClasses = {
      active: 'status-active',
      cancelled: 'status-cancelled',
      suspended: 'status-suspended',
      pending: 'status-pending'
    };

    return (
      <span className={`status-badge ${statusClasses[status]}`}>
        {status.toUpperCase()}
      </span>
    );
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  if (loading) {
    return (
      <div className="manage-subscriptions-container">
        <div className="loading">Loading subscriptions...</div>
      </div>
    );
  }

  return (
    <div className="manage-subscriptions-container">
      <div className="manage-header">
        <h1>My Subscriptions</h1>
        <button
          className="new-subscription-button"
          onClick={() => navigate('/subscriptions/plans')}
        >
          + Subscribe to New Plan
        </button>
      </div>

      {error && <div className="error-message">{error}</div>}

      {subscriptions.length === 0 ? (
        <div className="no-subscriptions">
          <h2>No Active Subscriptions</h2>
          <p>You don't have any subscriptions yet. Browse our plans to get started!</p>
          <button
            className="browse-plans-button"
            onClick={() => navigate('/subscriptions/plans')}
          >
            Browse Plans
          </button>
        </div>
      ) : (
        <div className="subscriptions-list">
          {subscriptions.map((subscription) => (
            <div key={subscription._id} className="subscription-card">
              <div className="subscription-header">
                <div className="subscription-info">
                  <h2>{subscription.planName} Plan</h2>
                  {getStatusBadge(subscription.status)}
                </div>
                <div className="subscription-price">
                  <span className="amount">
                    ¥{subscription.amount.toLocaleString()}
                  </span>
                  <span className="interval">
                    /{subscription.interval === 'monthly' ? 'month' : 'year'}
                  </span>
                </div>
              </div>

              <div className="subscription-details">
                <div className="detail-row">
                  <span className="detail-label">Started:</span>
                  <span className="detail-value">{formatDate(subscription.startDate)}</span>
                </div>

                {subscription.status === 'active' && (
                  <div className="detail-row">
                    <span className="detail-label">Next Billing:</span>
                    <span className="detail-value">{formatDate(subscription.nextBillingDate)}</span>
                  </div>
                )}

                {subscription.status === 'cancelled' && subscription.cancelledAt && (
                  <div className="detail-row">
                    <span className="detail-label">Cancelled On:</span>
                    <span className="detail-value">{formatDate(subscription.cancelledAt)}</span>
                  </div>
                )}

                {subscription.customerId && (
                  <div className="detail-row">
                    <span className="detail-label">Customer:</span>
                    <span className="detail-value">
                      {subscription.customerId.name} ({subscription.customerId.email})
                    </span>
                  </div>
                )}

                {subscription.komojuSubscriptionId && (
                  <div className="detail-row">
                    <span className="detail-label">Subscription ID:</span>
                    <span className="detail-value subscription-id">
                      {subscription.komojuSubscriptionId}
                    </span>
                  </div>
                )}
              </div>

              <div className="subscription-actions">
                {subscription.status === 'active' && (
                  <>
                    <button
                      className="action-button update-button"
                      onClick={() => handleUpdatePlan(subscription)}
                      disabled={actionLoading}
                    >
                      Update Plan
                    </button>
                    <button
                      className="action-button cancel-button"
                      onClick={() => handleCancel(subscription._id)}
                      disabled={actionLoading}
                    >
                      Cancel Subscription
                    </button>
                  </>
                )}

                {subscription.status === 'cancelled' && (
                  <button
                    className="action-button reactivate-button"
                    onClick={() => handleReactivate(subscription._id)}
                    disabled={actionLoading}
                  >
                    Reactivate
                  </button>
                )}

                {subscription.status === 'pending' && (
                  <button
                    className="action-button complete-button"
                    disabled
                  >
                    Payment Setup Required
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="manage-footer">
        <button
          className="back-button"
          onClick={() => navigate('/dashboard')}
        >
          Back to Dashboard
        </button>
      </div>
    </div>
  );
}

export default ManageSubscriptions;
