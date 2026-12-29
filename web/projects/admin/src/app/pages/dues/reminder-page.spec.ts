import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { DueReminderDraft, currentFiscalYear } from './dues.models';
import { dueOverview } from './dues.testing';
import { ReminderPage } from './reminder-page';

describe('ReminderPage (SPEC 014.3)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<ReminderPage>;
  const year = currentFiscalYear();
  const url = (id: string) => `/api/admin/dues/${id}/${year}/reminder`;

  function draft(partial: Partial<DueReminderDraft> = {}): DueReminderDraft {
    return {
      language: 'FR',
      texts: { FR: 'Bonjour & merci', AR: 'مرحبا' },
      whatsappNumber: '22222334455',
      lastRemindedAt: null,
      missingPaymentNumbers: [],
      ...partial,
    };
  }

  async function open(member?: string, overview = dueOverview(), wide = false, members?: string) {
    vi.stubGlobal('matchMedia', () => ({
      matches: wide,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    await TestBed.configureTestingModule({
      imports: [ReminderPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ReminderPage);
    fixture.componentRef.setInput('member', member);
    fixture.componentRef.setInput('members', members);
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/admin/dues').flush(overview);
    await wait(fixture);
  }

  async function answer(id: string, partial: Partial<DueReminderDraft> = {}) {
    http.expectOne(url(id)).flush(draft(partial));
    await wait(fixture);
  }

  const root = () => fixture.nativeElement as HTMLElement;
  const text = () => root().querySelector<HTMLTextAreaElement>('#reminder-text')!;
  const boxes = () => [...root().querySelectorAll<HTMLInputElement>('input[type=checkbox]')];

  async function click(selector: string) {
    root().querySelector<HTMLElement>(selector)!.click();
    await wait(fixture);
  }

  async function write(value: string) {
    text().value = value;
    text().dispatchEvent(new Event('input'));
    await wait(fixture);
  }

  function popup() {
    const opened = { location: { href: '' }, opener: {}, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(opened as unknown as Window);
    return opened;
  }

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('US1-1 : message dans la langue préférée, modifiable, chaque langue gardant son texte', async () => {
    await open('m1');
    await answer('m1', { language: 'AR', missingPaymentNumbers: ['BANKILY'] });
    expect(root().querySelector('#reminder-member')!.textContent).toContain('Aminetou');
    expect(root().querySelector('#reminder-last')!.textContent).toContain('jamais');
    expect(root().querySelector('#reminder-missing')!.textContent).toContain('[À CONFIRMER]');
    expect(text().value).toBe('مرحبا');
    expect(text().getAttribute('dir')).toBe('rtl');
    expect(text().getAttribute('lang')).toBe('ar');
    await verifyAccessibility(root());

    await write('مرحبا بك');
    await click('#reminder-language-FR');
    expect(text().value).toBe('Bonjour & merci');
    expect(text().getAttribute('dir')).toBe('ltr');
    await click('#reminder-language-AR');
    expect(text().value).toBe('مرحبا بك');
  }, 20_000);

  it('US1-2 : note la relance, puis ouvre WhatsApp avec le texte modifié', async () => {
    await open('m1');
    await answer('m1');
    await write('Salut & à bientôt');
    const opened = popup();
    await click('#reminder-open');
    expect(opened.location.href).toBe('');
    const request = http.expectOne({ method: 'POST', url: `${url('m1')}s` });
    // Le texte n'est pas transmis à l'API.
    expect(request.request.body).toEqual({ language: 'FR' });
    request.flush({ remindedAt: '2026-12-25T10:00:00Z' });
    await wait(fixture);
    expect(opened.location.href).toBe(
      `https://wa.me/22222334455?text=${encodeURIComponent('Salut & à bientôt')}`,
    );
    expect(root().querySelector('#reminder-last')!.textContent).toContain('25 déc. 2026');
    expect(root().querySelector('[role=status]')!.textContent).toContain(
      'Message prêt dans WhatsApp pour',
    );
  });

  it('refusée par l’API : la fenêtre se referme, le texte reste', async () => {
    await open('m1');
    await answer('m1');
    await write('Mon texte');
    const opened = popup();
    await click('#reminder-open');
    http
      .expectOne(`${url('m1')}s`)
      .flush({ detail: 'Ce membre ne doit rien' }, { status: 409, statusText: 'Conflict' });
    await wait(fixture);
    expect(opened.close).toHaveBeenCalled();
    expect(opened.location.href).toBe('');
    expect(root().querySelector('[role=alert]')!.textContent).toContain('ne doit rien');
    expect(text().value).toBe('Mon texte');
  });

  it('fenêtre bloquée par le navigateur : rien n’est noté', async () => {
    await open('m1');
    await answer('m1');
    vi.spyOn(window, 'open').mockReturnValue(null);
    await click('#reminder-open');
    http.expectNone(`${url('m1')}s`);
    expect(root().querySelector('[role=alert]')!.textContent).toContain('rien n’a été noté');
  });

  it('message illisible : l’erreur s’affiche et WhatsApp reste inactif', async () => {
    await open('m1');
    http.expectOne(url('m1')).flush(null, { status: 500, statusText: 'x' });
    await wait(fixture);
    expect(root().querySelector('[role=alert] p')).not.toBeNull();
    expect(root().querySelector<HTMLButtonElement>('#reminder-open')!.disabled).toBe(true);
  });

  it('indique qu’aucun membre n’est en retard', async () => {
    await open(undefined, dueOverview({ lines: [] }));
    expect(root().textContent).toContain('Aucun membre en retard pour cet exercice.');
    expect(root().querySelector('#reminder-open')).toBeNull();
  });

  it('un membre coché plus haut dans la liste est proposé ensuite', async () => {
    await open('m2', dueOverview(), true);
    await answer('m2');
    boxes()[0].click();
    await wait(fixture);
    await click('#reminder-next');
    await answer('m1');
    expect(root().querySelector('#reminder-member')!.textContent).toContain('Aminetou');
  });

  it('refuse un message vide sans rien ouvrir', async () => {
    await open('m1');
    await answer('m1');
    await write('  ');
    popup();
    await click('#reminder-open');
    expect(window.open).not.toHaveBeenCalled();
    expect(root().querySelector('#reminder-text-error')).not.toBeNull();
    expect(document.activeElement).toBe(text());
  });

  it('US1-3 : plusieurs membres, l’un après l’autre', async () => {
    await open('m1', dueOverview(), true);
    await answer('m1');
    expect(boxes().map((b) => b.checked)).toEqual([true, false]);
    const next = () => root().querySelector('#reminder-next')!;
    const progress = () => root().querySelector('#reminder-progress')!.textContent;
    expect(next().getAttribute('aria-disabled')).toBe('true');
    boxes()[1].click();
    await wait(fixture);
    expect(progress()).toContain('0 sur 2');

    // Ouvrir WhatsApp : « Préparé », l'avancement augmente et le suivant s'affiche.
    popup();
    await click('#reminder-open');
    http.expectOne(`/api/admin/dues/m1/${year}/reminders`).flush({
      remindedAt: '2026-12-25T10:00:00Z',
    });
    await wait(fixture);
    await answer('m2');
    expect(progress()).toContain('1 sur 2');
    expect(root().textContent).toContain('Préparé');
    expect(document.activeElement).toBe(root().querySelector('#reminder-member'));
    expect(root().querySelector('[role=status]')!.textContent).toContain('Message prêt');
    // Plus d'autre membre à préparer : « Passer au suivant » est grisé.
    expect(next().getAttribute('aria-disabled')).toBe('true');
  });

  it('US1-2 : « Passer au suivant » ne note rien ; « Tout cocher » prend les membres joignables', async () => {
    await open('m1', dueOverview(), true);
    await answer('m1');
    await click('#reminder-all');
    expect(boxes().map((b) => b.checked)).toEqual([true, true]);
    await click('#reminder-next');
    await answer('m2');
    expect(root().textContent).not.toContain('Préparé');
    await click('#reminder-all');
    expect(boxes().map((b) => b.checked)).toEqual([false, false]);
  });

  it('reprend la sélection faite dans une liste', async () => {
    await open(undefined, dueOverview(), false, 'm2');
    await answer('m2');
    expect(boxes().map((b) => b.checked)).toEqual([false, true]);
  });

  it('sans membre demandé, sélectionne tous les membres joignables', async () => {
    const overview = dueOverview();
    overview.lines[0].phone = null;
    await open(undefined, overview);
    await answer('m2');
    expect(boxes().map((b) => [b.checked, b.disabled])).toEqual([
      [false, true],
      [true, false],
    ]);
    expect(root().textContent).toContain('sans téléphone');
  });

  it('explique qu’un membre à jour n’a rien à relancer', async () => {
    await open('m3');
    expect(root().querySelector('[role=alert]')!.textContent).toContain('ne doit rien');
    expect(root().querySelector('#reminder-open')).toBeNull();
  });
});
