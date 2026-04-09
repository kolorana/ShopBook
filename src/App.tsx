// src/App.tsx
import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Navigation from './Navigation';
import Home from './page/home';
import SignIn from './page/sign_in';
import Register from './page/register';
import Cart from './page/Cart';
import Orders from './page/Orders';
import Profile from './page/Profile';
import Dashboard from './page/Dashboard';
import Inventory from './page/Inventory';
import Supplies from './page/Supplies';
import Sales from './page/Sales';
import Customers from './page/Customers';
import Employees from './page/Employees';
import Reports from './page/Reports';
import NewSupply from './page/NewSupply';
import './App.css';

// Определяем интерфейсы
interface User {
  id: number;
  username: string;
  email: string;
  role_id: number;
  is_active: boolean;
}

interface ProtectedRouteProps {
  children: React.ReactElement;
  allowedRoles?: number[];
}

interface LayoutProps {
  children: React.ReactElement;
}

function App() {
  const isAuthenticated = (): boolean => {
    return localStorage.getItem('user') !== null;
  };

  const getUserRole = (): number | null => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        const user: User = JSON.parse(userStr);
        return user.role_id;
      } catch (e) {
        return null;
      }
    }
    return null;
  };

  const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, allowedRoles }) => {
    if (!isAuthenticated()) {
      return <Navigate to="/signin" replace />;
    }
    
    const userRole = getUserRole();
    if (allowedRoles && userRole && !allowedRoles.includes(userRole)) {
      return <Navigate to="/home" replace />;
    }
    
    return children;
  };

  const Layout: React.FC<LayoutProps> = ({ children }) => {
    if (!isAuthenticated()) {
      return children;
    }
    return (
      <div className="app-layout">
        <Navigation />
        <div className="main-content">
          {children}
        </div>
      </div>
    );
  };

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/signin" element={<SignIn />} />
        <Route path="/register" element={<Register />} />
        
        <Route path="/home" element={
          <Layout>
            <ProtectedRoute allowedRoles={[1, 2, 3]}>
              <Home />
            </ProtectedRoute>
          </Layout>
        } />
        
        <Route path="/cart" element={
          <Layout>
            <ProtectedRoute allowedRoles={[3]}>
              <Cart />
            </ProtectedRoute>
          </Layout>
        } />
        
        <Route path="/orders" element={
          <Layout>
            <ProtectedRoute allowedRoles={[3]}>
              <Orders />
            </ProtectedRoute>
          </Layout>
        } />
        
        <Route path="/profile" element={
          <Layout>
            <ProtectedRoute allowedRoles={[1, 2, 3]}>
              <Profile />
            </ProtectedRoute>
          </Layout>
        } />
        
        <Route path="/dashboard" element={
          <Layout>
            <ProtectedRoute allowedRoles={[1, 2]}>
              <Dashboard />
            </ProtectedRoute>
          </Layout>
        } />
        
        <Route path="/inventory" element={
          <Layout>
            <ProtectedRoute allowedRoles={[1, 2]}>
              <Inventory />
            </ProtectedRoute>
          </Layout>
        } />
        
        <Route path="/supplies" element={
          <Layout>
            <ProtectedRoute allowedRoles={[1, 2]}>
              <Supplies />
            </ProtectedRoute>
          </Layout>
        } />
        
        <Route path="/sales" element={
          <Layout>
            <ProtectedRoute allowedRoles={[1, 2]}>
              <Sales />
            </ProtectedRoute>
          </Layout>
        } />
        
        <Route path="/customers" element={
          <Layout>
            <ProtectedRoute allowedRoles={[1, 2]}>
              <Customers />
            </ProtectedRoute>
          </Layout>
        } />
        
        <Route path="/employees" element={
          <Layout>
            <ProtectedRoute allowedRoles={[1]}>
              <Employees />
            </ProtectedRoute>
          </Layout>
        } />
        
        <Route path="/reports" element={
          <Layout>
            <ProtectedRoute allowedRoles={[1, 2]}>
              <Reports />
            </ProtectedRoute>
          </Layout>
        } />
        
        {/* Добавьте маршрут для новой поставки */}
        <Route path="/new-supply" element={
          <Layout>
            <ProtectedRoute allowedRoles={[1, 2]}>
              <NewSupply />
            </ProtectedRoute>
          </Layout>
        } />
        
        <Route path="/" element={<Navigate to="/home" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;