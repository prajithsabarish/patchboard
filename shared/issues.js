export const statuses = ['To do', 'In progress', 'Done'];
export const priorities = ['Low', 'Medium', 'High'];
export const limits = { title: 100, description: 1000, assignee: 40 };

export function validateIssue(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { errors: { form: 'Provide an issue object.' } };
  }

  const errors = {};
  const value = {};
  for (const [field, max] of Object.entries(limits)) {
    if (typeof input[field] !== 'string') {
      errors[field] = 'Enter a text value.';
      continue;
    }
    const text = input[field].trim();
    if (field === 'title' && !text) errors[field] = 'Enter a title.';
    else if (text.length > max) errors[field] = 'Use at most ' + max + ' characters.';
    else value[field] = text;
  }

  for (const [field, choices] of [['status', statuses], ['priority', priorities]]) {
    if (choices.includes(input[field])) value[field] = input[field];
    else errors[field] = 'Choose a valid ' + field + '.';
  }
  const dueDate = input.dueDate ?? '';
  const date = typeof dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dueDate)
    ? new Date(dueDate + 'T00:00:00Z') : null;
  if (value.status === 'Done' || dueDate === '' || (date && !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === dueDate)) {
    value.dueDate = value.status === 'Done' ? '' : dueDate;
  } else {
    errors.dueDate = 'Enter a valid due date.';
  }
  if (input.actor !== undefined && (typeof input.actor !== 'string' || input.actor.trim().length > 40)) {
    errors.actor = 'Enter a name of at most 40 characters.';
  }
  return { value, errors };
}
