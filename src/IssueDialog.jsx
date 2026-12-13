import { useEffect, useRef, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { limits, priorities, statuses, validateIssue } from '../shared/issues.js';

const empty = { title: '', description: '', assignee: '', status: 'To do', priority: 'Medium', dueDate: '', actor: '' };
const historyFields = {
  title: 'Title', description: 'Description', assignee: 'Assignee',
  status: 'Status', priority: 'Priority', dueDate: 'Due date',
};
const timestamp = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function IssueDialog({ issue, initialStatus, showDetails, onClose, onSave, onDelete }) {
  const dialog = useRef(null);
  const [form, setForm] = useState(() => issue ? { ...empty, ...issue } : { ...empty, status: initialStatus });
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
    setErrors(current => ({ ...current, [name]: undefined, form: undefined, ...(name === 'status' && { dueDate: undefined }) }));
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
    if (!form.actor.trim()) fields.actor = 'Enter your name for the issue history.';
    if (Object.keys(fields).length) return setErrors(fields);
    void run(() => onSave({ ...value, actor: form.actor.trim() }, issue?._id));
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

  const heading = showDetails ? 'Issue details' : confirmDelete ? 'Delete issue?' : issue ? 'Edit issue' : 'New issue';
  return (
    <dialog className="issue-drawer" ref={dialog} aria-labelledby="dialog-title" onCancel={event => {
      event.preventDefault();
      if (!busy) onClose();
    }}>
      <div className="dialog-heading">
        <h2 id="dialog-title">{heading}</h2>
        <button className="icon-button" type="button" aria-label="Close" onClick={onClose} disabled={busy}><X size={20} /></button>
      </div>
      {errors.form && <p className="notice error" role="alert">{errors.form}</p>}
      {showDetails ? (
        <div className="issue-history">
          <h3>{issue.title}</h3>
          <p>Created <time dateTime={issue.createdAt}>{timestamp.format(new Date(issue.createdAt))}</time> by {issue.history?.find(event => event.kind === 'created')?.actor || 'Unknown'}</p>
          {issue.status !== 'Done' && issue.dueDate && <p>Due date <time dateTime={issue.dueDate}>{issue.dueDate}</time></p>}
          <h4>Change history</h4>
          {issue.history?.some(event => event.kind === 'updated') ? (
            <ol className="history-list">
              {issue.history.toReversed().filter(event => event.kind === 'updated').map((event, index) => (
                <li key={index}>
                  <strong>{event.actor}</strong> · <time dateTime={event.at}>{timestamp.format(new Date(event.at))}</time>
                  <ul>{Object.entries(historyFields).filter(([field]) => event.previous[field] !== event.values[field]).map(([field, label]) => (
                    <li key={field}><strong>{label}</strong><span>{event.previous[field] || 'Empty'} → {event.values[field] || 'Empty'}</span></li>
                  ))}</ul>
                </li>
              ))}
            </ol>
          ) : <p>No recorded changes.</p>}
        </div>
      ) : confirmDelete ? (
        <>
          <p className="delete-copy">“{issue.title}” will be removed from the workflow permanently.</p>
          <div className="dialog-actions right">
            <button className="button" type="button" disabled={busy} onClick={() => { setConfirmDelete(false); setErrors({}); }}>Cancel</button>
            <button className="button danger" type="button" disabled={busy} onClick={() => run(() => onDelete(issue._id))}>{busy ? 'Deleting…' : 'Delete issue'}</button>
          </div>
        </>
      ) : (
        <form onSubmit={submit} noValidate>
          <fieldset disabled={busy}>
            <label>Title <input {...fieldProps('title')} maxLength={limits.title} required autoFocus placeholder="What needs attention?" />{fieldError('title')}</label>
            <label>Description <textarea {...fieldProps('description')} maxLength={limits.description} rows={6} placeholder="What happened, what did you expect, and what should happen next?" />{fieldError('description')}</label>
            <div className="form-row">
              <label>Status <select {...fieldProps('status')}>{statuses.map(value => <option key={value}>{value}</option>)}</select>{fieldError('status')}</label>
              <label>Priority <select {...fieldProps('priority')}>{priorities.map(value => <option key={value}>{value}</option>)}</select>{fieldError('priority')}</label>
            </div>
            <label>Assignee <input {...fieldProps('assignee')} maxLength={limits.assignee} placeholder="Optional name" />{fieldError('assignee')}</label>
            {form.status !== 'Done' && <label>Due date <input type="date" {...fieldProps('dueDate')} />{fieldError('dueDate')}</label>}
            <label>Your name <input {...fieldProps('actor')} maxLength={40} required autoComplete="name" placeholder="Name to record in the issue history" />{fieldError('actor')}</label>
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
