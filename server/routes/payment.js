const express = require('express');
const router = express.Router();
const fetch = require('node-fetch');
const Payment = require('../models/Payment');
const Customer = require('../models/Customer');
const Subscription = require('../models/Subscription');

// KOMOJU API configuration
const KOMOJU_API_BASE = 'https://komoju.com/api/v1';
const KOMOJU_SECRET_KEY = process.env.KOMOJU_SECRET_KEY;

// Middleware to check API authentication
const requireApiAuth = (req, res, next) => {
  if (!req.session || !req.session.userId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  next();
};

// Helper function to make KOMOJU API calls
async function komojuRequest(endpoint, method = 'GET', body = null) {
  const options = {
    method,
    headers: {
      'Authorization': 'Basic ' + Buffer.from(KOMOJU_SECRET_KEY + ':').toString('base64'),
      'Content-Type': 'application/json'
    }
  };

  if (body) {
    options.body = JSON.stringify(body);
  }

  const response = await fetch(`${KOMOJU_API_BASE}${endpoint}`, options);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'KOMOJU API request failed');
  }

  return data;
}

// POST cancel payment
router.post("/:sessionId/cancel", requireApiAuth, async (req, res) => {
  try {
    const { sessionId } = req.params;

    // 1. Fetch payment from database and verify ownership
    const payment = await Payment.findOne({
      komojuSessionId: sessionId,
      userId: req.session.userId
    });

    if (!payment) {
      return res.status(404).json({ error: 'Payment not found' });
    }

    // 2. Validate payment status - can only cancel pending payments
    if (payment.status !== 'pending') {
      return res.status(400).json({ error: `Cannot cancel ${payment.status} payment` });
    }

    // 3. Cancel the KOMOJU session
    try {
      await komojuRequest(`/sessions/${sessionId}/cancel`, 'POST');
    } catch (komojuError) {
      // If KOMOJU session already cancelled or doesn't exist, continue
      console.warn('KOMOJU cancel warning:', komojuError.message);
    }

    // 4. Mark payment as cancelled in database
    payment.status = 'cancelled';
    await payment.save();

    res.json({
      success: true,
      message: 'Payment cancelled successfully'
    });
  } catch (error) {
    console.error('Payment cancel error:', error);
    res.status(500).json({ error: 'Error cancelling payment: ' + error.message });
  }
});

// POST refund payment
router.post("/:sessionId/refund", requireApiAuth, async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { amount } = req.body; // Optional: partial refund amount

    // 1. Fetch payment from database and verify ownership
    const payment = await Payment.findOne({
      komojuSessionId: sessionId,
      userId: req.session.userId
    });

    if (!payment) {
      return res.status(404).json({ error: 'Payment not found' });
    }

    // 2. Validate payment has a KOMOJU payment ID (payment completed)
    if (!payment.komojuPaymentId) {
      return res.status(400).json({ error: 'Payment not completed or payment ID not found' });
    }

    // 3. Validate payment status - can only refund completed payments
    if (payment.status !== 'completed') {
      return res.status(400).json({ error: `Cannot refund ${payment.status} payment. Only completed payments can be refunded.` });
    }

    // 4. Prepare refund data
    const refundData = {};
    if (amount && amount > 0) {
      // Partial refund
      if (amount > payment.amount) {
        return res.status(400).json({ error: 'Refund amount cannot exceed payment amount' });
      }
      refundData.amount = parseInt(amount);
    }
    // If no amount specified, it's a full refund (KOMOJU default)

    // 5. Call KOMOJU refund API
    const refund = await komojuRequest(
      `/payments/${payment.komojuPaymentId}/refund`,
      'POST',
      Object.keys(refundData).length > 0 ? refundData : null
    );

    // 6. Update payment status in database
    payment.status = 'refunded';
    if (!payment.komojuPaymentDetails.refunds) {
      payment.komojuPaymentDetails.refunds = [];
    }
    payment.komojuPaymentDetails.refunds.push(refund);
    payment.komojuPaymentDetails.refundedAmount = (payment.komojuPaymentDetails.refundedAmount || 0) + (refund.amount || payment.amount);
    await payment.save();

    res.json({
      success: true,
      message: 'Payment refunded successfully',
      refund
    });
  } catch (error) {
    console.error('Payment refund error:', error);
    res.status(500).json({ error: 'Error processing refund: ' + error.message });
  }
});

// POST retry payment session
router.post("/:sessionId/retry", requireApiAuth, async (req, res) => {
  try {
    const { sessionId } = req.params;

    // 1. Fetch original payment from database and verify ownership
    const originalPayment = await Payment.findOne({
      komojuSessionId: sessionId,
      userId: req.session.userId
    }).populate('customerId');

    if (!originalPayment) {
      return res.status(404).json({ error: 'Payment not found' });
    }

    // 2. Validate payment status - can only retry pending/failed
    if (originalPayment.status === 'completed') {
      return res.status(400).json({ error: 'Payment already completed' });
    }

    if (originalPayment.status === 'cancelled') {
      return res.status(400).json({ error: 'Cannot retry cancelled payment. Please create a new payment.' });
    }

    // 3. Cancel the old KOMOJU session
    try {
      await komojuRequest(`/sessions/${sessionId}/cancel`, 'POST');
    } catch (komojuError) {
      // If KOMOJU session already cancelled/expired, continue
      console.warn('KOMOJU cancel warning on retry:', komojuError.message);
    }

    // 4. Create new KOMOJU session with original details
    const newSessionData = {
      amount: originalPayment.amount,
      currency: originalPayment.currency,
      return_url: `${process.env.BASE_URL}/payment-return`,
      description: originalPayment.description
    };

    const newSession = await komojuRequest('/sessions', 'POST', newSessionData);

    // 5. Delete the old payment (cleanup)
    await Payment.findByIdAndDelete(originalPayment._id);

    // 6. Create new payment record
    const payment = new Payment({
      userId: req.session.userId,
      customerId: originalPayment.customerId,
      komojuSessionId: newSession.id,
      amount: newSession.amount,
      currency: newSession.currency,
      description: newSession.description || '',
      status: 'pending',
      komojuPaymentDetails: newSession
    });

    await payment.save();

    // 7. Return session URL for redirect
    res.json({
      success: true,
      sessionUrl: newSession.session_url,
      paymentId: payment._id
    });
  } catch (error) {
    console.error('Payment retry error:', error);
    res.status(500).json({ error: 'Error retrying payment: ' + error.message });
  }
})

// POST create payment session
router.post('/create', requireApiAuth, async (req, res) => {
  try {
    const { amount, currency, description } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ error: 'Please enter a valid amount' });
    }

    // Get customer info
    const customer = await Customer.findOne({ userId: req.session.userId });

    // Create KOMOJU session
    const sessionData = {
      amount: parseInt(amount),
      currency: currency || 'JPY',
      return_url: `${process.env.BASE_URL}/payment-return`
    };

    const session = await komojuRequest('/sessions', 'POST', sessionData);

    // Save payment to database
    const payment = new Payment({
      userId: req.session.userId,
      customerId: customer ? customer._id : null,
      komojuSessionId: session.id,
      amount: parseInt(amount),
      currency: currency || 'JPY',
      description: description || '',
      status: 'pending',
      komojuPaymentDetails: session
    });

    await payment.save();

    // Return session URL for redirect
    res.json({
      success: true,
      sessionUrl: session.session_url,
      paymentId: payment._id
    });
  } catch (error) {
    console.error('Payment creation error:', error);
    res.status(500).json({ error: 'Error creating payment session: ' + error.message });
  }
});

// GET payment status by session ID
router.get('/status/:sessionId', requireApiAuth, async (req, res) => {
  try {
    const { sessionId } = req.params;

    // Fetch session from KOMOJU
    const session = await komojuRequest(`/sessions/${sessionId}`);

    // Update payment in database
    const payment = await Payment.findOne({ komojuSessionId: sessionId });

    if (payment) {
      // Map KOMOJU status to our status
      let status = 'pending';
      if (session.status === 'completed') {
        status = 'completed';
      } else if (session.status === 'cancelled') {
        status = 'cancelled';
      } else if (session.status === 'error') {
        status = 'failed';
      }

      payment.status = status;
      payment.komojuPaymentDetails = session;

      if (session.payment && session.payment.id) {
        payment.komojuPaymentId = session.payment.id;
      }

      await payment.save();

      res.json({ success: true, session, payment });
    } else {
      res.json({ success: true, session, payment: null });
    }
  } catch (error) {
    console.error('Payment status error:', error);
    res.status(500).json({ error: 'Error fetching payment status' });
  }
});

// GET payment details
router.get('/:id', requireApiAuth, async (req, res) => {
  try {
    const payment = await Payment.findOne({
      _id: req.params.id,
      userId: req.session.userId
    }).populate('customerId');

    if (!payment) {
      return res.status(404).json({ error: 'Payment not found' });
    }

    res.json({ payment });
  } catch (error) {
    console.error('Payment detail error:', error);
    res.status(500).json({ error: 'Error loading payment details' });
  }
});

// POST webhook (for KOMOJU callbacks)
router.post('/webhook', async (req, res) => {
  try {
    const event = req.body;
    // console.log(event);

    // In production, verify webhook signature here

    // Handle payment events
    if (event.type === 'payment.captured' || event.type === 'payment.authorized') {
      const sessionId = event.data.session;

      if (sessionId) {
        const payment = await Payment.findOne({ komojuSessionId: sessionId });

        if (payment) {
          payment.status = 'completed';
          payment.komojuPaymentId = event.data.id;
          payment.komojuPaymentDetails = event.data;
          await payment.save();
        }
      }
    }

    // Handle subscription events
    if (event.type === 'subscription.created') {
      const subscriptionId = event.data.id;

      if (subscriptionId) {
        const subscription = await Subscription.findOne({ komojuSubscriptionId: subscriptionId });

        if (subscription) {
          subscription.status = 'active';
          subscription.komojuSubscriptionDetails = event.data;
          await subscription.save();
        }
      }
    }

    if (event.type === 'subscription.cancelled' || event.type === 'subscription.suspended') {
      const subscriptionId = event.data.id;

      if (subscriptionId) {
        const subscription = await Subscription.findOne({ komojuSubscriptionId: subscriptionId });

        if (subscription) {
          subscription.status = event.type === 'subscription.cancelled' ? 'cancelled' : 'suspended';
          subscription.cancelledAt = new Date();
          subscription.komojuSubscriptionDetails = event.data;
          await subscription.save();
        }
      }
    }

    if (event.type === 'subscription.payment.success') {
      const subscriptionId = event.data.subscription_id;

      if (subscriptionId) {
        const subscription = await Subscription.findOne({ komojuSubscriptionId: subscriptionId });

        if (subscription) {
          // Update next billing date based on KOMOJU's response
          if (event.data.next_capture_at) {
            subscription.nextBillingDate = new Date(event.data.next_capture_at);
          } else {
            // Calculate next billing date
            const nextBillingDate = new Date();
            if (subscription.interval === 'monthly') {
              nextBillingDate.setMonth(nextBillingDate.getMonth() + 1);
            } else {
              nextBillingDate.setFullYear(nextBillingDate.getFullYear() + 1);
            }
            subscription.nextBillingDate = nextBillingDate;
          }
          subscription.komojuSubscriptionDetails = event.data;
          await subscription.save();
        }
      }
    }

    if (event.type === 'subscription.payment.failed') {
      const subscriptionId = event.data.subscription_id;

      if (subscriptionId) {
        const subscription = await Subscription.findOne({ komojuSubscriptionId: subscriptionId });

        if (subscription) {
          subscription.status = 'suspended';
          subscription.komojuSubscriptionDetails = event.data;
          await subscription.save();
        }
      }
    }

    res.json({ received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

module.exports = router;
