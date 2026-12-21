import { createElement } from "react";
export const calls = [];
export const pushed = [];
export const handlers = {
  GET: async () => ({ data: { items: [], nextCursor: null, canManage: true } }),
  POST: async () => ({ error: { status: 500 } }),
  PUT: async () => ({ error: { status: 500 } }),
};
export const api = {
  GET: async (path, options) => {
    calls.push({ method: "GET", path, options });
    return handlers.GET(path, options);
  },
  POST: async (path, options) => {
    calls.push({ method: "POST", path, options });
    return handlers.POST(path, options);
  },
  PUT: async (path, options) => {
    calls.push({ method: "PUT", path, options });
    return handlers.PUT(path, options);
  },
};
export const useRouter = () => ({ push: (path) => pushed.push(path), refresh: () => {} });
export default function Link({ href, children, ...props }) {
  return createElement("a", { href, ...props }, children);
}
