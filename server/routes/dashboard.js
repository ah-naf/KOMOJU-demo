const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const User = require('../models/User');
const Customer = require('../models/Customer');
const Payment = require('../models/Payment');

// Middleware to check API authentication
const requireApiAuth = (req, res, next) => {
  if (!req.session || !req.session.userId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  next();
};

// GET dashboard data
router.get('/', requireApiAuth, async (req, res) => {
  try {
    const user = await User.findById(req.session.userId).select('-password');
    const customer = await Customer.findOne({ userId: req.session.userId });

    // Get all payments including cancelled
    const payments = await Payment.find({ userId: req.session.userId })
      .sort({ createdAt: -1 })
      .limit(20);

    res.json({
      user,
      customer,
      payments
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ error: 'Error loading dashboard' });
  }
});

// GET customer
router.get('/customer', requireApiAuth, async (req, res) => {
  try {
    const customer = await Customer.findOne({ userId: req.session.userId });
    res.json({ customer });
  } catch (error) {
    console.error('Customer fetch error:', error);
    res.status(500).json({ error: 'Error loading customer' });
  }
});

// POST/PUT customer
router.post('/customer', requireApiAuth, async (req, res) => {
  try {
    const { name, email, phone, address } = req.body;

    if (!name || !email) {
      return res.status(400).json({ error: 'Name and email are required' });
    }

    // Update or create customer
    const customer = await Customer.findOneAndUpdate(
      { userId: req.session.userId },
      { name, email, phone, address },
      { new: true, upsert: true }
    );

    res.json({ success: true, customer });
  } catch (error) {
    console.error('Customer save error:', error);
    res.status(500).json({ error: 'Error saving customer information' });
  }
});

module.exports = router;
