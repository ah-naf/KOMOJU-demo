# KOMOJU Payment Integration

Full-stack payment application with **React frontend** and **Express REST API backend**, featuring KOMOJU payment gateway integration and MongoDB persistence.

## 🎯 Features

- **React Frontend** with React Router
- **Express REST API Backend**
- User authentication (register, login, logout)
- Session-based authentication with MongoDB
- Customer profile management
- KOMOJU payment gateway integration
- Payment history tracking
- Webhook support for status updates
- Responsive modern UI

## 📁 Project Structure

```
komujo-demo/
├── client/                      # React Frontend
│   ├── src/
│   │   ├── components/          # Navbar, PrivateRoute
│   │   ├── pages/               # Login, Dashboard, Payments
│   │   ├── context/             # Auth context
│   │   ├── services/            # API service (Axios)
│   │   ├── App.js               # Main app with routing
│   │   └── index.js             # Entry point
│   └── package.json
├── server/                      # Express Backend
│   ├── routes/                  # API routes
│   │   ├── auth.js              # Auth endpoints
│   │   ├── dashboard.js         # Dashboard endpoints
│   │   └── payment.js           # Payment endpoints
│   ├── models/                  # MongoDB models
│   │   ├── User.js
│   │   ├── Customer.js
│   │   └── Payment.js
│   ├── middleware/              # Auth middleware
│   │   └── auth.js
│   └── index.js                 # Express server
├── .env                         # Environment config
└── package.json                 # Root package.json
```

## 🚀 Quick Start

### Prerequisites

- Node.js (v14+)
- MongoDB
- KOMOJU account ([Sign up](https://en.komoju.com/))

### Installation

1. **Install dependencies**:
```bash
npm install
cd client && npm install && cd ..
```

2. **Configure environment** (`.env`):
```env
# MongoDB
MONGODB_URI=your_mongodb_connection_string

# KOMOJU API Keys (from https://en.komoju.com/)
KOMOJU_SECRET_KEY=sk_test_your_secret_key
KOMOJU_PUBLISHABLE_KEY=pk_test_your_publishable_key

# Session
SESSION_SECRET=your_random_secret

# Server
PORT=4000
BASE_URL=http://localhost:3000
```

3. **Run the application**:
```bash
npm run dev
```

This starts:
- ✅ Backend API: http://localhost:4000
- ✅ React App: http://localhost:3000

Open http://localhost:3000 in your browser.

## 📝 Usage

1. **Register** a new account
2. **Login** with your credentials
3. **Add customer info** (optional)
4. **Create payment** - enter amount and currency
5. **Complete on KOMOJU** - redirects to secure payment page
6. **View history** - check payment status in dashboard

## 🧪 Testing with KOMOJU

Use test API keys and test card:

**Test Card**:
- Card: `4100 0000 0000 0000`
- Expiry: Any future date (e.g., `12/28`)
- CVV: Any 3 digits (e.g., `123`)

## 📡 API Endpoints

### Authentication
- `POST /api/auth/register` - Register user
- `POST /api/auth/login` - Login user
- `POST /api/auth/logout` - Logout user
- `GET /api/auth/me` - Current user

### Dashboard
- `GET /api/dashboard` - Get dashboard data
- `GET /api/dashboard/customer` - Get customer
- `POST /api/dashboard/customer` - Save customer

### Payments
- `POST /api/payment/create` - Create payment session
- `GET /api/payment/status/:sessionId` - Get status
- `GET /api/payment/:id` - Payment details
- `POST /api/payment/webhook` - KOMOJU webhook

## 🎨 Frontend Routes

- `/login` - Login page
- `/register` - Registration
- `/dashboard` - Main dashboard
- `/customer` - Customer form
- `/payment/new` - Create payment
- `/payment-return` - Payment completion
- `/payment/:id` - Payment details

## 🛠️ Scripts

```bash
npm run dev      # Run both frontend & backend
npm run server   # Run backend only
npm run client   # Run frontend only
npm start        # Production (after build)
npm run build    # Build React for production
```

## 🏗️ Tech Stack

**Frontend**:
- React 19
- React Router DOM
- Axios
- Context API

**Backend**:
- Node.js & Express
- MongoDB & Mongoose
- Express Session
- CORS
- KOMOJU API

## 🔐 Security Notes

- Passwords hashed with bcrypt
- Sessions stored in MongoDB
- HttpOnly cookies
- CORS configured for development
- Environment variables for secrets

## 📦 Production Deployment

1. Build frontend:
```bash
npm run build
```

2. Set environment:
```bash
export NODE_ENV=production
```

3. Start server:
```bash
npm start
```

The Express server serves the built React app.

## 🐛 Troubleshooting

**MongoDB Connection Error**:
- Check `MONGODB_URI` in `.env`
- Ensure MongoDB is running

**Port In Use**:
- Change `PORT` in `.env`
- Change React port in `client/package.json`

**CORS Errors**:
- Check CORS config in `server/index.js`
- Ensure `withCredentials: true` in Axios

**Session Issues**:
- Clear browser cookies
- Restart server
- Check MongoDB connection

## 📄 License

ISC

## 🔄 Sequence Diagrams

### 💳 Payment Creation Flow
```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant Backend
    participant DB
    participant KOMOJU

    User->>Frontend: Enter amount & Pay
    Frontend->>Backend: POST /api/payment/create
    Backend->>DB: Get Customer
    Backend->>KOMOJU: POST /sessions (amount, currency)
    KOMOJU-->>Backend: session_url, session_id
    Backend->>DB: Save Payment (status: pending)
    Backend-->>Frontend: session_url
    Frontend->>User: Redirect to KOMOJU
    User->>KOMOJU: Complete Payment
    KOMOJU->>Backend: Webhook: payment.captured
    Backend->>DB: Update Payment (status: completed)
```

### ❌ Payment Cancellation Flow
```mermaid
sequenceDiagram
    participant Frontend
    participant Backend
    participant DB
    participant KOMOJU

    Frontend->>Backend: POST /api/payment/:sessionId/cancel
    Backend->>DB: Find Payment
    Backend->>KOMOJU: POST /sessions/:sessionId/cancel
    Backend->>DB: Update Status (cancelled)
    Backend-->>Frontend: Success
```

### 🔄 Payment Retry Flow
```mermaid
sequenceDiagram
    participant Frontend
    participant Backend
    participant DB
    participant KOMOJU

    Frontend->>Backend: POST /api/payment/:sessionId/retry
    Backend->>DB: Find original Payment
    Backend->>KOMOJU: POST /sessions/:sessionId/cancel (old)
    Backend->>KOMOJU: POST /sessions (new)
    KOMOJU-->>Backend: new session_url
    Backend->>DB: Delete old Payment, Create new Payment
    Backend-->>Frontend: new session_url
```

### 💰 Payment Refund Flow
```mermaid
sequenceDiagram
    participant Frontend
    participant Backend
    participant DB
    participant KOMOJU

    Frontend->>Backend: POST /api/payment/:sessionId/refund
    Backend->>DB: Find Payment (completed)
    Backend->>KOMOJU: POST /payments/:id/refund
    Backend->>DB: Update Status (refunded)
    Backend-->>Frontend: Success
```

### 📅 Subscription Creation Flow
```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant Backend
    participant DB
    participant KOMOJU

    User->>Frontend: Select Plan & Provide Card
    Frontend->>KOMOJU: KOMOJU Fields / Token API
    KOMOJU-->>Frontend: paymentToken
    Frontend->>Backend: POST /api/subscription/create (plan, token)
    Backend->>DB: Get/Create KOMOJU Customer ID
    Backend->>KOMOJU: PATCH/POST /customers (with token)
    Backend->>KOMOJU: POST /subscriptions (with customer id)
    KOMOJU-->>Backend: Subscription Details
    Backend->>DB: Save Subscription
    Backend-->>Frontend: Success
    KOMOJU->>Backend: Webhook: subscription.created
    Backend->>DB: Update Subscription (status: active)
```

## 🔗 Resources

- [KOMOJU Documentation](https://doc.komoju.com/)
- [KOMOJU Dashboard](https://en.komoju.com/)
- [React Documentation](https://react.dev/)
- [Express Documentation](https://expressjs.com/)
