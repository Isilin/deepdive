import {
  expect,
  test,
  type APIRequestContext,
  type Browser,
  type Page,
} from '@playwright/test';

import { accept, keepSheet, signInAsNewPlayer } from './session';

const heading = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name, exact: true });

const joinAsAnother = async (browser: Browser, request: APIRequestContext) => {
  const context = await browser.newContext();
  const player = await signInAsNewPlayer(context, request);
  return { page: await context.newPage(), player };
};

const panel = (page: Page, name: string) =>
  page.getByRole('region', { name, exact: true });
/** A phone shows its journal at the end of the page. */
const journal = (page: Page) => page.getByRole('log', { name: 'Journal' });

const expectNoOverflow = async (page: Page) =>
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    ),
  ).toBeLessThanOrEqual(0);

const load = async (page: Page, name: string, place: string) => {
  const catalogue = page.getByRole('region', { name: 'Catalogue' });
  await catalogue.getByLabel('Chercher un programme').fill(name);
  // Kept by the server: a launch takes what it holds at that moment.
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === 'PUT' &&
      response.url().includes('/programs/'),
  );
  await catalogue
    .getByRole('button', { name: `${place} ${name}`, exact: true })
    .click();
  expect((await saved).ok()).toBe(true);
};

test('a dive is lived by its operator and a diver', async ({
  page,
  context,
  request,
  browser,
}) => {
  test.slow();
  const operator = await signInAsNewPlayer(context, request);
  const diver = await joinAsAnother(browser, request);
  const witness = await joinAsAnother(browser, request);
  const persona = `Raie ${diver.player.dreadcastId}`;
  await keepSheet(page, 'Tour', 'Opérateur');
  await keepSheet(diver.page, persona, 'Éclaireur');

  await page.goto('/plongees/nouvelle');
  await page.getByLabel('Nom', { exact: true }).fill('Descente');
  await page.getByRole('button', { name: 'Créer la plongée' }).click();
  await expect(heading(page, 'Descente')).toBeVisible();
  const diveUrl = page.url();
  const invitations = page.getByRole('list', { name: 'Invitations' });
  for (const guest of [diver, witness]) {
    const { name } = guest.player;
    await page.getByLabel('Inviter un plongeur').fill(name);
    await page.getByRole('option', { name }).click();
    await expect(invitations.getByText(name)).toBeVisible();
    await accept(guest.page, 'Descente');
  }
  // Not yet: personas are for the dive itself.
  await expect(page.getByText(persona)).toHaveCount(0);

  await diver.page.goto(diveUrl);
  await diver.page
    .getByRole('link', { name: 'Choisir les programmes' })
    .click();
  await load(diver.page, 'Neon Edge', 'Embarquer');
  await load(diver.page, 'WHOOSH !', 'Embarquer');
  await load(diver.page, 'Raven', 'Stocker');
  await diver.page.getByRole('link', { name: 'Retour à la plongée' }).click();
  // Only those who run the dive launch it.
  await expect(
    diver.page.getByRole('button', { name: 'Lancer la plongée' }),
  ).toHaveCount(0);

  await page.getByRole('button', { name: 'Lancer la plongée' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Lancer' })
    .click();
  await expect(page.getByRole('timer')).toHaveText(/^00:0\d$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // The diver's page follows, on their own panel.
  const own = panel(diver.page, persona);
  await expect(own).toBeVisible({ timeout: 10_000 });
  await expect(
    diver.page.getByRole('button', { name: 'Mon panneau' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    diver.page.getByRole('button', { name: 'Organiser' }),
  ).toHaveCount(0);
  await expect(own.getByText(/^Reste 1$/)).toBeVisible();
  await expectNoOverflow(diver.page);

  // The operator knows the persona and the player; the others, the player.
  const theirs = panel(page, persona);
  await expect(theirs.getByText(diver.player.name)).toBeVisible();
  await witness.page.goto(diveUrl);
  await witness.page.getByRole('button', { name: 'Équipe' }).click();
  await expect(panel(witness.page, diver.player.name)).toBeVisible();
  await expect(witness.page.getByText(persona)).toHaveCount(0);
  await witness.page.context().close();

  // Each sees what the other does.
  await own.getByRole('switch', { name: /Neon Edge/ }).click();
  await expect(own.getByText('Dépassé de 1').first()).toBeVisible();
  await expect(theirs.getByRole('switch', { name: /Neon Edge/ })).toBeChecked();
  await own
    .getByRole('button', { name: 'Activer WHOOSH ! avec 3 CPU' })
    .click();
  await expect(theirs.getByText('5 sur 1')).toBeVisible();
  // Said at the top of the page too, whatever is read below.
  await expect(
    page.getByText(/^CPU (\+4|dépassé : )/).filter({ visible: true }),
  ).toHaveCount(1);
  // Read on the tab, behind the game; beside the clock, it leads to the panel.
  await expect(page).toHaveTitle(new RegExp(`^CPU \\+4\u00A0: ${persona} · `));
  const alert = page.getByRole('button', { name: `CPU +4, voir ${persona}` });
  if (await alert.isVisible()) {
    await alert.click();
    await expect(theirs).toBeFocused();
  }
  await page.getByRole('button', { name: `Retirer 1 PV à ${persona}` }).click();
  await page.getByRole('button', { name: `Retirer 1 PV à ${persona}` }).click();
  await expect(own.getByText('1 / 3 PV')).toBeVisible();
  await expect(
    journal(diver.page).getByText(
      `${diver.player.name} tombe à 1 PV, noté par ${operator.name}`,
    ),
  ).toBeVisible();

  // By the keyboard, where there is one: on the panel chosen last.
  const off = page.getByRole('button', {
    name: 'Désactiver les raccourcis clavier',
  });
  if (await off.isVisible()) {
    await theirs.getByRole('heading', { name: persona }).click();
    await expect(page.getByText(`Au clavier, pour ${persona}`)).toBeVisible();
    const first = theirs.getByRole('switch').first();
    const wasOn = await first.isChecked();
    await page.keyboard.press('1');
    await expect(first).toBeChecked({ checked: !wasOn });
    await page.keyboard.press('1');
    await expect(first).toBeChecked({ checked: wasOn });
    await page.keyboard.press('s');
    await expect(own.getByText('2 / 3 PV')).toBeVisible();
    await page.keyboard.press('b');
    await expect(own.getByText('1 / 3 PV')).toBeVisible();
    // Nothing by mistake once it is off, nor in a dialog.
    await off.click();
    await page.keyboard.press('b');
    await expect(
      page.getByText('Raccourcis clavier désactivés.'),
    ).toBeVisible();
    await expect(theirs.getByText('1 / 3 PV')).toBeVisible();
  }

  // Only the operator swaps; the active program stops.
  await expect(
    diver.page.getByRole('button', { name: /^Échanger/ }),
  ).toHaveCount(0);
  await page
    .getByRole('button', { name: `Échanger Raven pour ${persona}` })
    .click();
  await expectNoOverflow(page);
  await page.getByRole('menuitem', { name: /À la place de Neon Edge/ }).click();
  await expect(own.getByRole('switch', { name: /Raven/ })).not.toBeChecked();
  await expect(own.getByRole('switch', { name: /Neon Edge/ })).toHaveCount(0);
  await expect(
    journal(page).getByText(
      `${operator.name} échange Neon Edge contre Raven pour ${persona} (${diver.player.name})`,
    ),
  ).toBeVisible();

  // The other view, kept when the page is reloaded.
  await diver.page.getByRole('button', { name: 'Équipe' }).click();
  await diver.page.reload();
  await expect(
    diver.page.getByRole('button', { name: 'Équipe' }),
  ).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Organiser' }).click();
  await page
    .getByRole('menuitem', { name: 'Revenir à la préparation' })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Revenir à la préparation' })
    .click();
  await expect(
    page.getByRole('button', { name: 'Lancer la plongée' }),
  ).toBeVisible();
  // Everyone is back to the preparation, with the loadout of before.
  await expect(diver.page.getByRole('timer')).toHaveCount(0);
  await expect(
    diver.page.getByRole('button', { name: 'Embarquer Raven' }),
  ).toBeVisible();
  await diver.page.context().close();
});

test('what was forgotten is corrected during the dive', async ({
  page,
  context,
  request,
  browser,
}) => {
  test.slow();
  const operator = await signInAsNewPlayer(context, request);
  const late = await joinAsAnother(browser, request);
  const persona = `Orque ${late.player.dreadcastId}`;
  await keepSheet(page, 'Tour', 'Opérateur');
  await keepSheet(late.page, persona, 'Éclaireur');
  await page.goto('/plongees/nouvelle');
  await page.getByLabel('Nom', { exact: true }).fill('Oublis');
  await page.getByRole('button', { name: 'Créer la plongée' }).click();
  await page.getByRole('button', { name: 'Lancer la plongée' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Lancer' }).click();
  await expect(page.getByRole('timer')).toBeVisible();
  const diveUrl = page.url();

  // Someone comes late, under both names.
  await page.getByRole('button', { name: 'Organiser' }).click();
  await page.getByRole('menuitem', { name: 'Équipe et postes' }).click();
  await dialog.getByLabel('Inviter un plongeur').fill(late.player.name);
  await page.getByRole('option', { name: late.player.name }).click();
  await expect(dialog.getByText('En attente', { exact: true })).toBeVisible();
  await accept(late.page, 'Oublis');
  await expect(
    dialog.getByRole('button', {
      name: `Retirer ${late.player.name} de l’équipe`,
    }),
  ).toBeVisible();
  await expectNoOverflow(page);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  const theirs = panel(page, persona);
  await expect(theirs.getByText(late.player.name)).toBeVisible();

  // They add to what is stored; the operator, to the implant too.
  await late.page.goto(diveUrl);
  const own = panel(late.page, persona);
  await own.getByRole('button', { name: 'Corriger mon chargement' }).click();
  const loadout = late.page.getByRole('dialog');
  await expect(
    loadout.getByRole('button', { name: /^Stocker/ }),
  ).not.toHaveCount(0);
  await expect(loadout.getByRole('button', { name: /^Embarquer/ })).toHaveCount(
    0,
  );
  await load(late.page, 'Raven', 'Stocker');
  await expectNoOverflow(late.page);
  await late.page.keyboard.press('Escape');
  await expect(own.getByText('Raven')).toBeVisible();
  await theirs
    .getByRole('button', { name: `Corriger le chargement d’${persona}` })
    .click();
  await load(page, 'Neon Edge', 'Embarquer');
  await dialog.getByRole('button', { name: 'Retirer Raven' }).first().click();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(own.getByRole('switch', { name: /Neon Edge/ })).toBeVisible();
  await expect(own.getByText('Raven')).toHaveCount(0);
  await expect(
    journal(page).getByText(
      `${operator.name} retire Raven du chargement d’${persona} (${late.player.name})`,
    ),
  ).toBeVisible();

  // A slip is undone, and the program runs again.
  await theirs.getByRole('switch', { name: /Neon Edge/ }).click();
  await expect(own.getByRole('switch', { name: /Neon Edge/ })).toBeChecked();
  await theirs
    .getByRole('button', { name: `Corriger le chargement d’${persona}` })
    .click();
  await dialog
    .getByRole('button', { name: 'Couper et retirer Neon Edge' })
    .first()
    .click();
  await expect(
    dialog.getByRole('status').filter({
      hasText: 'Neon Edge est retiré et coupé.',
    }),
  ).toBeVisible();
  await expect(own.getByRole('switch', { name: /Neon Edge/ })).toHaveCount(0);
  await dialog
    .getByRole('button', { name: 'Annuler le retrait de Neon Edge' })
    .click();
  await expect(own.getByRole('switch', { name: /Neon Edge/ })).toBeChecked();
  await expectNoOverflow(page);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);

  // Its sheet opens beside the dive; the name stays the switch.
  await own.getByRole('link', { name: 'Fiche de Neon Edge' }).click();
  await expect(
    late.page.getByRole('dialog', { name: 'Neon Edge' }),
  ).toBeVisible();
  // The clock stays in sight.
  await expect(
    // On a phone the sheet is modal: the clock is seen, not reached.
    late.page.locator('[role="timer"]').filter({ visible: true }),
  ).toBeInViewport({ ratio: 1 });
  await late.page.goBack();
  await expect(late.page.getByRole('dialog')).toHaveCount(0);

  // The clock was started late.
  await page.getByRole('button', { name: 'Organiser' }).click();
  await page
    .getByRole('menuitem', { name: 'Corriger l’heure de début' })
    .click();
  const earlier = await page.evaluate(() => {
    const date = new Date(Date.now() - 2 * 3_600_000);
    return [date.getHours(), date.getMinutes()]
      .map((part) => String(part).padStart(2, '0'))
      .join(':');
  });
  await dialog.getByLabel('Début de la plongée').fill(earlier);
  await expect(dialog.getByText(/^0?2:0\d:\d\d$/)).toBeVisible();
  await expectNoOverflow(page);
  await dialog.getByRole('button', { name: 'Corriger' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(late.page.getByRole('timer')).toHaveText(/^0?2:0\d:\d\d$/);

  // And goes: the journal remembers.
  await page.getByRole('button', { name: 'Organiser' }).click();
  await page.getByRole('menuitem', { name: 'Équipe et postes' }).click();
  await dialog
    .getByRole('button', { name: `Retirer ${late.player.name} de l’équipe` })
    .click();
  const removal = page.getByRole('dialog', {
    name: `Retirer ${late.player.name} de la plongée ?`,
  });
  await removal.getByRole('button', { name: 'Retirer', exact: true }).click();
  await expect(removal).toHaveCount(0);
  await expect(
    dialog.getByRole('button', {
      name: `Retirer ${late.player.name} de l’équipe`,
    }),
  ).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(theirs).toHaveCount(0);
  await expect(
    journal(page).getByText(
      `${operator.name} retire ${late.player.name} de l’équipe`,
    ),
  ).toBeVisible();
  await expect(late.page.getByRole('timer')).toHaveCount(0);
  await late.page.context().close();
});

test('a lost connection keeps the state and stops the orders', async ({
  page,
  context,
  request,
}) => {
  const { name } = await signInAsNewPlayer(context, request);
  await page.goto('/plongees/nouvelle');
  await page.getByLabel('Nom', { exact: true }).fill('Coupure');
  await page.getByRole('button', { name: 'Créer la plongée' }).click();
  await page.getByRole('button', { name: 'Lancer la plongée' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Lancer' })
    .click();
  const wound = page.getByRole('button', { name: `Retirer 1 PV à ${name}` });
  await wound.click();
  await expect(panel(page, name).getByText('2 / 3 PV')).toBeVisible();
  await expect(journal(page).getByText(/tombe à 2 PV/)).toBeVisible();

  // The briefing is corrected over the dive, which stays there.
  await page.getByRole('button', { name: 'Organiser' }).click();
  await page.getByRole('menuitem', { name: 'Modifier le briefing' }).click();
  const briefing = page.getByRole('dialog', { name: 'Objectif et briefing' });
  await briefing.getByLabel(/^Briefing/).fill('Repli au sud.');
  await briefing.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(briefing).toHaveCount(0);
  await expect(page.getByRole('timer')).toBeVisible();

  await context.setOffline(true);
  await expect(page.getByText('Connexion perdue.')).toBeVisible();
  await expect(panel(page, name).getByText('2 / 3 PV')).toBeVisible();
  await expect(wound).toBeDisabled();
  await expectNoOverflow(page);
  // The clock goes on: the dive does too.
  const before = await page.getByRole('timer').textContent();
  await expect(page.getByRole('timer')).not.toHaveText(before ?? '');

  await context.setOffline(false);
  await expect(page.getByText('Connexion perdue.')).toHaveCount(0);
  await wound.click();
  await expect(journal(page).getByText(/tombe à 1 PV/)).toBeVisible();
});

test('a refused order is undone, and said', async ({
  page,
  context,
  request,
}) => {
  const { name } = await signInAsNewPlayer(context, request);
  await page.goto('/plongees/nouvelle');
  await page.getByLabel('Nom', { exact: true }).fill('Refus');
  await page.getByRole('button', { name: 'Créer la plongée' }).click();
  await page.getByRole('button', { name: 'Lancer la plongée' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Lancer' })
    .click();
  await page.route('**/live/members/*/pv', (route) => route.abort());
  await page.getByRole('button', { name: `Retirer 1 PV à ${name}` }).click();
  await expect(page.getByRole('alert')).toContainText('n’a pas abouti');
  await expect(panel(page, name).getByText('3 / 3 PV')).toBeVisible();

  // The dive is under way in the list, whatever its date.
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'En cours' })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Refus/ })).toContainText(
    'Lancée à',
  );
});

test('a phone on its side leaves the room to the dive', async ({
  page,
  context,
  request,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'Laid out for a phone only');
  await signInAsNewPlayer(context, request);
  await page.goto('/plongees/nouvelle');
  await page
    .getByLabel('Nom', { exact: true })
    .fill('Une plongée au nom bien trop long pour tenir sur une seule ligne');
  await page.getByRole('button', { name: 'Créer la plongée' }).click();
  await page.getByRole('button', { name: 'Lancer la plongée' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Lancer' })
    .click();
  await expect(page.getByRole('timer')).toBeVisible();

  await page.setViewportSize({ width: 844, height: 390 });
  await expectNoOverflow(page);
  const header = await page.locator('main header').boundingBox();
  expect(header?.height).toBeLessThan(64);
  const wound = page.getByRole('button', { name: /^Retirer 1 PV/ });
  await expect(wound).toBeInViewport({ ratio: 1 });
  expect((await wound.boundingBox())?.height).toBe(44);
});

test('a phone keeps the commands under the thumb, and stays awake', async ({
  page,
  context,
  request,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'Laid out for a phone only');
  await page.addInitScript(() => {
    const asked: string[] = [];
    Object.assign(window, { asked });
    Object.defineProperty(navigator, 'wakeLock', {
      value: {
        request: (type: string) => {
          asked.push(type);
          return Promise.resolve({
            release: () => {
              asked.push('released');
              return Promise.resolve();
            },
          });
        },
      },
    });
  });
  const locks = () =>
    page.evaluate(() => (window as unknown as { asked: string[] }).asked);
  const { name } = await signInAsNewPlayer(context, request);
  await page.goto('/plongees/nouvelle');
  await page.getByLabel('Nom', { exact: true }).fill('Pouce');
  await page.getByRole('button', { name: 'Créer la plongée' }).click();
  await page.getByRole('button', { name: 'Lancer la plongée' }).click();
  const dialog = page.getByRole('dialog');
  // The dialog stands on the bottom of the screen.
  await expect
    .poll(async () => {
      const box = await dialog.boundingBox();
      return box && Math.round(box.y + box.height);
    })
    .toBe(page.viewportSize()?.height);
  expect(await locks()).toEqual([]);
  await dialog.getByRole('button', { name: 'Lancer' }).click();
  await expect(page.getByRole('timer')).toBeVisible();
  await expect.poll(locks).toContain('screen');

  // Short enough for a single diver to scroll.
  await page.setViewportSize({ width: 390, height: 560 });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.getByRole('button', { name: 'Clôturer' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Organiser' })).toBeInViewport({
    ratio: 1,
  });
  // One's own wounds are noted from there, whatever is read.
  await page.getByRole('button', { name: 'Mon panneau' }).click();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const wound = page.getByRole('button', { name: `Retirer 1 PV à ${name}` });
  await expect(wound).toHaveCount(1);
  await expect(wound).toBeInViewport({ ratio: 1 });
  await wound.click();
  await expect(panel(page, name).getByText('2 / 3 PV')).toBeVisible();

  const team = page.getByRole('button', { name: 'Équipe', exact: true });
  await expect(team).toBeInViewport({ ratio: 1 });
  await team.click();
  await page
    .getByRole('list', { name: 'État de l’équipe' })
    .getByRole('button', { name })
    .click();
  await expect(panel(page, name)).toBeFocused();
  await expect(
    panel(page, name).getByRole('heading', { level: 2 }),
  ).toBeInViewport({ ratio: 1 });

  // From one end to the other, the keyboard never goes behind the bars.
  const isHidden = () =>
    page.evaluate(() => {
      const element = document.activeElement;
      if (!element?.closest('main') || element.matches('main')) {
        return false;
      }
      const { left, top, width, height } = element.getBoundingClientRect();
      const over = document.elementFromPoint(
        left + width / 2,
        top + height / 2,
      );
      return !over || !(element.contains(over) || over.contains(element));
    });
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let stop = 0; stop < 15; stop++) {
      await page.keyboard.press(key);
      expect(await isHidden()).toBe(false);
    }
  }

  await page.getByRole('link', { name: 'Programmes', exact: true }).click();
  await expect(heading(page, 'Programmes')).toBeVisible();
  expect((await locks()).at(-1)).toBe('released');
});
