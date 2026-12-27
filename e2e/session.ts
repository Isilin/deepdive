import {
  expect,
  type APIRequestContext,
  type BrowserContext,
  type Page,
} from '@playwright/test';

const API = 'http://localhost:3101';

/** Signs the browser in as a player of its own (server/local-pglite.ts). */
export const signInAsNewPlayer = async (
  context: BrowserContext,
  request: APIRequestContext,
): Promise<{ dreadcastId: string; name: string }> => {
  const response = await request.post(`${API}/__local/accounts`);
  // Portraits of the players come from the game: not from a test.
  await context.route('https://www.dreadcast.net/**', (route) => route.abort());
  const { dreadcastId, name, token } = (await response.json()) as {
    dreadcastId: string;
    name: string;
    token: string;
  };
  await context.addCookies([
    {
      name: 'dc_session',
      value: token,
      domain: 'localhost',
      path: '/api',
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
    },
  ]);
  return { dreadcastId, name };
};

/** Answers yes to a dive, and ends on its page; or to a team. */
export const accept = async (page: Page, name: string, where = '/') => {
  await page.goto(where);
  await page.getByRole('button', { name: `Accepter ${name}` }).click();
  await (where === '/'
    ? expect(page).toHaveURL(/plongees/)
    : expect(
        page.getByRole('link', { name: new RegExp(`^${name}`) }),
      ).toBeVisible());
};
