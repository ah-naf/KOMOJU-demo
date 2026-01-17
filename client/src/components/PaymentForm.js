import React, { useState } from 'react';
import './PaymentForm.css';

// KOMOJU Token API base URL
const KOMOJU_TOKEN_API = 'https://komoju.com/api/v1/tokens';

function PaymentForm({ onSuccess, onCancel, isLoading }) {
  const [cardDetails, setCardDetails] = useState({
    number: '',
    name: '',
    expMonth: '',
    expYear: '',
    cvc: ''
  });
  const [errors, setErrors] = useState({});
  const [processing, setProcessing] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setCardDetails(prev => ({
      ...prev,
      [name]: value
    }));

    // Clear error for this field when user types
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    // Card number validation (basic)
    if (!cardDetails.number || cardDetails.number.replace(/\s/g, '').length < 13) {
      newErrors.number = 'Please enter a valid card number';
    }

    // Cardholder name validation
    if (!cardDetails.name || cardDetails.name.trim().length < 2) {
      newErrors.name = 'Please enter cardholder name';
    }

    // Expiry month validation
    const month = parseInt(cardDetails.expMonth);
    if (!cardDetails.expMonth || month < 1 || month > 12) {
      newErrors.expMonth = 'Invalid month (1-12)';
    }

    // Expiry year validation
    const currentYear = new Date().getFullYear();
    const year = parseInt(cardDetails.expYear);
    if (!cardDetails.expYear || year < currentYear || year > currentYear + 20) {
      newErrors.expYear = 'Invalid year';
    }

    // CVC validation
    if (!cardDetails.cvc || cardDetails.cvc.length < 3 || cardDetails.cvc.length > 4) {
      newErrors.cvc = 'Invalid CVC (3-4 digits)';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const formatCardNumber = (value) => {
    const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
    const matches = v.match(/\d{4,16}/g);
    const match = (matches && matches[0]) || '';
    const parts = [];

    for (let i = 0, len = match.length; i < len; i += 4) {
      parts.push(match.substring(i, i + 4));
    }

    if (parts.length) {
      return parts.join(' ');
    } else {
      return value;
    }
  };

  const handleCardNumberChange = (e) => {
    const formatted = formatCardNumber(e.target.value);
    setCardDetails(prev => ({
      ...prev,
      number: formatted
    }));

    if (errors.number) {
      setErrors(prev => ({ ...prev, number: '' }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setProcessing(true);
    setErrors({});

    try {
      // Create token using KOMOJU Token API
      // Card data goes directly from browser to KOMOJU - never touches your server
      const tokenData = {
        type: 'credit_card',
        number: cardDetails.number.replace(/\s/g, ''),
        month: parseInt(cardDetails.expMonth),
        year: parseInt(cardDetails.expYear),
        verification_value: cardDetails.cvc,
        given_name: cardDetails.name.split(' ')[0] || cardDetails.name,
        family_name: cardDetails.name.split(' ').slice(1).join(' ') || cardDetails.name
      };

      const response = await fetch(KOMOJU_TOKEN_API, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Basic ' + btoa(process.env.REACT_APP_KOMOJU_PUBLISHABLE_KEY + ':')
        },
        body: JSON.stringify({payment_details: tokenData})
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error?.message || errorData.error || 'Failed to create payment token');
      }

      const tokenResult = await response.json();

      if (!tokenResult.id) {
        throw new Error('Invalid token response from KOMOJU');
      }

      // Call parent callback with token ID
      onSuccess(tokenResult.id);

    } catch (error) {
      console.error('Payment token error:', error);
      setErrors({
        form: error.message || 'Failed to process payment details. Please try again.'
      });
      setProcessing(false);
    }
  };

  return (
    <div className="payment-form-overlay">
      <div className="payment-form-modal">
        <div className="payment-form-header">
          <h2>Payment Details</h2>
          <p>Enter your card information to set up subscription</p>
        </div>

        <form onSubmit={handleSubmit} className="payment-form">
          {errors.form && (
            <div className="form-error-message">
              {errors.form}
            </div>
          )}

          <div className="form-group">
            <label htmlFor="number">Card Number</label>
            <input
              type="text"
              id="number"
              name="number"
              value={cardDetails.number}
              onChange={handleCardNumberChange}
              placeholder="1234 5678 9012 3456"
              maxLength="19"
              disabled={processing || isLoading}
              className={errors.number ? 'error' : ''}
            />
            {errors.number && <span className="field-error">{errors.number}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="name">Cardholder Name</label>
            <input
              type="text"
              id="name"
              name="name"
              value={cardDetails.name}
              onChange={handleChange}
              placeholder="JOHN DOE"
              disabled={processing || isLoading}
              className={errors.name ? 'error' : ''}
            />
            {errors.name && <span className="field-error">{errors.name}</span>}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="expMonth">Exp. Month</label>
              <input
                type="number"
                id="expMonth"
                name="expMonth"
                value={cardDetails.expMonth}
                onChange={handleChange}
                placeholder="MM"
                min="1"
                max="12"
                disabled={processing || isLoading}
                className={errors.expMonth ? 'error' : ''}
              />
              {errors.expMonth && <span className="field-error">{errors.expMonth}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="expYear">Exp. Year</label>
              <input
                type="number"
                id="expYear"
                name="expYear"
                value={cardDetails.expYear}
                onChange={handleChange}
                placeholder="YYYY"
                min={new Date().getFullYear()}
                disabled={processing || isLoading}
                className={errors.expYear ? 'error' : ''}
              />
              {errors.expYear && <span className="field-error">{errors.expYear}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="cvc">CVC</label>
              <input
                type="text"
                id="cvc"
                name="cvc"
                value={cardDetails.cvc}
                onChange={handleChange}
                placeholder="123"
                maxLength="4"
                disabled={processing || isLoading}
                className={errors.cvc ? 'error' : ''}
              />
              {errors.cvc && <span className="field-error">{errors.cvc}</span>}
            </div>
          </div>

          <div className="test-card-notice">
            <strong>Test Cards:</strong> Use 4111 1111 1111 1111 for testing
          </div>

          <div className="security-info">
            <span className="lock-icon">🔒</span>
            <span>Card details are sent directly to KOMOJU and never touch our servers</span>
          </div>

          <div className="payment-form-actions">
            <button
              type="button"
              onClick={onCancel}
              className="btn-cancel"
              disabled={processing || isLoading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-submit"
              disabled={processing || isLoading}
            >
              {processing || isLoading ? 'Processing...' : 'Continue to Subscribe'}
            </button>
          </div>
        </form>

        <div className="security-notice">
          <span className="lock-icon">🔒</span>
          <span>Secured by KOMOJU - PCI-DSS compliant payment processing</span>
        </div>
      </div>
    </div>
  );
}

export default PaymentForm;
