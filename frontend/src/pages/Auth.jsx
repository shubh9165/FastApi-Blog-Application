import { useState } from 'react';
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { api, saveToken } from '../lib/api';

function Frame({ eyebrow, title, description, children }) {
  return (
    <div className="content-section auth-panel">
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="text-2xl font-bold mb-2">{title}</h2>
      {description && <p className="muted mb-5">{description}</p>}
      {children}
    </div>
  );
}

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { refresh } = useOutletContext();

  async function submit(event) {
    event.preventDefault();
    setError('');
    try {
      const body = new URLSearchParams({ username: email, password });
      const response = await api('/api/users/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });
      saveToken(response.access_token);
      await refresh();
      navigate('/');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <Frame eyebrow="WELCOME BACK" title="Good to see you again" description="Log in to catch up with the community and share your next idea.">
      <form onSubmit={submit}>
        {error && <p className="form-alert" role="alert">{error}</p>}
        <div className="form-group">
          <label className="form-label" htmlFor="login-email">Email address</label>
          <input id="login-email" className="field" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="login-password">Password</label>
          <input id="login-password" className="field" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required />
        </div>
        <button className="btn btn-primary">Log in <span aria-hidden="true">→</span></button>
      </form>
      <div className="mt-5 grid gap-2 text-sm">
        <p>New to the community? <Link to="/register" className="font-bold">Create an account</Link></p>
        <p><Link to="/forgot-password">Forgot your password?</Link></p>
      </div>
    </Frame>
  );
}

export function Register() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    try {
      await api('/api/users', {
        method: 'POST',
        body: JSON.stringify({ username, gmail: email, password }),
      });
      navigate('/login');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <Frame eyebrow="JOIN THE COMMUNITY" title="Make yourself at home" description="Create an account to publish your stories and meet other curious minds.">
      <form onSubmit={submit}>
        {error && <p className="form-alert" role="alert">{error}</p>}
        <div className="form-group">
          <label className="form-label" htmlFor="register-username">Username</label>
          <input id="register-username" className="field" autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} minLength="1" maxLength="20" required />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="register-email">Email address</label>
          <input id="register-email" className="field" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="register-password">Password</label>
          <input id="register-password" className="field" type="password" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} minLength="8" required />
          <small className="muted">Use at least 8 characters.</small>
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="register-confirm">Confirm password</label>
          <input id="register-confirm" className="field" type="password" autoComplete="new-password" value={confirm} onChange={event => setConfirm(event.target.value)} minLength="8" required />
        </div>
        <button className="btn btn-primary">Create account <span aria-hidden="true">→</span></button>
      </form>
      <p className="mt-5 text-sm">Already a member? <Link to="/login" className="font-bold">Log in</Link></p>
    </Frame>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setError('');
    try {
      const response = await api('/api/users/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ gmail: email }),
      });
      setMessage(response.message);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <Frame eyebrow="ACCOUNT RECOVERY" title="Reset your password" description="Enter your email and we’ll send password reset instructions if an account exists.">
      {error && <p className="form-alert" role="alert">{error}</p>}
      {message ? (
        <p className="status-message" role="status">{message}</p>
      ) : (
        <form onSubmit={submit}>
          <div className="form-group">
            <label className="form-label" htmlFor="forgot-email">Email address</label>
            <input id="forgot-email" className="field" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required />
          </div>
          <button className="btn btn-primary">Send reset instructions</button>
        </form>
      )}
      <p className="mt-5 text-sm"><Link to="/login">Back to log in</Link></p>
    </Frame>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    try {
      const response = await api('/api/users/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: params.get('token') || '', new_password: password }),
      });
      setMessage(response.message);
      setTimeout(() => navigate('/login'), 1800);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <Frame eyebrow="ACCOUNT RECOVERY" title="Choose a new password" description="Make it strong, memorable, and at least 8 characters long.">
      {error && <p className="form-alert" role="alert">{error}</p>}
      {message ? (
        <p className="status-message" role="status">{message}</p>
      ) : (
        <form onSubmit={submit}>
          <div className="form-group">
            <label className="form-label" htmlFor="reset-password">New password</label>
            <input id="reset-password" className="field" type="password" autoComplete="new-password" minLength="8" value={password} onChange={event => setPassword(event.target.value)} required />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="reset-confirm">Confirm new password</label>
            <input id="reset-confirm" className="field" type="password" autoComplete="new-password" minLength="8" value={confirm} onChange={event => setConfirm(event.target.value)} required />
          </div>
          <button className="btn btn-primary">Save new password</button>
        </form>
      )}
    </Frame>
  );
}
