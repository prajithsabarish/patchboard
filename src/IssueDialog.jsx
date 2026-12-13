import { useEffect, useRef, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { limits, priorities, statuses, validateIssue } from '../shared/issues.js';

const empty = { title: '', description: '', assignee: '', status: 'To do', priority: 'Medium' };

export function IssueDialog({ issue, initialStatus, onClose, onSave, onDelete }) {
  const dialog = useRef(null);
  const [form, setForm] = useState(() => issue || { ...empty, status: initialStatus });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  function change(event) {
    const { name, value } = event.target;
    setForm(current => ({ ...current, [name]: value }));
    setErrors(current => ({ ...current, [name]: undefined, form: undefined }));
  }

  async function run(action) {
    setBusy(true);
    setErrors({});
    try {
      await action();
      onClose();
    } catch (error) {
      setErrors({ form: error.message, ...error.fields });
    } finally {
      setBusy(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    if (busy) return;
    const { value, errors: fields } = validateIssue(form);
    if (Object.keys(fields).length) return setErrors(fields);
    void run(() => onSave(value, issue?._id));
  }

  function fieldProps(name) {
    return {
      name, value: form[name], onChange: change,
      'aria-invalid': Boolean(errors[name]),
      'aria-describedby': errors[name] ? name + '-error' : undefined,
    };
  }

  function fieldError(name) {
    return errors[name] && <small className="field-error" id={name + '-error'}>{errors[name]}</small>;
  }

  const heading = confirmDelete ? 'Delete issue?' : issue ? 'Edit issue' : 'New issue';
  return (
    <dialog ref={dialog} aria-labelledby="dialog-title" onCancel={event => {
      event.preventDefault();
      if (!busy) onClose();
    }}>
      <div className="dialog-heading">
        <h2 id="dialog-title">{heading}</h2>
        <button className="icon-button" type="button" aria-label="Close" onClick={onClose} disabled={busy}><X size={20} /></button>
      </div>
      {errors.form && <p className="notice error" role="alert">{errors.form}</p>}
      {confirmDelete ? (
        <>
          <p className="delete-copy">“{issue.title}” will be removed from the board permanently.</p>
          <div className="dialog-actions right">
            <button className="button" type="button" disabled={busy} onClick={() => { setConfirmDelete(false); setErrors({}); }}>Cancel</button>
            <button className="button danger" type="button" disabled={busy} onClick={() => run(() => onDelete(issue._id))}>{busy ? 'Deleting…' : 'Delete issue'}</button>
          </div>
        </>
      ) : (
        <form onSubmit={submit} noValidate>
          <fieldset disabled={busy}>
            <label>Title <input {...fieldProps('title')} maxLength={limits.title} required autoFocus placeholder="What needs attention?" />{fieldError('title')}</label>
            <label>Description <textarea {...fieldProps('description')} maxLength={limits.description} rows={4} placeholder="Add details or context" />{fieldError('description')}</label>
            <div className="form-row">
              <label>Status <select {...fieldProps('status')}>{statuses.map(value => <option key={value}>{value}</option>)}</select>{fieldError('status')}</label>
              <label>Priority <select {...fieldProps('priority')}>{priorities.map(value => <option key={value}>{value}</option>)}</select>{fieldError('priority')}</label>
            </div>
            <label>Assignee <input {...fieldProps('assignee')} maxLength={limits.assignee} placeholder="Optional name" />{fieldError('assignee')}</label>
          </fieldset>
          <div className="dialog-actions">
            {issue && <button className="delete-button" type="button" onClick={() => setConfirmDelete(true)} disabled={busy}><Trash2 size={16} /> Delete</button>}
            <div className="action-group">
              <button className="button" type="button" onClick={onClose} disabled={busy}>Cancel</button>
              <button className="button primary" type="submit" disabled={busy}>{busy ? 'Saving…' : issue ? 'Save changes' : 'Create issue'}</button>
            </div>
          </div>
        </form>
      )}
    </dialog>
  );
}
