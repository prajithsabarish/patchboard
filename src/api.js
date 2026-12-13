export async function requestIssues(path = '', options = {}) {
  const response = await fetch('/api/issues' + path, {
    ...options,
    headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
  });
  if (response.status === 204) return;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const error = new Error(data?.message || 'Could not reach the issue service.');
    error.fields = data?.errors;
    throw error;
  }
  return data;
}
