import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import PrivateRoute from './components/PrivateRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Customer from './pages/Customer';
import NewPayment from './pages/NewPayment';
import PaymentReturn from './pages/PaymentReturn';
import PaymentDetail from './pages/PaymentDetail';
import SubscriptionPlans from './pages/SubscriptionPlans';
import ManageSubscriptions from './pages/ManageSubscriptions';
import './App.css';

function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="App">
          <Navbar />
          <main className="container">
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route
                path="/dashboard"
                element={
                  <PrivateRoute>
                    <Dashboard />
                  </PrivateRoute>
                }
              />
              <Route
                path="/customer"
                element={
                  <PrivateRoute>
                    <Customer />
                  </PrivateRoute>
                }
              />
              <Route
                path="/payment/new"
                element={
                  <PrivateRoute>
                    <NewPayment />
                  </PrivateRoute>
                }
              />
              <Route
                path="/payment-return"
                element={
                  <PrivateRoute>
                    <PaymentReturn />
                  </PrivateRoute>
                }
              />
              <Route
                path="/payment/:id"
                element={
                  <PrivateRoute>
                    <PaymentDetail />
                  </PrivateRoute>
                }
              />
              <Route
                path="/subscriptions/plans"
                element={
                  <PrivateRoute>
                    <SubscriptionPlans />
                  </PrivateRoute>
                }
              />
              <Route
                path="/subscriptions/manage"
                element={
                  <PrivateRoute>
                    <ManageSubscriptions />
                  </PrivateRoute>
                }
              />
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="*" element={<div>404 - Page Not Found</div>} />
            </Routes>
          </main>
          <footer className="footer">
            <div className="container">
              <p>&copy; 2026 KOMOJU Payment Demo. Built with Node.js, Express & React.</p>
            </div>
          </footer>
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;
