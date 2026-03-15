import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom'; // Remove BrowserRouter import
import Login from './components/Login';
import Signup from './components/Signup';
import AdminLayout from './components/AdminLayout'; // Ensure this file exists!

export default function App() {
  return (
    // Remove <BrowserRouter> wrapper here because it is now in main.jsx
    <Routes>
      {/* Public Routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />

      {/* Protected Route */}
      <Route path="/*" element={<AdminLayout />} />
    </Routes>
  );
}