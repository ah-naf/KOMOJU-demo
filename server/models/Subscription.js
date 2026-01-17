const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  customerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer',
    required: false
  },
  planName: {
    type: String,
    required: true,
    enum: ['Basic', 'Pro', 'Enterprise']
  },
  amount: {
    type: Number,
    required: true
  },
  currency: {
    type: String,
    default: 'JPY',
    required: true
  },
  interval: {
    type: String,
    required: true,
    enum: ['monthly', 'yearly']
  },
  status: {
    type: String,
    enum: ['active', 'cancelled', 'suspended', 'pending'],
    default: 'pending'
  },
  komojuSubscriptionId: {
    type: String,
    unique: true,
    sparse: true
  },
  startDate: {
    type: Date,
    default: Date.now
  },
  nextBillingDate: {
    type: Date,
    required: false
  },
  cancelledAt: {
    type: Date,
    required: false
  },
  komojuSubscriptionDetails: {
    type: mongoose.Schema.Types.Mixed,
    required: false
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

subscriptionSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Subscription', subscriptionSchema);
