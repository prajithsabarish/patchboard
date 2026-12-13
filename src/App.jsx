import { useEffect, useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUp, Circle, CircleCheck, CircleDot, Columns3, List, Plus, Search, SlidersHorizontal, Workflow } from 'lucide-react';
import { priorities, statuses } from '../shared/issues.js';
import { requestIssues } from './api.js';
import { IssueDialog } from './IssueDialog.jsx';

const statusStyles = ['todo', 'progress', 'done'];
const statusIcons = [Circle, CircleDot, CircleCheck];
const priorityIcons = { High: ArrowUp, Medium: ArrowRight, Low: ArrowDown };
const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

function IssueCard({ issue, onOpen }) {
  const PriorityIcon = priorityIcons[issue.priority];
  const initials = issue.assignee.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  return (
    <button className="issue-card" type="button" onClick={() => onOpen(issue)}>
      <span className={'priority ' + issue.priority.toLowerCase()}><PriorityIcon size={13} />{issue.priority}</span>
      <span className="issue-title">{issue.title}</span>
      {issue.description && <span className="issue-description">{issue.description}</span>}
      <span className="card-footer">
        <span className="owner">{initials && <span className="avatar">{initials}</span>}<span>{issue.assignee || 'Unassigned'}</span></span>
        <time dateTime={issue.createdAt}>{dateFormat.format(new Date(issue.createdAt))}</time>
      </span>
    </button>
  );
}

export function App() {
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState('');
  const [view, setView] = useState('board');
  const [dialog, setDialog] = useState(null);
  const [announcement, setAnnouncement] = useState('');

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
    setAnnouncement(id ? 'Issue updated.' : 'Issue created.');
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
  const completed = issues.filter(issue => issue.status === 'Done').length;
  const completion = issues.length ? Math.round(completed / issues.length * 100) : 0;
  const openIssue = issue => setDialog({ issue });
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
          <div><h1 id="page-title">Issue board</h1><p>Track bugs and improvements from report to resolution.</p></div>
          {!loading && !error && <div className="summary">
            <div className="summary-top"><strong>Board progress</strong><span>{completed} of {issues.length} done</span></div>
            <progress value={completion} max="100" aria-label="Board progress">{completion}%</progress>
          </div>}
        </section>
        <div className="toolbar">
          <div className="view-options" role="group" aria-label="Issue view">
            <button type="button" aria-pressed={view === 'board'} onClick={() => setView('board')}><Columns3 size={17} /> Board</button>
            <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}><List size={17} /> List</button>
          </div>
          <div className="filters">
            <label className="search-field"><Search size={17} /><input aria-label="Search issues" placeholder="Search issues…" value={search} onChange={event => setSearch(event.target.value)} /></label>
            <label className="filter-field"><SlidersHorizontal size={16} /><select aria-label="Filter by priority" value={priority} onChange={event => setPriority(event.target.value)}><option value="">All priorities</option>{priorities.map(value => <option key={value}>{value}</option>)}</select></label>
          </div>
        </div>
        <div className="sr-only" role="status">{announcement}</div>
        {loading && <p className="notice" role="status">Loading issues…</p>}
        {error && <div className="notice error" role="alert">{error} <button className="button" type="button" onClick={retry}>Retry</button></div>}
        {!loading && !error && (
          <>
            {(query || priority) && <p className="match-count" role="status">{visible.length} of {issues.length} issues</p>}
            <div className={'board ' + (view === 'list' ? 'list-view' : '')}>
              {statuses.map((status, index) => {
                const StatusIcon = statusIcons[index];
                const group = visible.filter(issue => issue.status === status);
                return (
                  <section className={'lane ' + statusStyles[index]} key={status} aria-label={status}>
                    <div className="lane-header"><StatusIcon size={18} /><h2>{status}</h2><span className="count">{group.length}</span>
                      <button className="icon-button add" type="button" aria-label={'Add issue to ' + status} onClick={() => newIssue(status)}><Plus size={18} /></button>
                    </div>
                    <div className="lane-issues">{group.length ? group.map(issue => <IssueCard key={issue._id} issue={issue} onOpen={openIssue} />) : <p className="empty">{query || priority ? 'No matching issues' : 'No issues yet'}</p>}</div>
                  </section>
                );
              })}
            </div>
          </>
        )}
      </main>
      {dialog && <IssueDialog {...dialog} onClose={() => setDialog(null)} onSave={saveIssue} onDelete={deleteIssue} />}
    </>
  );
}
