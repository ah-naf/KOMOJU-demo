import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { subscriptionAPI, dashboardAPI } from '../services/api';
import PaymentForm from '../components/PaymentForm';
import './SubscriptionPlans.css';

function SubscriptionPlans() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedInterval, setSelectedInterval] = useState('monthly');
  const [subscribing, setSubscribing] = useState(false);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [customer, setCustomer] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    checkExistingSubscription();
    fetchPlans();
    checkCustomerProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchPlans = async () => {
    try {
      setLoading(true);
      const response = await subscriptionAPI.getPlans();
      setPlans(response.data.plans);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load plans');
    } finally {
      setLoading(false);
    }
  };

  const checkExistingSubscription = async () => {
    try {
      const response = await subscriptionAPI.getAll();
      const activeSubscription = response.data.subscriptions?.find(
        sub => sub.status === 'active' || sub.status === 'pending'
      );

      if (activeSubscription) {
        // Redirect to manage subscriptions if user already has an active subscription
        navigate('/subscriptions/manage');
      }
    } catch (err) {
      console.log('Error checking subscriptions:', err);
    }
  };

  const checkCustomerProfile = async () => {
    try {
      const response = await dashboardAPI.getCustomer();
      if (response.data.customer) {
        setCustomer(response.data.customer);
      }
    } catch (err) {
      console.log('No customer profile found');
    }
  };

  const handleSubscribe = (planName) => {
    if (subscribing) return;

    // Check if customer profile exists
    if (!customer) {
      const confirmed = window.confirm(
        'You need to complete your customer profile before subscribing.\n\nWould you like to create your profile now?'
      );
      if (confirmed) {
        navigate('/customer');
      }
      return;
    }

    // Show payment form
    setSelectedPlan(planName);
    setShowPaymentForm(true);
  };

  const handlePaymentSuccess = async (paymentToken) => {
    try {
      setSubscribing(true);
      setError('');

      const response = await subscriptionAPI.create({
        planName: selectedPlan,
        interval: selectedInterval,
        paymentToken: paymentToken
      });

      if (response.data.success) {
        setShowPaymentForm(false);
        alert('Subscription created successfully!');
        navigate('/subscriptions/manage');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create subscription');
      setShowPaymentForm(false);
    } finally {
      setSubscribing(false);
    }
  };

  const handlePaymentCancel = () => {
    setShowPaymentForm(false);
    setSelectedPlan(null);
  };

  if (loading) {
    return (
      <div className="subscription-plans-container">
        <div className="loading">Loading plans...</div>
      </div>
    );
  }

  return (
    <div className="subscription-plans-container">
      <div className="plans-header">
        <h1>Choose Your Subscription Plan</h1>
        <p>Select the plan that best fits your needs</p>

        {!customer && (
          <div className="profile-warning">
            <strong>Note:</strong> You need to complete your customer profile before subscribing.
          </div>
        )}

        <div className="interval-toggle">
          <button
            className={selectedInterval === 'monthly' ? 'active' : ''}
            onClick={() => setSelectedInterval('monthly')}
          >
            Monthly
          </button>
          <button
            className={selectedInterval === 'yearly' ? 'active' : ''}
            onClick={() => setSelectedInterval('yearly')}
          >
            Yearly (Save 17%)
          </button>
        </div>
      </div>

      {error && <div className="error-message">{error}</div>}

      <div className="plans-grid">
        {plans.map((plan, index) => (
          <div
            key={plan.name}
            className={`plan-card ${index === 1 ? 'featured' : ''}`}
          >
            {index === 1 && <div className="popular-badge">Most Popular</div>}

            <div className="plan-header">
              <h2>{plan.name}</h2>
              <div className="plan-price">
                <span className="currency">¥</span>
                <span className="amount">
                  {plan.prices[selectedInterval].toLocaleString()}
                </span>
                <span className="interval">/{selectedInterval === 'monthly' ? 'mo' : 'yr'}</span>
              </div>
            </div>

            <ul className="plan-features">
              {plan.features.map((feature, idx) => (
                <li key={idx}>
                  <span className="checkmark">✓</span>
                  {feature}
                </li>
              ))}
            </ul>

            <button
              className="subscribe-button"
              onClick={() => handleSubscribe(plan.name)}
              disabled={subscribing}
            >
              {subscribing ? 'Processing...' : 'Subscribe Now'}
            </button>
          </div>
        ))}
      </div>

      <div className="plans-footer">
        <button
          className="back-button"
          onClick={() => navigate('/dashboard')}
        >
          Back to Dashboard
        </button>
      </div>

      {showPaymentForm && (
        <PaymentForm
          onSuccess={handlePaymentSuccess}
          onCancel={handlePaymentCancel}
          isLoading={subscribing}
        />
      )}
    </div>
  );
}

export default SubscriptionPlans;
