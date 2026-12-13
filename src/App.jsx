import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarDays, Circle, CircleCheck, CircleDot, Plus, Search, SlidersHorizontal, Workflow } from 'lucide-react';
import { priorities, statuses } from '../shared/issues.js';
import { requestIssues } from './api.js';
import { IssueDialog } from './IssueDialog.jsx';

const statusStyles = ['todo', 'progress', 'done'];
const statusIcons = [Circle, CircleDot, CircleCheck];
const stageDetails = [
  'Capture what needs attention, set its priority, and assign an owner before starting.',
  'Work on the issue and use its description to keep the next action clear.',
  'Review resolved issues here. Move an issue back if it needs more work.',
];
const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const dueDateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });

function localCalendarDay() {
  const now = new Date();
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
}

function IssueCard({ issue, today, onOpen, onDetails }) {
  const initials = issue.assignee.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  const days = (Date.parse(issue.dueDate) - today) / 86400000;
  const near = issue.status !== 'Done' && days <= 3;
  let dueLabel = 'Due';
  if (near) dueLabel = days < 0 ? 'Overdue' : days === 0 ? 'Due today' : 'Due soon';
  return (
    <article className={'issue-card' + (near ? days < 0 ? ' overdue' : ' due-near' : '')}>
      <div className="card-top">
        <span className={'priority ' + issue.priority.toLowerCase()}>{issue.priority}</span>
        <button type="button" className="details-button" aria-label={'Details for ' + issue.title} onClick={() => onDetails(issue)}>Details</button>
      </div>
      <button type="button" className="issue-title" aria-label={'Edit ' + issue.title} onClick={() => onOpen(issue)}>{issue.title}</button>
      {issue.description && <span className="issue-description">{issue.description}</span>}
      {issue.status !== 'Done' && issue.dueDate && <span className="issue-due"><CalendarDays size={14} />{dueLabel} <time dateTime={issue.dueDate}>{dueDateFormat.format(new Date(issue.dueDate))}</time></span>}
      <span className="card-footer">
        <span className="owner">{initials && <span className="avatar">{initials}</span>}<span>{issue.assignee || 'Unassigned'}</span></span>
        <time dateTime={issue.createdAt}>{dateFormat.format(new Date(issue.createdAt))}</time>
      </span>
    </article>
  );
}

export function App() {
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState('');
  const [stage, setStage] = useState(0);
  const [dialog, setDialog] = useState(null);
  const [announcement, setAnnouncement] = useState('');
  const [today, setToday] = useState(localCalendarDay);

  useEffect(() => {
    const timer = setInterval(() => setToday(localCalendarDay()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    requestIssues('', { signal: controller.signal })
      .then(setIssues)
      .catch(error => {
        if (!controller.signal.aborted) setError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reload]);

  function retry() {
    setLoading(true);
    setError('');
    setReload(current => current + 1);
  }

  async function saveIssue(data, id) {
    const saved = await requestIssues(id ? '/' + id : '', {
      method: id ? 'PUT' : 'POST', body: JSON.stringify(data),
    });
    setIssues(current => id ? current.map(issue => issue._id === id ? saved : issue) : [saved, ...current]);
    setStage(statuses.indexOf(saved.status));
    setAnnouncement((id ? 'Issue saved in ' : 'Issue created in ') + saved.status + '.');
  }

  async function deleteIssue(id) {
    await requestIssues('/' + id, { method: 'DELETE' });
    setIssues(current => current.filter(issue => issue._id !== id));
    setAnnouncement('Issue deleted.');
  }

  const query = search.trim().toLowerCase();
  const visible = issues.filter(issue =>
    (!priority || issue.priority === priority) &&
    [issue.title, issue.description, issue.assignee].some(text => text.toLowerCase().includes(query))
  );
  const counts = statuses.map(status => issues.filter(issue => issue.status === status).length);
  const share = count => issues.length ? count / issues.length * 100 : 0;
  const completion = Math.round(share(counts[2]));
  const openIssue = issue => { setAnnouncement(''); setDialog({ issue }); };
  const openDetails = issue => setDialog({ issue, showDetails: true });
  const newIssue = (initialStatus = 'To do') => { setAnnouncement(''); setDialog({ initialStatus }); };

  return (
    <>
      <header className="site-header">
        <div className="shell header-inner">
          <div className="brand"><span className="brand-mark"><Workflow size={21} /></span>Patchboard</div>
          <button className="button primary" type="button" onClick={() => newIssue()} disabled={loading || Boolean(error)}><Plus size={18} /> New issue</button>
        </div>
      </header>
      <main className="shell">
        <section className="overview" aria-labelledby="page-title">
          <div><h1 id="page-title">Issue workflow</h1><p>Report an issue, assign an owner, and follow it through to resolution.</p></div>
          {!loading && !error && <div className="summary">
            <div className="summary-top"><strong>Overall completion</strong><span>{counts[2]} of {issues.length} resolved</span></div>
            <strong className="completion-value">{completion}%</strong>
            <progress value={completion} max="100" aria-label="Overall completion">{completion}%</progress>
          </div>}
        </section>
        <div className="sr-only" role="status">{announcement}</div>
        {loading && <p className="notice" role="status">Loading issues…</p>}
        {error && <div className="notice error" role="alert">{error} <button className="button" type="button" onClick={retry}>Retry</button></div>}
        {!loading && !error && (
          <>
            <nav className="stage-nav" aria-label="Workflow stages">
              {statuses.map((status, index) => {
                const StatusIcon = statusIcons[index];
                return <button key={status} className={'stage-button ' + statusStyles[index]} type="button" aria-current={stage === index ? 'step' : undefined} onClick={() => setStage(index)}>
                  <span className="stage-name"><StatusIcon size={17} />{status}</span>
                  <span className="stage-share">{counts[index]} {counts[index] === 1 ? 'issue' : 'issues'} · {Math.round(share(counts[index]))}% of total</span>
                  {(query || priority) && <span className="stage-share">{visible.filter(issue => issue.status === status).length} matching</span>}
                </button>;
              })}
            </nav>
            <div className="toolbar">
              <div className="slide-controls">
                <button className="button" type="button" aria-label="Previous stage" disabled={stage === 0} onClick={() => setStage(stage - 1)}><ArrowLeft size={18} /></button>
                <span aria-live="polite">{stage + 1} of {statuses.length} · {statuses[stage]}</span>
                <button className="button" type="button" aria-label="Next stage" disabled={stage === statuses.length - 1} onClick={() => setStage(stage + 1)}><ArrowRight size={18} /></button>
              </div>
              <div className="filters">
                <label className="search-field"><Search size={17} /><input type="search" aria-label="Search issues" placeholder="Search issues…" value={search} onChange={event => setSearch(event.target.value)} /></label>
                <label className="filter-field"><SlidersHorizontal size={16} /><select aria-label="Filter by priority" value={priority} onChange={event => setPriority(event.target.value)}><option value="">All priorities</option>{priorities.map(value => <option key={value}>{value}</option>)}</select></label>
              </div>
            </div>
            <div className="slide-window">
              <div className="slide-track" style={{ transform: 'translateX(-' + stage * 100 + '%)' }}>
              {statuses.map((status, index) => {
                const StatusIcon = statusIcons[index];
                const group = visible.filter(issue => issue.status === status);
                return (
                  <section className={'lane ' + statusStyles[index]} key={status} aria-label={status} inert={stage !== index} aria-hidden={stage !== index}>
                    <div className="lane-header"><StatusIcon size={18} /><h2>{status}</h2><span className="count">{group.length}</span>
                      <button className="button stage-add" type="button" aria-label={'Add issue to ' + status} onClick={() => newIssue(status)}><Plus size={16} /> Add issue</button>
                    </div>
                    <p className="stage-detail">{stageDetails[index]}</p>
                    <div className="lane-issues">{group.length ? group.map(issue => <IssueCard key={issue._id} issue={issue} today={today} onOpen={openIssue} onDetails={openDetails} />) : <p className="empty">{query || priority ? 'No matching issues' : 'No issues yet'}</p>}</div>
                  </section>
                );
              })}
              </div>
            </div>
          </>
        )}
      </main>
      {dialog && <IssueDialog {...dialog} onClose={() => setDialog(null)} onSave={saveIssue} onDelete={deleteIssue} />}
    </>
  );
}
