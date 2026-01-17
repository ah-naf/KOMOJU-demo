import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Navbar = () => {
  const { authenticated, user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  return (
    <nav className="navbar">
      <div className="container">
        <Link to="/" className="logo">KOMOJU Demo</Link>
        <div className="nav-links">
          {authenticated ? (
            <>
              <Link to="/dashboard">Dashboard</Link>
              <Link to="/payment/new">New Payment</Link>
              <Link to="/subscriptions/plans">Subscriptions</Link>
              <span className="username">Welcome, {user?.username}</span>
              <button onClick={handleLogout} className="btn btn-small">Logout</button>
            </>
          ) : (
            <>
              <Link to="/login">Login</Link>
              <Link to="/register">Register</Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
