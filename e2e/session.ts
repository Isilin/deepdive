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

/** On one's own sheet, which must exist. */
export const addProfile = async (
  page: Page,
  name: string,
  role: string,
  equipment = '0',
) => {
  await page.goto('/plongeurs/ma-fiche');
  await page.getByRole('link', { name: 'Ajouter un profil' }).click();
  await page.getByLabel('Nom', { exact: true }).fill(name);
  await page.getByLabel('Poste').selectOption(role);
  await page.getByLabel('Bonus d’équipement').fill(equipment);
  await page.getByRole('button', { name: 'Enregistrer le profil' }).click();
  await expect(
    page.getByRole('list', { name: 'Profils' }).getByRole('listitem', { name }),
  ).toBeVisible();
};

/** A sheet with one profile: storage 3, CPU 1. */
export const keepSheet = async (page: Page, persona: string, role: string) => {
  await page.goto('/plongeurs/ma-fiche');
  await page.getByLabel(/^Persona/).fill(persona);
  await page.getByLabel('UBA naturels').fill('150');
  await page.getByRole('button', { name: 'Enregistrer la fiche' }).click();
  await expect(page.getByText('Fiche enregistrée.')).toBeVisible();
  await addProfile(page, 'Principal', role);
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
