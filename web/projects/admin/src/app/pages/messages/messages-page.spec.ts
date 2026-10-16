import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Me, Role } from '../../auth/auth.models';
import { SessionService } from '../../auth/session.service';
import { verifyAccessibility } from '../../testing/axe';
import { MessageList, MessageSummary } from './messages.models';
import { MessagesPage } from './messages-page';

async function wait(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 3; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    await fixture.whenStable();
  }
}

function simulateScreen(wide: boolean) {
  vi.stubGlobal('matchMedia', () => ({
    matches: wide,
    media: '(min-width: 64rem)',
    addEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

function summary(id: string, name: string, remains: Partial<MessageSummary> = {}): MessageSummary {
  return {
    id,
    name,
    profile: 'PARENT_OR_STUDENT',
    status: 'READ',
    receivedAt: '2026-10-12T10:24:00Z',
    preview: 'Bonjour, les cours de vacances sont-ils ouverts ?',
    ...remains,
  };
}

const LIST: MessageList = {
  items: [
    summary('a', 'Mariem S.', { status: 'NEW' }),
    summary('b', 'Oumar D.', { status: 'NEW', profile: 'FUTURE_VOLUNTEER' }),
    summary('c', 'Aïcha K.', { profile: 'DONOR' }),
    summary('d', 'Entreprise Étoile', { status: 'HANDLED', profile: 'COMPANY' }),
  ],
  page: 0,
  size: 20,
  total: 4,
  counts: { all: 4, unread: 2, handled: 1 },
  recipientConfigured: true,
  recipient: 'copie@exemple.test',
  copyFailures: 0,
};

describe('MessagesPage (liste des messages)', () => {
  let http: HttpTestingController;

  async function open(role: Role = 'ADMIN', wide = false, list: MessageList = LIST) {
    simulateScreen(wide);
    await TestBed.configureTestingModule({
      imports: [MessagesPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SessionService).user.set({
      id: 'u1',
      name: 'Salou Camara',
      initials: 'SC',
      role,
      hasPassword: true,
    } satisfies Me);
    const fixture = TestBed.createComponent(MessagesPage);
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne((r) => r.url === '/api/admin/messages').flush(list);
    await wait(fixture);
    return fixture;
  }

  const root = (f: ComponentFixture<unknown>) => f.nativeElement as HTMLElement;
  const names = (f: ComponentFixture<unknown>) =>
    Array.from(root(f).querySelectorAll('[data-name]')).map((e) => e.textContent!.trim());

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('liste les messages du plus récent au plus ancien, les nouveaux en gras avec leur pastille (US2.1)', async () => {
    const f = await open();
    expect(names(f)).toEqual(['Mariem S.', 'Oumar D.', 'Aïcha K.', 'Entreprise Étoile']);
    const first = root(f).querySelector('#message-a')!;
    expect(first.textContent).toContain('Nouveau');
    expect(first.querySelector('[data-name]')!.className).toContain('font-bold');
    expect(root(f).querySelector('#message-c')!.textContent).not.toContain('Nouveau');
    expect(root(f).querySelector('#message-d')!.textContent).toContain('Traité');
    expect(root(f).querySelector('#message-b')!.textContent).toContain('Futur bénévole');
  });

  it('chaque ligne mène au détail du message', async () => {
    const f = await open();
    expect(root(f).querySelector('#message-a')!.getAttribute('href')).toBe('/messages/a');
  });

  it('affiche les filtres avec leurs effectifs et applique « Non lus » (US4.1)', async () => {
    const f = await open();
    const labels = Array.from(root(f).querySelectorAll('[role=group] button')).map((b) =>
      b.textContent!.trim(),
    );
    expect(labels).toEqual(['Tous (4)', 'Non lus (2)', 'Traités (1)']);
    expect(root(f).querySelector('#messages-filter-all')!.getAttribute('aria-pressed')).toBe(
      'true',
    );

    (root(f).querySelector('#messages-filter-unread') as HTMLButtonElement).click();
    await wait(f);
    const call = http.expectOne((r) => r.url === '/api/admin/messages');
    expect(call.request.params.get('status')).toBe('UNREAD');
    expect(call.request.params.get('page')).toBe('0');
    call.flush({ ...LIST, items: LIST.items.slice(0, 2), total: 2 });
    await wait(f);

    expect(names(f)).toEqual(['Mariem S.', 'Oumar D.']);
    expect(root(f).querySelector('#messages-filter-unread')!.getAttribute('aria-pressed')).toBe(
      'true',
    );
  });

  it('cherche après une courte pause de frappe (US4.2)', async () => {
    const f = await open();
    const search = root(f).querySelector('#messages-search') as HTMLInputElement;
    search.value = 'étoile';
    search.dispatchEvent(new Event('input'));
    await wait(f);
    http.expectNone((r) => r.url === '/api/admin/messages');

    await new Promise((resolve) => setTimeout(resolve, 300));
    await wait(f);
    const call = http.expectOne((r) => r.url === '/api/admin/messages');
    expect(call.request.params.get('q')).toBe('étoile');
    call.flush({ ...LIST, items: [LIST.items[3]], total: 1 });
    await wait(f);
    expect(names(f)).toEqual(['Entreprise Étoile']);
  });

  it('le bouton « Export CSV » n’existe que pour un administrateur, avec le filtre courant (US4.3, US4.4)', async () => {
    const admin = await open('ADMIN');
    const link = root(admin).querySelector<HTMLAnchorElement>('#messages-export')!;
    expect(link.getAttribute('href')).toBe('/api/admin/messages/export.csv');
    expect(link.hasAttribute('download')).toBe(true);
    TestBed.resetTestingModule();
    http.verify();

    const editor = await open('EDITOR');
    expect(root(editor).querySelector('#messages-export')).toBeNull();
  });

  it('rappelle l’adresse qui reçoit les copies', async () => {
    const f = await open();
    expect(root(f).querySelector('#messages-recipient')!.textContent).toContain(
      'Chaque message est aussi envoyé à copie@exemple.test',
    );
    expect(root(f).querySelector('#messages-no-recipient')).toBeNull();
  });

  it('signale l’adresse de réception absente et les copies non envoyées (FR-017)', async () => {
    const f = await open('ADMIN', false, {
      ...LIST,
      recipientConfigured: false,
      recipient: null,
      copyFailures: 2,
    });
    expect(root(f).querySelector('#messages-recipient')).toBeNull();
    expect(root(f).querySelector('#messages-no-recipient')!.textContent).toContain(
      'Aucune adresse de réception',
    );
    expect(root(f).querySelector('#messages-no-recipient a')!.getAttribute('href')).toBe(
      '/settings',
    );
    expect(root(f).querySelector('#messages-copy-failures')!.textContent).toContain(
      '2 messages sans copie e-mail',
    );
  });

  it('un éditeur ne reçoit pas le lien vers les paramètres', async () => {
    const f = await open('EDITOR', false, { ...LIST, recipientConfigured: false, recipient: null });
    expect(root(f).querySelector('#messages-no-recipient')).not.toBeNull();
    expect(root(f).querySelector('#messages-no-recipient a')).toBeNull();
  });

  it('affiche un état vide explicite', async () => {
    const f = await open('ADMIN', false, {
      ...LIST,
      items: [],
      total: 0,
      counts: { all: 0, unread: 0, handled: 0 },
    });
    expect(root(f).querySelector('#messages-empty')!.textContent).toContain(
      'Aucun message pour le moment.',
    );
  });

  it('pagine une liste longue', async () => {
    const f = await open('ADMIN', false, { ...LIST, total: 45 });
    expect(root(f).textContent).toContain('Page 1 sur 3');
    (root(f).querySelector('#messages-next') as HTMLButtonElement).click();
    await wait(f);
    const call = http.expectOne((r) => r.url === '/api/admin/messages');
    expect(call.request.params.get('page')).toBe('1');
    call.flush({ ...LIST, page: 1, total: 45 });
    await wait(f);
    expect(root(f).textContent).toContain('Page 2 sur 3');
    expect((root(f).querySelector('#messages-previous') as HTMLButtonElement).disabled).toBe(false);
  });

  it('sur ordinateur, invite à choisir un message', async () => {
    const f = await open('ADMIN', true);
    expect(root(f).querySelector('#messages-choose')!.textContent).toContain(
      'Choisissez un message',
    );
  });

  it('est accessible, au téléphone et sur ordinateur', async () => {
    await verifyAccessibility(root(await open()));
    TestBed.resetTestingModule();
    http.verify();
    await verifyAccessibility(root(await open('ADMIN', true)));
  });
});
