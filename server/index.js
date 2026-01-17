require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const cors = require('cors');
const path = require('path');

// API routes
const apiAuthRoutes = require('./routes/auth');
const apiDashboardRoutes = require('./routes/dashboard');
const apiPaymentRoutes = require('./routes/payment');
const apiSubscriptionRoutes = require('./routes/subscription');

const app = express();

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('MongoDB connected successfully'))
  .catch(err => {
    console.error('MongoDB connection error:', err);
    process.exit(1);
  });

// CORS configuration for development
if (process.env.NODE_ENV !== 'production') {
  app.use(cors({
    origin: 'http://localhost:3000',
    credentials: true
  }));
}

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session configuration
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    mongoUrl: process.env.MONGODB_URI,
    touchAfter: 24 * 3600 // lazy session update (24 hours)
  }),
  cookie: {
    maxAge: 1000 * 60 * 60 * 24 * 7, // 1 week
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax'
  }
}));

// API Routes
app.use('/api/auth', apiAuthRoutes);
app.use('/api/dashboard', apiDashboardRoutes);
app.use('/api/payment', apiPaymentRoutes);
app.use('/api/subscription', apiSubscriptionRoutes);

// Serve React static files in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '..', 'client', 'build')));

  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'client', 'build', 'index.html'));
  });
} else {
  // In development, just serve a simple message
  app.get('/', (req, res) => {
    res.json({
      message: 'API server running',
      status: 'ok',
      endpoints: {
        auth: '/api/auth/*',
        dashboard: '/api/dashboard/*',
        payment: '/api/payment/*',
        subscription: '/api/subscription/*'
      },
      reactDevServer: 'http://localhost:3000'
    });
  });
}

// 404 handler for API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

// Start server
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`✓ API Server running on http://localhost:${PORT}`);
  if (process.env.NODE_ENV !== 'production') {
    console.log(`✓ React dev server should run on http://localhost:3000`);
    console.log(`✓ Run 'npm run dev' to start both servers`);
  }
});
