import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import { Home, UserPosts, PostDetail } from './pages/Posts';
import { Login, Register, ForgotPassword, ResetPassword } from './pages/Auth';
import Account from './pages/Account';
import './index.css';

function NotFound() {
  return (
    <div className="content-section">
      <h2 className="text-2xl font-bold">Page not found</h2>
      <a href="/" className="text-steel underline">Return home</a>
    </div>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="posts/:postId" element={<PostDetail />} />
          <Route path="users/:userId/posts" element={<UserPosts />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="account" element={<Account />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="reset-password" element={<ResetPassword />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
