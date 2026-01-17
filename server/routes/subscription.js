const express = require('express');
const router = express.Router();
const fetch = require('node-fetch');
const Subscription = require('../models/Subscription');
const Customer = require('../models/Customer');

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
    // Better error handling - extract message from KOMOJU error response
    const errorMessage = data.error?.message || data.error || JSON.stringify(data) || 'KOMOJU API request failed';
    throw new Error(errorMessage);
  }

  return data;
}

// Apply auth middleware to all routes
router.use(requireApiAuth);

// GET /api/subscription - Get all subscriptions for the logged-in user
router.get('/', async (req, res) => {
  try {
    const subscriptions = await Subscription.find({ userId: req.session.userId })
      .populate('customerId')
      .sort({ createdAt: -1 });

    res.json({ success: true, subscriptions });
  } catch (error) {
    console.error('Error fetching subscriptions:', error);
    res.status(500).json({ error: 'Failed to fetch subscriptions' });
  }
});

// GET /api/subscription/:id - Get a specific subscription
router.get('/:id', async (req, res) => {
  try {
    const subscription = await Subscription.findOne({
      _id: req.params.id,
      userId: req.session.userId
    }).populate('customerId');

    if (!subscription) {
      return res.status(404).json({ error: 'Subscription not found' });
    }

    res.json({ success: true, subscription });
  } catch (error) {
    console.error('Error fetching subscription:', error);
    res.status(500).json({ error: 'Failed to fetch subscription' });
  }
});

// POST /api/subscription/create - Create a new subscription
router.post('/create', async (req, res) => {
  try {
    const { planName, interval, paymentToken } = req.body;

    // Validate required parameters
    if (!planName || !interval) {
      return res.status(400).json({ error: 'Plan name and interval are required' });
    }

    if (!paymentToken) {
      return res.status(400).json({ error: 'Payment token is required. Please provide payment details.' });
    }

    // Define subscription plans with pricing
    const plans = {
      'Basic': { monthly: 1000, yearly: 10000 },
      'Pro': { monthly: 3000, yearly: 30000 },
      'Enterprise': { monthly: 10000, yearly: 100000 }
    };

    if (!plans[planName]) {
      return res.status(400).json({ error: 'Invalid plan name' });
    }

    if (!['monthly', 'yearly'].includes(interval)) {
      return res.status(400).json({ error: 'Invalid interval. Must be monthly or yearly' });
    }

    const amount = plans[planName][interval];

    // Get customer info from our database
    const customer = await Customer.findOne({ userId: req.session.userId });

    if (!customer) {
      return res.status(400).json({ error: 'Customer profile required. Please complete your profile first.' });
    }

    // Check for duplicate active subscription
    const existingSubscription = await Subscription.findOne({
      userId: req.session.userId,
      status: { $in: ['active', 'pending'] }
    });

    if (existingSubscription) {
      return res.status(400).json({
        error: 'You already have an active subscription. Please cancel it before creating a new one.'
      });
    }

    // Step 1: Get or create KOMOJU customer
    let komojuCustomerId;

    if (customer.komojuCustomerId) {
      // Reuse existing KOMOJU customer - just update payment method
      try {
        const updateData = {
          payment_details: paymentToken
        };
        await komojuRequest(`/customers/${customer.komojuCustomerId}`, 'PATCH', updateData);
        komojuCustomerId = customer.komojuCustomerId;
      } catch (komojuError) {
        console.error('KOMOJU customer update failed:', komojuError);
        return res.status(500).json({
          error: 'Failed to update payment method. Please try again.',
          details: komojuError.message
        });
      }
    } else {
      // Create new KOMOJU customer
      try {
        const customerData = {
          email: customer.email,
          payment_details: paymentToken, // The token ID from Token API
          metadata: {
            user_id: req.session.userId.toString(),
            name: customer.name
          }
        };

        const komojuCustomer = await komojuRequest('/customers', 'POST', customerData);
        komojuCustomerId = komojuCustomer.id;

        // Save KOMOJU customer ID to our database for future reuse
        customer.komojuCustomerId = komojuCustomerId;
        await customer.save();
      } catch (komojuError) {
        console.error('KOMOJU customer creation failed:', komojuError);
        return res.status(500).json({
          error: 'Failed to create customer. Please check your payment details.',
          details: komojuError.message
        });
      }
    }

    // Step 2: Create KOMOJU subscription using the customer ID
    const periodMap = {
      'monthly': 'monthly',
      'yearly': 'yearly'
    };

    const subscriptionData = {
      customer: komojuCustomerId, // Use the customer ID (reused or newly created)
      amount: amount,
      currency: 'JPY',
      period: periodMap[interval],
      metadata: {
        plan_name: planName,
        user_id: req.session.userId.toString()
      }
    };

    let komojuSubscription;
    try {
      komojuSubscription = await komojuRequest('/subscriptions', 'POST', subscriptionData);
    } catch (komojuError) {
      console.error('KOMOJU subscription creation failed:', komojuError);
      return res.status(500).json({
        error: 'Failed to create subscription. Please try again.',
        details: komojuError.message
      });
    }

    // Calculate next billing date based on KOMOJU response
    let nextBillingDate = null;
    if (komojuSubscription.next_capture_at) {
      nextBillingDate = new Date(komojuSubscription.next_capture_at);
    } else {
      // Fallback calculation if KOMOJU doesn't provide it
      nextBillingDate = new Date();
      if (interval === 'monthly') {
        nextBillingDate.setMonth(nextBillingDate.getMonth() + 1);
      } else {
        nextBillingDate.setFullYear(nextBillingDate.getFullYear() + 1);
      }
    }

    // Step 4: Save subscription to our database
    const subscription = new Subscription({
      userId: req.session.userId,
      customerId: customer._id,
      planName,
      amount,
      currency: 'JPY',
      interval,
      status: komojuSubscription.status || 'pending', // Use KOMOJU's status
      komojuSubscriptionId: komojuSubscription.id,
      nextBillingDate,
      startDate: new Date(),
      komojuSubscriptionDetails: komojuSubscription
    });

    await subscription.save();

    // Step 5: Return success response
    res.json({
      success: true,
      subscription: {
        _id: subscription._id,
        planName: subscription.planName,
        amount: subscription.amount,
        interval: subscription.interval,
        status: subscription.status,
        nextBillingDate: subscription.nextBillingDate
      },
      message: 'Subscription created successfully!'
    });

  } catch (error) {
    console.error('Subscription creation error:', error);
    res.status(500).json({
      error: 'Failed to create subscription',
      details: error.message
    });
  }
});

// POST /api/subscription/:id/cancel - Cancel a subscription
router.post('/:id/cancel', async (req, res) => {
  try {
    const subscription = await Subscription.findOne({
      _id: req.params.id,
      userId: req.session.userId
    });

    if (!subscription) {
      return res.status(404).json({ error: 'Subscription not found' });
    }

    if (subscription.status === 'cancelled') {
      return res.status(400).json({ error: 'Subscription is already cancelled' });
    }

    if (!subscription.komojuSubscriptionId) {
      return res.status(400).json({ error: 'No KOMOJU subscription ID found' });
    }

    // Cancel subscription in KOMOJU
    try {
      await komojuRequest(`/subscriptions/${subscription.komojuSubscriptionId}`, 'DELETE');
    } catch (komojuError) {
      console.error('KOMOJU cancellation failed:', komojuError);
      return res.status(500).json({
        error: 'Failed to cancel subscription with payment provider',
        details: komojuError.message
      });
    }

    // Update local database
    subscription.status = 'cancelled';
    subscription.cancelledAt = new Date();
    await subscription.save();

    res.json({
      success: true,
      subscription,
      message: 'Subscription cancelled successfully'
    });
  } catch (error) {
    console.error('Error cancelling subscription:', error);
    res.status(500).json({ error: 'Failed to cancel subscription' });
  }
});

// POST /api/subscription/:id/reactivate - Reactivate a cancelled subscription
router.post('/:id/reactivate', async (req, res) => {
  try {
    const subscription = await Subscription.findOne({
      _id: req.params.id,
      userId: req.session.userId
    });

    if (!subscription) {
      return res.status(404).json({ error: 'Subscription not found' });
    }

    if (subscription.status !== 'cancelled') {
      return res.status(400).json({ error: 'Only cancelled subscriptions can be reactivated' });
    }

    // TODO: Here you would integrate with KOMOJU to reactivate the subscription
    // For now, we'll just update the status

    subscription.status = 'active';
    subscription.cancelledAt = null;

    // Reset next billing date
    const nextBillingDate = new Date();
    if (subscription.interval === 'monthly') {
      nextBillingDate.setMonth(nextBillingDate.getMonth() + 1);
    } else {
      nextBillingDate.setFullYear(nextBillingDate.getFullYear() + 1);
    }
    subscription.nextBillingDate = nextBillingDate;

    await subscription.save();

    res.json({
      success: true,
      subscription,
      message: 'Subscription reactivated successfully'
    });
  } catch (error) {
    console.error('Error reactivating subscription:', error);
    res.status(500).json({ error: 'Failed to reactivate subscription' });
  }
});

// POST /api/subscription/:id/update-plan - Update subscription plan
router.post('/:id/update-plan', async (req, res) => {
  try {
    const { planName, interval } = req.body;

    const subscription = await Subscription.findOne({
      _id: req.params.id,
      userId: req.session.userId
    });

    if (!subscription) {
      return res.status(404).json({ error: 'Subscription not found' });
    }

    if (subscription.status !== 'active') {
      return res.status(400).json({ error: 'Only active subscriptions can be updated' });
    }

    // Define subscription plans
    const plans = {
      'Basic': { monthly: 1000, yearly: 10000 },
      'Pro': { monthly: 3000, yearly: 30000 },
      'Enterprise': { monthly: 10000, yearly: 100000 }
    };

    if (!plans[planName]) {
      return res.status(400).json({ error: 'Invalid plan name' });
    }

    const amount = plans[planName][interval];

    // TODO: Here you would integrate with KOMOJU to update the subscription
    // For now, we'll just update the record

    subscription.planName = planName;
    subscription.interval = interval;
    subscription.amount = amount;

    await subscription.save();

    res.json({
      success: true,
      subscription,
      message: 'Subscription plan updated successfully'
    });
  } catch (error) {
    console.error('Error updating subscription:', error);
    res.status(500).json({ error: 'Failed to update subscription' });
  }
});

// GET /api/subscription/plans - Get available subscription plans
router.get('/plans/list', async (req, res) => {
  try {
    const plans = [
      {
        name: 'Basic',
        features: ['Feature 1', 'Feature 2', 'Feature 3'],
        prices: {
          monthly: 1000,
          yearly: 10000
        }
      },
      {
        name: 'Pro',
        features: ['All Basic features', 'Feature 4', 'Feature 5', 'Priority Support'],
        prices: {
          monthly: 3000,
          yearly: 30000
        }
      },
      {
        name: 'Enterprise',
        features: ['All Pro features', 'Feature 6', 'Feature 7', 'Dedicated Support', 'Custom Integration'],
        prices: {
          monthly: 10000,
          yearly: 100000
        }
      }
    ];

    res.json({ success: true, plans });
  } catch (error) {
    console.error('Error fetching plans:', error);
    res.status(500).json({ error: 'Failed to fetch plans' });
  }
});

module.exports = router;
