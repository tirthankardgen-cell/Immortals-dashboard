export async function staffRequest<T>(
  url: string,
  body?: unknown,
  method = body === undefined ? 'GET' : 'POST',
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(url, {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    signal,
    ...(body === undefined
      ? {}
      : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error || 'The request could not be completed.');
    throw Object.assign(error, { code: result.code, status: response.status });
  }
  return result as T;
}
export function friendly(error: unknown) {
  return error instanceof Error ? error.message : 'Please try again.';
}
