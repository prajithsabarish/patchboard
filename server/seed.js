import { openDatabase } from './db.js';

const examples = [
  ['Add keyboard shortcuts to the command menu', 'Show shortcuts next to actions and update the help panel.', 'Low', 'To do', 'Morgan Lee'],
  ['Update empty state for archived projects', 'Give users a clear way to return to their active projects.', 'Medium', 'Done', 'Avery Chen'],
  ['Invoice PDF cuts off long customer names', 'Allow customer names to wrap in the invoice header.', 'High', 'To do', 'Jordan Kim'],
  ['Tighten spacing in the account settings', 'Align the billing and profile sections at tablet widths.', 'Low', 'Done', 'Riley Park'],
  ['Improve loading feedback on project switch', 'Keep the sidebar visible while board data is loading.', 'Medium', 'In progress', 'Avery Chen'],
  ['Document the webhook retry policy', 'Explain retry intervals and how to inspect delivery attempts.', 'Medium', 'To do', 'Morgan Lee'],
  ['Add filters to the activity feed', 'Let users narrow activity by author or event type.', 'Medium', 'In progress', 'Riley Park'],
  ['Fix login redirect on expired sessions', 'Return users to their original page after signing in again.', 'High', 'To do', 'Jordan Kim'],
];

const { client, issues } = await openDatabase();
try {
  const now = Date.now();
  const result = await issues.bulkWrite(examples.map(([title, description, priority, status, assignee], index) => {
    const date = new Date(now - (examples.length - index) * 86400000);
    return {
      updateOne: {
        filter: { seedKey: 'example-' + index },
        update: { $setOnInsert: {
          seedKey: 'example-' + index, title, description, priority, status, assignee,
          createdAt: date, updatedAt: date,
        } },
        upsert: true,
      },
    };
  }));
  console.log('Added ' + result.upsertedCount + ' sample issues.');
} finally {
  await client.close();
}
