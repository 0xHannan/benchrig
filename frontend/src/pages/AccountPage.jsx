import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './AccountPage.css';

function getInitials(name) {
  if (!name || !name.trim()) return '?';
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}`.toUpperCase() : parts[0][0].toUpperCase();
}

export default function AccountPage() {
  const { user, isAdmin, updateProfile, changePassword, deleteAccount } =
    useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [nameBusy, setNameBusy] = useState(false);
  const [nameFeedback, setNameFeedback] = useState({ msg: '', ok: false });

  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdBusy, setPwdBusy] = useState(false);
  const [pwdFeedback, setPwdFeedback] = useState({ msg: '', ok: false });

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [delBusy, setDelBusy] = useState(false);
  const [delMsg, setDelMsg] = useState('');

  useEffect(() => {
    if (user?.displayName) {
      setName(user.displayName);
    }
  }, [user?.displayName]);

  const nameChanged =
    Boolean(name.trim()) && name.trim() !== (user?.displayName || '');

  const handleSaveName = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setNameFeedback({ msg: 'Name must be at least 2 characters.', ok: false });
      return;
    }
    setNameBusy(true);
    setNameFeedback({ msg: '', ok: false });
    try {
      await updateProfile({ displayName: trimmed });
      setNameFeedback({ msg: 'Display name updated.', ok: true });
    } catch (err) {
      setNameFeedback({ msg: err?.message || "Couldn't update your name.", ok: false });
    } finally {
      setNameBusy(false);
    }
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    setPwdFeedback({ msg: '', ok: false });
    if (!curPwd) {
      setPwdFeedback({ msg: 'Enter your current password.', ok: false });
      return;
    }
    if (newPwd.length < 6) {
      setPwdFeedback({ msg: 'New password must be at least 6 characters.', ok: false });
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdFeedback({ msg: "New passwords don't match.", ok: false });
      return;
    }

    setPwdBusy(true);
    try {
      await changePassword(curPwd, newPwd);
      setCurPwd('');
      setNewPwd('');
      setConfirmPwd('');
      setPwdFeedback({ msg: 'Password updated.', ok: true });
    } catch (err) {
      setPwdFeedback({ msg: err?.message || 'Could not update password.', ok: false });
    } finally {
      setPwdBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDelBusy(true);
    setDelMsg('');
    try {
      await deleteAccount();
      navigate('/');
    } catch (err) {
      setDelMsg(err?.message || 'Could not delete account.');
    } finally {
      setDelBusy(false);
    }
  };

  return (
    <>
      <div className="page-intro">
        <h1>Account Settings</h1>
        <p>Manage your profile, password, and account.</p>
      </div>

      <div className="acc-grid">
          <form className="card acc-card" onSubmit={handleSaveName}>
            <div className="acc-head">
              <span className="acc-avatar">{getInitials(user?.displayName)}</span>
              <div className="acc-id">
                <div className="acc-name-row">
                  <span className="acc-name">{user?.displayName}</span>
                  {isAdmin ? <span className="role-pill admin">Admin</span> : null}
                </div>
                <span className="muted acc-email">{user?.email}</span>
                <span className="muted acc-prov">Signed in with email &amp; password</span>
              </div>
            </div>

            <h3 className="acc-sec">Display name</h3>
            <label htmlFor="acc-name">Username</label>
            <input
              id="acc-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              placeholder="Your name"
            />
            {nameFeedback.msg ? (
              <p
                className={`acc-msg ${nameFeedback.ok ? 'ok' : 'bad'}`}
                role={nameFeedback.ok ? 'status' : 'alert'}
                aria-live="polite"
              >
                {nameFeedback.msg}
              </p>
            ) : null}
            <button
              type="submit"
              className="btn btn-primary acc-btn"
              disabled={nameBusy || !nameChanged}
            >
              {nameBusy ? 'Saving…' : 'Save name'}
            </button>
          </form>

          <form className="card acc-card" onSubmit={handleSavePassword}>
            <h3 className="acc-sec">Password</h3>

            <label htmlFor="acc-cur-pwd">Current password</label>
            <input
              id="acc-cur-pwd"
              className="input"
              type="password"
              value={curPwd}
              onChange={(e) => setCurPwd(e.target.value)}
              placeholder="••••••••"
            />

            <label htmlFor="acc-new-pwd">New password</label>
            <input
              id="acc-new-pwd"
              className="input"
              type="password"
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              placeholder="At least 6 characters"
            />

            <label htmlFor="acc-confirm-pwd">Confirm new password</label>
            <input
              id="acc-confirm-pwd"
              className="input"
              type="password"
              value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)}
              placeholder="Re-enter new password"
            />

            {pwdFeedback.msg ? (
              <p
                className={`acc-msg ${pwdFeedback.ok ? 'ok' : 'bad'}`}
                role={pwdFeedback.ok ? 'status' : 'alert'}
                aria-live="polite"
              >
                {pwdFeedback.msg}
              </p>
            ) : null}
            <button type="submit" className="btn btn-primary acc-btn" disabled={pwdBusy}>
              {pwdBusy ? 'Updating…' : 'Update password'}
            </button>
          </form>

          <div className="card acc-card acc-danger">
            <h3 className="acc-sec bad-text">Delete account</h3>
            <p className="muted">
              This permanently deletes your account and sign-in. This action can&apos;t be undone.
            </p>

            {!confirmDelete ? (
              <button
                type="button"
                className="btn acc-del"
                onClick={() => setConfirmDelete(true)}
              >
                Delete my account
              </button>
            ) : (
              <>
                {delMsg ? (
                  <p className="acc-msg bad" role="alert" aria-live="polite">
                    {delMsg}
                  </p>
                ) : null}
                <div className="acc-del-actions">
                  <button
                    type="button"
                    className="btn acc-del"
                    disabled={delBusy}
                    onClick={handleDeleteAccount}
                  >
                    {delBusy ? 'Deleting…' : 'Yes, delete permanently'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    disabled={delBusy}
                    onClick={() => {
                      setConfirmDelete(false);
                      setDelMsg('');
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
    </>
  );
}
