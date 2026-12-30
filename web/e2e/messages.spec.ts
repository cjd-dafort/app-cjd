import { APIRequestContext, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  SITE_URL,
  cleanAccounts,
  expectNoHorizontalScroll,
  ipFake,
  readSetting,
  resetMessages,
  signIn,
  verifyAccessibility,
  waitForMail,
  writeSetting,
} from './support';

/**
 * SPEC 009 — Formulaire de contact et messagerie, en format mobile ET desktop : un visiteur écrit sur `/ar` puis `/fr`
 * (erreurs, « Merci »), la copie arrive par e-mail, l'équipe traite le message (Nouveau → Lu → Traité, note, réponse
 * WhatsApp ou e-mail), un administrateur exporte et supprime. Pile de développement requise.
 */
const RECIPIENT = 'e2e-copie@exemple.test';
let recipientBefore: string | null;

test.beforeAll(() => {
  recipientBefore = readSetting('messages_recipient_email');
  writeSetting('messages_recipient_email', RECIPIENT);
});

test.afterAll(() => {
  resetMessages();
  writeSetting('messages_recipient_email', recipientBefore);
  cleanAccounts();
});

const isDesktop = () => test.info().project.name === 'desktop';

/** Ouvre un message : la ligne du tableau sur ordinateur, la carte au téléphone. */
async function openMessage(page: Page, name: string): Promise<void> {
  await page
    .getByRole(isDesktop() ? 'button' : 'link', { name: isDesktop() ? name : new RegExp(name) })
    .first()
    .click();
}

/** Dépose un message par l'API publique, comme le ferait le site (adresse IP fictive propre à l'appel). */
async function deposit(
  request: APIRequestContext,
  name: string,
  contact: string,
  language: 'FR' | 'AR' = 'FR',
): Promise<void> {
  const response = await request.post('/api/public/messages', {
    headers: { 'X-Forwarded-For': ipFake() },
    data: {
      name,
      contact,
      profile: 'DONOR',
      text: `Bonjour, voici le message de ${name} pour le club.`,
      language,
    },
  });
  expect(response.status()).toBe(201);
}

test('un visiteur écrit sur /ar, les erreurs sont sous les champs, la copie arrive par e-mail', async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const unique = randomUUID().slice(0, 6);
  const name = `E2E Visiteur ${unique}`;
  await page.context().setExtraHTTPHeaders({ 'X-Forwarded-For': ipFake() });

  await page.goto(`${SITE_URL}/ar#contact`);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  const form = page.locator('#contact-form form');
  await expect(form).toBeVisible();
  await expectNoHorizontalScroll(page, 'formulaire /ar');
  await verifyAccessibility(page, 'formulaire de contact /ar');

  // Champs vides : une erreur sous chaque champ, le focus sur le premier, rien n'est envoyé.
  // Page hydratée d'abord : avant, l'envoi part sans JavaScript (repli prévu, testé à part) et recharge la page.
  await page.waitForLoadState('networkidle');
  await form.locator('button[type="submit"]').click();
  await expect(page.locator('#cf-name-error')).toBeVisible();
  await expect(page.locator('#cf-contact-error')).toBeVisible();
  await expect(page.locator('#cf-text-error')).toBeVisible();
  await expect(page.locator('#cf-name')).toBeFocused();
  await verifyAccessibility(page, 'formulaire /ar avec erreurs');

  // Contact invalide : refusé côté champ.
  await page.locator('#cf-name').fill(name);
  await page.locator('#cf-contact').fill('pas un contact');
  await page.locator('#cf-text').fill('رسالة من الزائر: هل الدروس مفتوحة للجميع؟');
  await form.locator('button[type="submit"]').click();
  await expect(page.locator('#cf-contact-error')).toBeVisible();
  await expect(page.locator('#cf-contact')).toBeFocused();

  // Envoi valide (téléphone) : « Merci » en arabe.
  await page.locator('#cf-contact').fill('22 33 44 55');
  await page.locator('#cf-profile').selectOption('FUTURE_VOLUNTEER');
  await form.locator('button[type="submit"]').click();
  const thanks = page.getByTestId('contact-thanks');
  await expect(thanks).toBeVisible();
  await expect(thanks).toContainText('شكرًا، تم إرسال رسالتك.');
  await expectNoHorizontalScroll(page, '« Merci » /ar');
  await verifyAccessibility(page, '« Merci » /ar');

  // La copie arrive avec un lien vers le backoffice et un lien WhatsApp prérempli (SC-002, SC-003).
  const copy = await waitForMail(request, RECIPIENT, name);
  expect(copy.subject).toContain(name);
  expect(copy.text).toMatch(/\/messages\/[0-9a-f-]{36}/);
  expect(copy.text).toContain('https://wa.me/22222334455?text=');
  expect(copy.text).toContain('arabe');
});

test('un visiteur écrit sur /fr, avec un e-mail, et peut renvoyer un autre message', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const name = `E2E Francophone ${randomUUID().slice(0, 6)}`;
  await page.context().setExtraHTTPHeaders({ 'X-Forwarded-For': ipFake() });
  await page.goto(`${SITE_URL}/fr#contact`);
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByTestId('contact-privacy')).toContainText('12 mois');

  await page.locator('#cf-name').fill(name);
  await page.locator('#cf-contact').fill('francophone@exemple.test');
  await page.locator('#cf-text').fill('Bonjour, avez-vous des places pour les cours de vacances ?');
  await expect(page.getByTestId('contact-counter')).toContainText('/ 2000');
  await page.locator('#contact-form button[type="submit"]').click();

  await expect(page.getByTestId('contact-thanks')).toContainText(
    'Merci, votre message est envoyé.',
  );
  await expect(page.getByTestId('contact-thanks')).toContainText('[DÉLAI À CONFIRMER]');
  await verifyAccessibility(page, '« Merci » /fr');
  await waitForMail(request, RECIPIENT, name);

  await page.getByRole('button', { name: 'Envoyer un autre message' }).click();
  await expect(page.locator('#cf-name')).toHaveValue('');
});

test('au téléphone, un éditeur traite un message : Nouveau, Lu, WhatsApp, note, Traité', async ({
  page,
  request,
}) => {
  test.skip(isDesktop(), 'parcours du téléphone');
  test.setTimeout(180_000);
  const name = `E2E Parent ${randomUUID().slice(0, 6)}`;
  await deposit(request, name, '22 33 44 55', 'AR');
  await signIn(page, request, 'EDITOR');

  await page.goto('/admin/messages');
  await expect(page.getByRole('heading', { name: 'Messages', level: 1 })).toBeVisible();
  await expectNoHorizontalScroll(page, 'liste des messages');
  const row = page.locator('#messages-search ~ *, ul').locator('a', { hasText: name }).first();
  await expect(row).toBeVisible();
  await expect(row).toContainText('Nouveau');
  await expect(page.locator('nav:visible a', { hasText: 'Messages' }).first()).toContainText(/\d/);
  await expect(page.locator('#messages-export')).toHaveCount(0); // l'export est réservé aux administrateurs

  // Filtre « Non lus » puis recherche sans accent ni casse.
  await page.locator('#messages-filter-unread').click();
  await expect(row).toBeVisible();
  await page.locator('#messages-search').fill(name.toLowerCase());
  await expect(row).toBeVisible();
  await page.locator('#messages-search').fill('introuvable-e2e');
  await expect(page.locator('#messages-empty')).toBeVisible();
  await page.locator('#messages-search').fill('');
  await page.locator('#messages-filter-all').click();

  // Ouverture : le message devient « Lu » ; réponse WhatsApp dans la langue du message.
  await row.click();
  await expect(page.locator('#message-title')).toContainText(name);
  await expect(page.locator('#message-received')).toContainText('version arabe du site');
  await expect(page.locator('#message-contact')).toContainText('+22222334455');
  const whatsapp = page.locator('#message-reply-whatsapp');
  await expect(whatsapp).toHaveAttribute('href', /^https:\/\/wa\.me\/22222334455\?text=/);
  expect(decodeURIComponent((await whatsapp.getAttribute('href')) ?? '')).toContain('مرحبا');
  await expect(page.locator('#message-reply-mail')).toHaveCount(0);
  await expect(page.locator('#message-delete-mobile')).toHaveCount(0);
  await expectNoHorizontalScroll(page, 'détail d’un message');
  await verifyAccessibility(page, 'détail d’un message');

  // Note interne.
  await page.locator('#message-note').fill('Rappelée le 30/09, inscription transmise.');
  await page.locator('#message-note-save').click();
  await expect(page.getByText('Note enregistrée.')).toBeVisible();

  // « Marquer comme traité », puis annuler, puis traiter.
  const handled = page.locator('#message-handled-mobile');
  await handled.click();
  await expect(handled).toHaveText('Traité · annuler');
  await handled.click();
  await expect(handled).toHaveText('Marquer comme traité');
  await handled.click();
  await expect(handled).toHaveText('Traité · annuler');

  // Retour à la liste : le message est « Traité » et n'est plus dans « Non lus ».
  await page.locator('#message-back').click();
  await expect(page.locator('#messages-heading')).toBeVisible();
  await page.locator('#messages-filter-handled').click();
  await expect(page.locator('a', { hasText: name }).first()).toContainText('Traité');
  await page.locator('#messages-filter-unread').click();
  await expect(page.locator('a', { hasText: name })).toHaveCount(0);
});

test('sans JavaScript, le formulaire s’envoie quand même, sans aucun cookie', async ({
  browser,
  request,
}) => {
  const name = `E2E Sans script ${randomUUID().slice(0, 6)}`;
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: isDesktop() ? 1440 : 390, height: 844 },
    // Sans JavaScript, l'émulation mobile de Chromium (« isMobile » hérité du projet) ignore la balise viewport : la
    // page est dézoomée et le clic de Playwright vise à côté du bouton. La largeur de 390 px suffit ici.
    isMobile: false,
    hasTouch: false,
    extraHTTPHeaders: { 'X-Forwarded-For': ipFake() },
  });
  const page = await context.newPage();
  await page.goto(`${SITE_URL}/fr`);
  await page.locator('#cf-name').fill(name);
  await page.locator('#cf-contact').fill('sans-script@exemple.test');
  await page.locator('#cf-text').fill('Bonjour, ce message est envoyé sans JavaScript.');
  // Envoi natif au clavier (bouton ciblé, Entrée) : sans JavaScript, le clic de Playwright au téléphone tombait sur une
  // section voisine pendant le défilement (décalage horizontal de 36 px relevé en CI, à étudier) et réessayait sans fin.
  await page.locator('#contact-form button[type="submit"]').focus();
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(/\/fr\?contact=sent/);
  await expect(page.getByTestId('contact-thanks')).toContainText(
    'Merci, votre message est envoyé.',
  );
  await waitForMail(request, RECIPIENT, name);
  // Aucun cookie déposé par le site ni par l'envoi (FR-015, SC-005).
  expect(await context.cookies()).toEqual([]);
  await context.close();
});

test('un message dont le contact est un e-mail se répond par e-mail', async ({ page, request }) => {
  const name = `E2E Partenaire ${randomUUID().slice(0, 6)}`;
  await deposit(request, name, 'partenaire@exemple.test', 'FR');
  await signIn(page, request, 'EDITOR');

  await page.goto('/admin/messages');
  await openMessage(page, name);

  const mail = page.locator('#message-reply-mail');
  await expect(mail).toHaveAttribute('href', /^mailto:partenaire@exemple\.test\?subject=/);
  expect(decodeURIComponent((await mail.getAttribute('href')) ?? '')).toContain('Bonjour');
  await expect(page.locator('#message-reply-whatsapp')).toHaveCount(0);
});

test('au téléphone, un administrateur exporte en CSV puis supprime après confirmation', async ({
  page,
  request,
}) => {
  test.skip(isDesktop(), 'parcours du téléphone');
  test.setTimeout(180_000);
  const name = `E2E Donateur ${randomUUID().slice(0, 6)}`;
  await deposit(request, name, 'donateur@exemple.test');
  await signIn(page, request, 'ADMIN');

  await page.goto('/admin/messages');
  await expect(page.locator('a', { hasText: name }).first()).toBeVisible();

  // Export CSV du filtre courant.
  const download = page.waitForEvent('download');
  await page.locator('#messages-export').click();
  const file = await (await download).path();
  const csv = readFileSync(file);
  expect(csv.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
  const text = csv.toString('utf-8');
  expect(text).toContain(name);
  expect(text.split('\r\n')[0]).toContain('Reçu le;Nom;Profil');

  // Suppression : annuler ne supprime rien ; confirmer supprime définitivement.
  await page.locator('a', { hasText: name }).first().click();
  const remove = page.locator('#message-delete-mobile');
  await remove.click();
  await expect(page.locator('#message-delete-confirm')).toBeVisible();
  await verifyAccessibility(page, 'confirmation de suppression');
  // SPEC 027, US2 : la touche Entrée par réflexe ne supprime rien.
  await expect(page.locator('#message-delete-cancel')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#message-delete-confirm')).toBeHidden();
  await expect(page.locator('#message-title')).toContainText(name);

  await remove.click();
  await page.locator('#message-delete-confirm').click();
  await expect(page).toHaveURL(/\/admin\/messages$/);
  await expect(page.locator('a', { hasText: name })).toHaveCount(0);
});

test('sur ordinateur, un éditeur traite un message dans la fiche, avec annulation', async ({
  page,
  request,
}) => {
  test.skip(!isDesktop(), 'parcours de l’ordinateur');
  test.setTimeout(180_000);
  const name = `E2E Parent ${randomUUID().slice(0, 6)}`;
  await deposit(request, name, '22 33 44 55', 'AR');
  await signIn(page, request, 'EDITOR');

  await page.goto('/admin/messages');
  await expect(page.getByRole('heading', { name: 'Messages', level: 1 })).toBeVisible();
  await expect(page.locator('#messages-subtitle')).toContainText(`copie envoyée à ${RECIPIENT}`);
  await page.getByRole('searchbox', { name: 'Rechercher' }).fill(name.toLowerCase());
  const row = page.locator('tbody tr', { hasText: name });
  await expect(row).toContainText('Non lu');
  await expect(page.getByRole('button', { name: 'Exporter' })).toHaveCount(0);
  await expectNoHorizontalScroll(page, 'tableau des messages');
  await verifyAccessibility(page, 'tableau des messages');

  await openMessage(page, name);
  await expect(page.locator('#message-status')).toHaveText('À traiter');
  await expect(page.locator('#message-reply-whatsapp')).toHaveAttribute('href', /wa\.me/);
  await expect(page.locator('#message-delete')).toHaveCount(0);
  await verifyAccessibility(page, 'fiche d’un message');

  await page.locator('#message-note').fill('Rappelée le 30/09.');
  await page.getByRole('button', { name: 'Fermer le détail' }).click();
  await expect(page.getByText('Des modifications ne sont pas enregistrées.')).toBeVisible();
  await page.locator('#unsaved-stay').click();
  await page.locator('#message-note-save').click();
  await expect(page.getByText('Note enregistrée')).toBeVisible();

  await page.locator('#message-handled').click();
  await expect(page.locator('#message-status')).toHaveText('Traité');
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(page.locator('#message-status')).toHaveText('À traiter');

  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/admin\/messages$/);
});

test('sur ordinateur, un administrateur traite, exporte et supprime une sélection', async ({
  page,
  request,
}) => {
  test.skip(!isDesktop(), 'parcours de l’ordinateur');
  test.setTimeout(180_000);
  const prefix = `E2E Lot ${randomUUID().slice(0, 6)}`;
  await deposit(request, `${prefix} un`, 'un@exemple.test');
  await deposit(request, `${prefix} deux`, 'deux@exemple.test');
  await signIn(page, request, 'ADMIN');

  await page.goto('/admin/messages');
  await page.getByRole('searchbox', { name: 'Rechercher' }).fill(prefix);
  // La recherche doit être appliquée avant de cocher : la liste entière contient déjà ces deux lignes.
  const rows = page.locator('tbody tr');
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({ hasText: prefix })).toHaveCount(2);

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter' }).click();
  await page.getByRole('button', { name: 'Excel (.xlsx)' }).click();
  expect((await download).suggestedFilename()).toBe('messages.xlsx');

  await page.getByLabel('Tout sélectionner sur cette page').check();
  await page.getByRole('button', { name: 'Marquer traités' }).click();
  await expect(page.getByText('2 messages traités')).toBeVisible();
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(rows.filter({ hasText: 'Non lu' })).toHaveCount(2);

  await page.getByLabel('Tout sélectionner sur cette page').check();
  await page.getByRole('button', { name: 'Supprimer' }).click();
  await expect(page.getByText('2 messages supprimés')).toBeVisible();
  await expect(rows).toHaveCount(0);
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(rows).toHaveCount(2);
});
