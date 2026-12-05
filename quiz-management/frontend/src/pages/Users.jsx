import { useEffect, useRef, useState } from 'react';
import { api, download } from '../api.js';
import ActionButton from '../components/ActionButton.jsx';

const empty = { name: '', email: '', phone: '', userCode: '', classId: '', role: 'STUDENT', mustChangePassword: true };

export default function Users({ canManage, currentUserId }) {
  const [users, setUsers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [form, setForm] = useState(empty);
  const [classId, setClassId] = useState('');
  const [csvFile, setCsvFile] = useState(null);
  const [csvBusy, setCsvBusy] = useState(false);
  const [credentials, setCredentials] = useState([]);
  const [importErrors, setImportErrors] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', phone: '' });
  const [editBusy, setEditBusy] = useState(false);
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');
  const [resetTarget, setResetTarget] = useState(null);
  const [resetBusy, setResetBusy] = useState(false);
  const [deleteTargets, setDeleteTargets] = useState(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const confirmResetRef = useRef(null);

  useEffect(() => {
    if (!resetTarget) return undefined;
    confirmResetRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !resetBusy) setResetTarget(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [resetTarget, resetBusy]);

  const load = async () => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (roleFilter) params.set('role', roleFilter);
    if (classFilter) params.set('classId', classFilter);
    if (statusFilter) params.set('status', statusFilter);
    try { setUsers((await api(`/users?${params}`)).users); setSelectedIds([]); } catch (e) { setErr(e.message); }
  };
  useEffect(() => { load(); }, [roleFilter, classFilter, statusFilter]);
  useEffect(() => {
    api('/classes').then((result) => setClasses(result.classes || [])).catch((e) => setErr(e.message));
  }, []);

  const create = async (e) => {
    e.preventDefault(); setErr(''); setNotice('');
    try {
      const { classId: selectedClassId, ...userForm } = form;
      const r = await api('/users', {
        method: 'POST',
        body: {
          ...userForm,
          userCode: form.userCode.trim() || undefined,
          ...(form.role === 'STUDENT' ? { classId: selectedClassId } : {}),
        },
      });
      setNotice(`Created ${r.user.name} (Roll No ${r.user.userCode}). Temporary password: ${r.tempPassword} — share it securely; it is shown only once.${r.user.mustChangePassword ? ' Password change is required at first login.' : ' Password change at first login is not required.'}`);
      setForm(empty); load();
    } catch (e2) { setErr(e2.message); }
  };

  const toggle = async (u) => {
    setErr('');
    try { await api(`/users/${u.id}`, { method: 'PATCH', body: { isActive: !u.isActive } }); load(); }
    catch (e) { setErr(e.message); }
  };

  const uploadCsv = async (e) => {
    e.preventDefault();
    if (!csvFile || !classId) return setErr('Choose a CSV or XLSX file and class');
    const formElement = e.currentTarget;
    setErr(''); setNotice(''); setCredentials([]); setImportErrors([]); setCsvBusy(true);
    const submitUpload = (mustChangePassword) => {
      const body = new FormData();
      body.append('csv', csvFile);
      body.append('classId', classId);
      if (typeof mustChangePassword === 'boolean') body.append('mustChangePassword', String(mustChangePassword));
      return api('/users/bulk-csv', { method: 'POST', body });
    };
    try {
      let result;
      try {
        result = await submitUpload();
      } catch (error) {
        if (error.status !== 428) throw error;
        const mustChangePassword = window.confirm('This file has no mustChangePassword column. Require students to change their password at first login? Select OK for Yes or Cancel for No.');
        result = await submitUpload(mustChangePassword);
      }
      setCredentials(result.users);
      setNotice(`Created ${result.created} students and added them to the selected class. Generated passwords are shown below once; passwords supplied in the spreadsheet are not repeated.`);
      setCsvFile(null);
      formElement.reset();
      load();
    } catch (error) { setErr(error.message); setImportErrors(error.details || []); }
    finally { setCsvBusy(false); }
  };

  const downloadStudentTemplate = () => download('/users/bulk-template', 'students-template.xlsx')
    .catch((error) => setErr(error.message));

  const updateSelectedStatus = async (isActive) => {
    setErr('');
    try {
      const result = await api('/users/bulk-status', { method: 'PATCH', body: { userIds: selectedIds, isActive } });
      setNotice(`${result.updated} user${result.updated === 1 ? '' : 's'} ${isActive ? 'activated' : 'deactivated'}.`);
      setSelectedIds([]);
      load();
    } catch (error) { setErr(error.message); }
  };

  const openDeleteConfirmation = (targets) => {
    if (!targets.length) return;
    setErr('');
    setNotice('');
    setDeleteConfirmation('');
    setDeleteTargets(targets);
  };

  const deleteUsers = async () => {
    if (!deleteTargets?.length || deleteConfirmation !== 'DELETE' || deleteBusy) return;
    setErr('');
    setDeleteBusy(true);
    try {
      const userIds = deleteTargets.map((user) => user.id);
      const result = userIds.length === 1
        ? await api(`/users/${userIds[0]}`, { method: 'DELETE' })
        : await api('/users/bulk-delete', { method: 'POST', body: { userIds } });
      setNotice(
        `Deleted ${result.deletedUsers} user${result.deletedUsers === 1 ? '' : 's'}, `
        + `${result.deletedAttempts} attempt(s), ${result.deletedQuizzes} quiz(zes), `
        + `${result.deletedClasses} class(es), and ${result.deletedQuestions} question(s). `
        + `${result.retainedMedia} image(s) used by surviving content were kept.`
      );
      setDeleteTargets(null);
      setDeleteConfirmation('');
      setSelectedIds([]);
      await load();
    } catch (error) {
      setErr(error.message);
    } finally {
      setDeleteBusy(false);
    }
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setErr(''); setEditBusy(true);
    try {
      await api(`/users/${editTarget.id}`, { method: 'PATCH', body: editForm });
      setNotice(`Updated ${editForm.name}'s details.`);
      setEditTarget(null);
      load();
    } catch (error) { setErr(error.message); }
    finally { setEditBusy(false); }
  };

  const unlock = async (u) => {
    try { await api(`/users/${u.id}/unlock`, { method: 'POST' }); load(); } catch (e) { setErr(e.message); }
  };

  const reset = async () => {
    if (!resetTarget || resetBusy) return;
    setErr('');
    setNotice('');
    setResetBusy(true);
    try {
      const r = await api(`/users/${resetTarget.id}/reset-password`, { method: 'POST' });
      setNotice(`New temporary password for ${resetTarget.name}: ${r.tempPassword} — share it securely; it is shown only once. The user must change it after signing in.`);
      setResetTarget(null);
    } catch (e) { setErr(e.message); }
    finally { setResetBusy(false); }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  return (
    <>
      {canManage && (
        <form className="card" onSubmit={create}>
          <h3>Add user</h3>
          <div className="row">
            <div><label>Name</label><input value={form.name} onChange={set('name')} required /></div>
            <div><label>Email</label><input type="email" value={form.email} onChange={set('email')} required /></div>
            <div><label>Phone (with country code)</label><input value={form.phone} onChange={set('phone')} placeholder="+919876543210" required /></div>
            <div><label>Roll No / User ID (optional)</label><input value={form.userCode} onChange={set('userCode')} placeholder="Auto-generated if blank" /></div>
            <div>
              <label>Role</label>
              <select value={form.role} onChange={set('role')}>
                <option value="STUDENT">Student</option>
                <option value="TEACHER">Teacher</option>
                <option value="ADMIN">Admin</option>
              </select>
            </div>
            {form.role === 'STUDENT' && (
              <div>
                <label htmlFor="new-student-class">Class (required)</label>
                <select id="new-student-class" value={form.classId} onChange={set('classId')} required>
                  <option value="">Choose a class</option>
                  {classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
                {!classes.length && <small className="muted">Create a class before adding a student.</small>}
              </div>
            )}
          </div>
          <label className="check">
            <input type="checkbox" checked={form.mustChangePassword} onChange={set('mustChangePassword')} />
            Require password change at first login
          </label>
          <div style={{ marginTop: 14 }}><ActionButton icon="add" type="submit" disabled={form.role === 'STUDENT' && !classes.length}>Create user</ActionButton></div>
        </form>
      )}

      {canManage && (
        <form className="card" onSubmit={uploadCsv}>
          <h3>Bulk create students from spreadsheet</h3>
          <p className="muted">Required columns: name, email, phone. Optional: rollNo and password; blank passwords are generated automatically. If the file has no mustChangePassword column, you will be asked whether to require a password change at first login. The Excel template keeps phone, roll number, and password as text. CSV files and older userCode headers are supported. Replace the example row; all rows must be valid, up to 500 students.</p>
          <div className="row">
            <div>
              <label htmlFor="student-class">Add students to class</label>
              <select id="student-class" value={classId} onChange={(e) => setClassId(e.target.value)} required>
                <option value="">Choose a class</option>
                {classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="students-csv">Student CSV or Excel file</label>
              <input id="students-csv" type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => setCsvFile(e.target.files?.[0] || null)} required />
            </div>
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <button type="submit" disabled={csvBusy || !classes.length}>{csvBusy ? 'Importing students…' : 'Upload and create students'}</button>
            <button type="button" className="secondary" onClick={downloadStudentTemplate}>Download Excel template</button>
          </div>
        </form>
      )}

      {credentials.length > 0 && (
        <section className="card" aria-live="polite">
          <h3>Student passwords</h3>
          <p className="muted">Generated passwords are shown once. Passwords supplied in the spreadsheet are not shown again; keep the spreadsheet secure and delete it when no longer needed.</p>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Email</th><th>Roll No / User ID</th><th>Password</th></tr></thead>
              <tbody>{credentials.map((user) => <tr key={user.id}><td>{user.name}</td><td>{user.email}</td><td>{user.userCode}</td><td>{user.tempPassword ? <code>{user.tempPassword}</code> : 'Provided in spreadsheet'}</td></tr>)}</tbody>
            </table>
          </div>
        </section>
      )}

      {notice && <div className="card ok">{notice}</div>}
      {err && <div className="card err">{err}</div>}
      {importErrors.length > 0 && (
        <div className="card err" role="alert">
          <strong>Rows to fix</strong>
          <ul>{importErrors.map((item, index) => <li key={`${item.row}-${index}`}>Row {item.row}: {item.message}</li>)}</ul>
        </div>
      )}

      {editTarget && (
        <form className="card" onSubmit={saveEdit}>
          <h3>Edit {editTarget.userCode}</h3>
          <div className="row">
            <div><label htmlFor="edit-user-name">Name</label><input id="edit-user-name" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} minLength={2} maxLength={120} required /></div>
            <div><label htmlFor="edit-user-phone">Mobile number</label><input id="edit-user-phone" value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} required /></div>
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <ActionButton icon="edit" type="submit" disabled={editBusy}>{editBusy ? 'Saving…' : 'Save details'}</ActionButton>
            <button type="button" className="secondary" onClick={() => setEditTarget(null)} disabled={editBusy}>Cancel</button>
          </div>
        </form>
      )}

      <div className="card">
        <div className="row users-search-filters">
          <input placeholder="Search name, email, phone, ID" value={q} onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()} />
          {canManage && (
            <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="">All roles</option>
              <option value="ADMIN">Admin</option>
              <option value="TEACHER">Teacher</option>
              <option value="STUDENT">Student</option>
            </select>
          )}
          <select aria-label="Filter by class" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
            <option value="">All classes</option>
            {classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <select aria-label="Filter by account status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
            <option value="locked">Locked</option>
          </select>
          <button type="button" onClick={load}>Search</button>
        </div>

        {canManage && (
          <div className="row" style={{ marginTop: 12 }}>
            <span className="muted">{selectedIds.length} selected</span>
            <ActionButton icon="activate" tooltip="Activate all selected users" type="button" disabled={!selectedIds.length} onClick={() => updateSelectedStatus(true)}>Activate selected</ActionButton>
            <ActionButton icon="deactivate" tooltip="Deactivate all selected users" type="button" className="danger" disabled={!selectedIds.length} onClick={() => updateSelectedStatus(false)}>Deactivate selected</ActionButton>
            <ActionButton icon="delete" tooltip="Permanently delete all selected users and their related records" type="button" className="danger" disabled={!selectedIds.length || deleteBusy} onClick={() => openDeleteConfirmation(users.filter((user) => selectedIds.includes(user.id)))}>Delete selected</ActionButton>
          </div>
        )}

        <div className="table-wrap" style={{ marginTop: 12 }}>
          <table>
            <thead>
              <tr>{canManage && <th><input type="checkbox" aria-label="Select all eligible users" checked={users.filter((u) => u.id !== currentUserId).length > 0 && users.filter((u) => u.id !== currentUserId).every((u) => selectedIds.includes(u.id))} onChange={(e) => setSelectedIds(e.target.checked ? users.filter((u) => u.id !== currentUserId).map((u) => u.id) : [])} /></th>}<th>Roll No / ID</th><th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th>Status</th>{canManage && <th>Actions</th>}</tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  {canManage && <td><input type="checkbox" aria-label={`Select ${u.name}`} disabled={u.id === currentUserId} checked={selectedIds.includes(u.id)} onChange={(e) => setSelectedIds(e.target.checked ? [...selectedIds, u.id] : selectedIds.filter((id) => id !== u.id))} /></td>}
                  <td>{u.userCode}</td><td>{u.name}</td><td>{u.email}</td><td>{u.phone}</td>
                  <td>{u.role}</td>
                  <td><span className={`badge ${u.isActive ? '' : 'off'}`}>{u.isActive ? 'Active' : 'Disabled'}</span>{u.lockedUntil && new Date(u.lockedUntil) > new Date() && <span className="badge off" style={{ marginLeft: 6 }}>Locked</span>}</td>
                  {canManage && (
                    <td>
                      <div className="user-row-actions">
                        <ActionButton icon="edit" className="secondary small user-row-action" tooltip={`Edit details for ${u.name}`} onClick={() => { setEditTarget(u); setEditForm({ name: u.name, phone: u.phone || '' }); }}>Edit</ActionButton>
                        <ActionButton icon="password" className="secondary small user-row-action" tooltip={`Reset password for ${u.name}`} onClick={() => { setErr(''); setResetTarget(u); }}>Reset pw</ActionButton>
                        {u.lockedUntil && new Date(u.lockedUntil) > new Date() && <ActionButton icon="unlock" className="secondary small user-row-action" tooltip={`Unlock ${u.name}`} onClick={() => unlock(u)}>Unlock</ActionButton>}
                        <ActionButton
                          icon={u.isActive ? 'deactivate' : 'activate'}
                          className={`${u.isActive ? 'danger' : ''} small user-row-action`}
                          tooltip={u.id === currentUserId ? 'You cannot change your own account status' : `${u.isActive ? 'Disable' : 'Enable'} ${u.name}`}
                          disabled={u.id === currentUserId}
                          onClick={() => toggle(u)}
                        >{u.isActive ? 'Disable' : 'Enable'}</ActionButton>
                        <ActionButton
                          icon="delete"
                          className="danger small user-row-action"
                          tooltip={u.id === currentUserId ? 'You cannot delete your own account' : `Permanently delete ${u.name} and related records`}
                          disabled={u.id === currentUserId}
                          onClick={() => openDeleteConfirmation([u])}
                        >Delete</ActionButton>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {users.length === 0 && <tr><td colSpan={canManage ? 8 : 6} className="muted">No users found</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {deleteTargets && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/55 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deleteBusy) setDeleteTargets(null);
          }}
        >
          <section
            aria-labelledby="delete-users-title"
            aria-describedby="delete-users-description"
            aria-modal="true"
            className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            role="dialog"
            tabIndex={-1}
          >
            <div className="mb-4 grid h-12 w-12 place-items-center rounded-xl bg-red-100 text-xl text-red-700 dark:bg-red-950 dark:text-red-300" aria-hidden="true">!</div>
            <h2 className="mb-2 text-xl font-bold" id="delete-users-title">
              Permanently delete {deleteTargets.length} user{deleteTargets.length === 1 ? '' : 's'}?
            </h2>
            <p className="mb-3 text-sm text-slate-600 dark:text-slate-300">
              {deleteTargets.slice(0, 5).map((user) => `${user.name} (${user.userCode})`).join(', ')}
              {deleteTargets.length > 5 ? ` and ${deleteTargets.length - 5} more` : ''}
            </p>
            <p className="mb-5 text-sm leading-6 text-slate-600 dark:text-slate-300" id="delete-users-description">
              This permanently removes account data, attempts, classes, assignments, imports, and content owned by these users.
              Deleting a teacher also removes their quizzes and every student attempt/result for those quizzes. Questions owned
              by these users are removed from any other quizzes that use them. Images still referenced by surviving content are
              transferred to your admin account. Audit logs are retained.
            </p>
            <label htmlFor="confirm-delete-users" className="mb-2 block text-sm font-semibold">Type DELETE to confirm</label>
            <input
              id="confirm-delete-users"
              autoComplete="off"
              value={deleteConfirmation}
              onChange={(event) => setDeleteConfirmation(event.target.value)}
              disabled={deleteBusy}
            />
            {err && <p className="mt-3 text-sm text-red-600" role="alert">{err}</p>}
            <div className="mt-5 flex flex-col-reverse justify-end gap-2 sm:flex-row">
              <button className="secondary" disabled={deleteBusy} onClick={() => setDeleteTargets(null)} type="button">Cancel</button>
              <button className="danger" disabled={deleteBusy || deleteConfirmation !== 'DELETE'} onClick={deleteUsers} type="button">
                {deleteBusy ? 'Deleting…' : `Delete ${deleteTargets.length} user${deleteTargets.length === 1 ? '' : 's'}`}
              </button>
            </div>
          </section>
        </div>
      )}

      {resetTarget && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/55 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !resetBusy) setResetTarget(null);
          }}
        >
          <section
            aria-labelledby="reset-password-title"
            aria-describedby="reset-password-description"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            role="dialog"
            tabIndex={-1}
          >
            <div className="mb-4 grid h-12 w-12 place-items-center rounded-xl bg-amber-100 text-xl text-amber-700 dark:bg-amber-950 dark:text-amber-300" aria-hidden="true">!</div>
            <h2 className="mb-2 text-xl font-bold" id="reset-password-title">Reset this user’s password?</h2>
            <p className="mb-1 text-sm text-slate-600 dark:text-slate-300">
              You’re about to reset the password for <strong>{resetTarget.name}</strong>.
            </p>
            <p className="mb-6 text-sm leading-6 text-slate-500 dark:text-slate-400" id="reset-password-description">
              A new temporary password will be generated. The current password will stop working, and the user will have to choose a new password the next time they sign in.
            </p>
            <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
              <button
                className="secondary"
                disabled={resetBusy}
                onClick={() => setResetTarget(null)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="danger"
                disabled={resetBusy}
                onClick={reset}
                ref={confirmResetRef}
                type="button"
              >
                {resetBusy ? 'Resetting password…' : 'Yes, reset password'}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
