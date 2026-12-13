import express from 'express';
import { ObjectId } from 'mongodb';
import { validateIssue } from '../shared/issues.js';

export function createApp(issues, { staticDir } = {}) {
  const app = express();
  app.disable('x-powered-by');
  const api = express.Router();
  api.use(express.json({ limit: '16kb' }));

  api.param('id', (req, res, next, id) => {
    if (!/^[a-f0-9]{24}$/i.test(id)) {
      return res.status(400).json({ message: 'Invalid issue ID.' });
    }
    req.issueId = new ObjectId(id);
    next();
  });

  function validate(req, res, next) {
    const { value, errors } = validateIssue(req.body);
    if (Object.keys(errors).length) {
      return res.status(400).json({ message: 'Check the issue fields.', errors });
    }
    req.issue = value;
    next();
  }

  function missing(res) {
    return res.status(404).json({ message: 'Issue not found.' });
  }

  api.get('/issues', async (_req, res) => {
    res.json(await issues.find({}, { projection: { seedKey: 0 } })
      .sort({ createdAt: -1, _id: -1 }).toArray());
  });

  api.post('/issues', validate, async (req, res) => {
    const now = new Date();
    const actor = req.body.actor?.trim() || 'Unknown';
    const issue = {
      ...req.issue, createdAt: now, updatedAt: now,
      history: [{ kind: 'created', at: now, actor, values: req.issue }],
    };
    const { insertedId } = await issues.insertOne(issue);
    res.location('/api/issues/' + insertedId).status(201).json({ ...issue, _id: insertedId });
  });

  api.get('/issues/:id', async (req, res) => {
    const issue = await issues.findOne({ _id: req.issueId }, { projection: { seedKey: 0 } });
    if (!issue) return missing(res);
    res.json(issue);
  });

  api.put('/issues/:id', validate, async (req, res) => {
    const at = new Date();
    const actor = req.body.actor?.trim() || 'Unknown';
    const previous = Object.fromEntries(Object.keys(req.issue).map(field => [
      field, { $ifNull: ['$' + field, ''] },
    ]));
    const issue = await issues.findOneAndUpdate(
      { _id: req.issueId },
      [{ $set: {
        ...Object.fromEntries(Object.entries(req.issue).map(([field, value]) => [field, { $literal: value }])),
        updatedAt: at,
        history: { $concatArrays: [
          { $ifNull: ['$history', []] },
          { $cond: [
            { $ne: [previous, { $literal: req.issue }] },
            [{ kind: 'updated', at, actor: { $literal: actor }, previous, values: { $literal: req.issue } }],
            [],
          ] },
        ] },
      } }],
      { returnDocument: 'after', projection: { seedKey: 0 } },
    );
    if (!issue) return missing(res);
    res.json(issue);
  });

  api.delete('/issues/:id', async (req, res) => {
    const result = await issues.deleteOne({ _id: req.issueId });
    if (!result.deletedCount) return missing(res);
    res.status(204).end();
  });

  api.use((_req, res) => res.status(404).json({ message: 'API route not found.' }));
  app.use('/api', api);
  if (staticDir) app.use(express.static(staticDir));
  app.use((error, _req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.type === 'entity.parse.failed') {
      return res.status(400).json({ message: 'Invalid JSON body.' });
    }
    if (error.type === 'entity.too.large') {
      return res.status(413).json({ message: 'Request body is too large.' });
    }
    console.error('Request failed:', error.name);
    const unavailable = ['MongoServerSelectionError', 'MongoNetworkError'].includes(error.name);
    res.status(unavailable ? 503 : 500).json({
      message: unavailable ? 'Database temporarily unavailable.' : 'Unexpected server error.',
    });
  });
  return app;
}
