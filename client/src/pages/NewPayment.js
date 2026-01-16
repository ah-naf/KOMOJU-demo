import React, { useState, useEffect } from 'react';
import { dashboardAPI, paymentAPI } from '../services/api';

const NewPayment = () => {
  const [formData, setFormData] = useState({
    amount: '',
    currency: 'JPY',
    description: ''
  });
  const [customer, setCustomer] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchCustomer();
  }, []);

  const fetchCustomer = async () => {
    try {
      const response = await dashboardAPI.getCustomer();
      setCustomer(response.data.customer);
    } catch (err) {
      console.error('Error fetching customer:', err);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await paymentAPI.createPayment(formData);

      // Redirect to KOMOJU payment page
      if (response.data.sessionUrl) {
        window.location.href = response.data.sessionUrl;
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Error creating payment session');
      setLoading(false);
    }
  };

  return (
    <div className="form-container">
      <h1>Create New Payment</h1>

      {error && <div className="error-message">{error}</div>}

      {!customer && (
        <div className="info-message">
          <strong>Note:</strong> You haven't set up customer information yet.
          <a href="/customer"> Add customer info</a> for better payment tracking.
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="amount">Amount *</label>
          <input
            type="number"
            id="amount"
            name="amount"
            min="1"
            step="1"
            value={formData.amount}
            onChange={handleChange}
            required
            autoFocus
          />
          <small>Enter the amount in the smallest currency unit (e.g., yen for JPY, cents for USD)</small>
        </div>

        <div className="form-group">
          <label htmlFor="currency">Currency *</label>
          <select
            id="currency"
            name="currency"
            value={formData.currency}
            onChange={handleChange}
            required
          >
            <option value="JPY">JPY - Japanese Yen</option>
            <option value="USD">USD - US Dollar</option>
            <option value="EUR">EUR - Euro</option>
            <option value="GBP">GBP - British Pound</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="description">Description (Optional)</label>
          <textarea
            id="description"
            name="description"
            rows="3"
            placeholder="What is this payment for?"
            value={formData.description}
            onChange={handleChange}
          />
        </div>

        {customer && (
          <div className="customer-preview">
            <h3>Customer Information</h3>
            <p><strong>Name:</strong> {customer.name}</p>
            <p><strong>Email:</strong> {customer.email}</p>
          </div>
        )}

        <div className="form-actions">
          <button type="submit" className="btn btn-primary btn-large" disabled={loading}>
            {loading ? 'Processing...' : 'Proceed to Payment'}
          </button>
          <a href="/dashboard" className="btn btn-secondary">Cancel</a>
        </div>
      </form>

      <div className="payment-info">
        <h3>About KOMOJU Payments</h3>
        <p>You will be redirected to KOMOJU's secure payment page to complete your transaction. KOMOJU supports multiple payment methods including credit cards, convenience store payments, and more.</p>
      </div>
    </div>
  );
};

export default NewPayment;
