import { useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { api, clearToken, imageUrl } from '../lib/api';

export default function Account() {
  const { refresh } = useOutletContext();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [nextPassword, setNextPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!localStorage.getItem('blog_token')) {
      navigate('/login');
      return;
    }
    api('/api/users/me')
      .then(user => {
        setProfile(user);
        setUsername(user.username);
        setEmail(user.gmail);
      })
      .catch(() => navigate('/login'));
  }, [navigate]);

  useEffect(() => () => {
    if (preview.startsWith('blob:')) URL.revokeObjectURL(preview);
  }, [preview]);

  function clearNotice() {
    setMessage('');
    setError('');
  }

  async function saveProfile(event) {
    event.preventDefault();
    clearNotice();
    try {
      const updatedProfile = await api(`/api/users/${profile.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ username, gmail: email }),
      });
      setProfile(updatedProfile);
      refresh();
      setMessage('Your profile has been updated.');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function uploadPicture() {
    if (!file) return;
    clearNotice();
    const form = new FormData();
    form.append('file', file);
    try {
      const updatedProfile = await api(`/api/users/${profile.id}/picture`, {
        method: 'PATCH',
        body: form,
      });
      setProfile(updatedProfile);
      setFile(null);
      setPreview('');
      setMessage('Your profile picture has been updated.');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function changePassword(event) {
    event.preventDefault();
    clearNotice();
    if (nextPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    try {
      const response = await api('/api/users/me/password', {
        method: 'PATCH',
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: nextPassword,
        }),
      });
      setCurrentPassword('');
      setNextPassword('');
      setConfirmPassword('');
      setMessage(response.message);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function deleteAccount() {
    if (!confirm('Are you sure you want to delete your account? All your stories will also be deleted.')) return;
    clearNotice();
    try {
      await api(`/api/users/${profile.id}`, { method: 'DELETE' });
      clearToken();
      refresh();
      navigate('/');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  function logout() {
    clearToken();
    refresh();
    navigate('/');
  }

  if (!profile) return <div className="empty-state" role="status">Loading your account…</div>;

  return (
    <div className="content-section account-panel">
      <p className="eyebrow">YOUR SPACE</p>
      <h2 className="text-2xl font-bold mb-2">Account settings</h2>
      <p className="muted mb-5">Manage your profile, sign-in details, and account.</p>
      {message && <p className="status-message" role="status">{message}</p>}
      {error && <p className="form-alert" role="alert">{error}</p>}

      <div className="profile-summary">
        <img className="profile-large" src={imageUrl(profile.image_path)} alt={`${profile.username} profile`} />
        <div>
          <h3 className="font-bold">{profile.username}</h3>
          <p className="muted">{profile.gmail}</p>
        </div>
      </div>

      <section>
        <h3 className="account-section-title">Personal details</h3>
        <form onSubmit={saveProfile}>
          <div className="form-group">
            <label className="form-label" htmlFor="account-username">Username</label>
            <input id="account-username" className="field" autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} minLength="1" maxLength="20" required />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="account-email">Email address</label>
            <input id="account-email" className="field" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required />
          </div>
          <button className="btn btn-primary">Save profile</button>
        </form>
      </section>

      <hr className="section-divider" />

      <section>
        <h3 className="account-section-title">Profile picture</h3>
        {preview && <img src={preview} className="preview-image" alt="Selected profile picture preview" />}
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp"
            aria-label="Choose a profile picture"
            onChange={event => {
              const selectedFile = event.target.files?.[0] || null;
              setFile(selectedFile);
              setPreview(selectedFile ? URL.createObjectURL(selectedFile) : '');
            }}
          />
          <button type="button" className="btn btn-primary" disabled={!file} onClick={uploadPicture}>Upload picture</button>
        </div>
        <small className="muted">JPEG, PNG, GIF or WebP. Maximum file size: 5 MB.</small>
      </section>

      <hr className="section-divider" />

      <section>
        <h3 className="account-section-title">Change password</h3>
        <form onSubmit={changePassword}>
          <div className="form-group">
            <label className="form-label" htmlFor="current-password">Current password</label>
            <input id="current-password" className="field" type="password" autoComplete="current-password" value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} required />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="new-password">New password</label>
            <input id="new-password" className="field" type="password" autoComplete="new-password" minLength="8" value={nextPassword} onChange={event => setNextPassword(event.target.value)} required />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="confirm-password">Confirm new password</label>
            <input id="confirm-password" className="field" type="password" autoComplete="new-password" minLength="8" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} required />
          </div>
          <button className="btn btn-primary">Update password</button>
        </form>
      </section>

      <hr className="section-divider" />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="account-section-title danger-heading">Delete account</h3>
          <p className="muted">Permanently remove your account and all your stories.</p>
        </div>
        <button className="btn btn-danger" onClick={deleteAccount}>Delete account</button>
      </div>
      <hr className="section-divider" />
      <button className="btn btn-outline" onClick={logout}>Log out</button>
    </div>
  );
}
