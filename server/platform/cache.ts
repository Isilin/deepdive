import { createMiddleware } from 'hono/factory';

/** Per-user data: never cached (successful responses). */
const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  Pragma: 'no-cache',
};

const setOnSuccess = (headers: Record<string, string>) =>
  createMiddleware(async (c, next) => {
    await next();
    if (c.res.ok) {
      for (const [name, value] of Object.entries(headers)) {
        c.res.headers.set(name, value);
      }
    }
  });

export const noStore = setOnSuccess(NO_STORE_HEADERS);
