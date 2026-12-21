// Test-only stand-in for `#api/client`: records every call and answers from `handlers`.
export const calls = [];
export const handlers = {};
const call = (method) => (path, init) => {
  calls.push({ method, path, init });
  // A call nobody planned for (for example a background refetch) stays pending, so the screen
  // keeps its seeded data instead of showing an error.
  const handler = handlers[`${method} ${path}`];
  return handler ? handler(init) : new Promise(() => {});
};
export const api = { GET: call("GET"), POST: call("POST"), DELETE: call("DELETE") };
