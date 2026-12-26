export const calls = [];
export const handlers = {};
const call = (method) => async (path, init) => {
  calls.push({ method, path, init });
  const handler = handlers[method];
  if (!handler) throw new Error(`Unexpected ${method} ${path}`);
  return handler(init);
};
export const api = { GET: call("GET"), POST: call("POST") };
