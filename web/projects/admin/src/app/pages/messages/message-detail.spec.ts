import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Me, Role } from '../../auth/auth.models';
import { SessionService } from '../../auth/session.service';
import { verifyAccessibility } from '../../testing/axe';
import { MessageDetail } from './message-detail';
import { MessageView } from './messages.models';
import { MessagesService } from './messages.service';

async function wait(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 3; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    await fixture.whenStable();
  }
}

const PHONE: MessageView = {
  id: 'm1',
  name: 'Mariem S.',
  contact: '+22222334455',
  contactType: 'PHONE',
  profile: 'PARENT_OR_STUDENT',
  text: 'Bonjour, les cours de vacances sont-ils ouverts aux élèves de 5AF ?\nIl faut s’inscrire où ?',
  language: 'AR',
  status: 'READ',
  receivedAt: '2026-10-12T10:24:00Z',
  handledBy: null,
  handledAt: null,
  note: null,
  noteUpdatedBy: null,
  noteUpdatedAt: null,
  copyStatus: 'SENT',
};

const EMAIL: MessageView = {
  ...PHONE,
  id: 'm2',
  name: 'Oumar D.',
  contact: 'oumar@exemple.test',
  contactType: 'EMAIL',
  language: 'FR',
};

describe('MessageDetail (détail d’un message)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<MessageDetail>;

  async function open(message: MessageView = PHONE, role: Role = 'EDITOR') {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    await TestBed.configureTestingModule({
      imports: [MessageDetail],
      providers: [
        provideRouter([{ path: 'messages', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SessionService).user.set({
      id: 'u1',
      name: 'Salou Camara',
      initials: 'SC',
      role,
      hasPassword: true,
    } satisfies Me);
    fixture = TestBed.createComponent(MessageDetail);
    fixture.componentRef.setInput('id', message.id);
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne(`/api/admin/messages/${message.id}`).flush(message);
    await wait(fixture);
    http
      .match((r) => r.url === '/api/public/settings')
      .forEach((r) => r.flush({ settings: { name: { value: 'Club des Jeunes de Dafort' } } }));
    http.match('/api/admin/counters').forEach((r) => r.flush({ unreadMessages: 0 }));
    await wait(fixture);
  }

  const root = () => fixture.nativeElement as HTMLElement;
  const q = <T extends HTMLElement>(selector: string) => root().querySelector<T>(selector)!;

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('montre le nom, le profil, la date, la langue du site, le contact et le texte (US2.2)', async () => {
    await open();
    expect(q('#message-title').textContent).toContain('Mariem S.');
    expect(root().textContent).toContain('Parent ou élève');
    expect(q('#message-received').textContent).toMatch(
      /Reçu .* à 10:24 · depuis la version arabe du site/,
    );
    expect(q('#message-contact').textContent).toContain('+22222334455');
    expect(q('#message-contact').getAttribute('dir')).toBe('ltr');
    expect(q('#message-text').textContent).toContain('cours de vacances');
    expect(root().querySelector('ui-avatar')!.textContent!.trim()).toBe('MS');
  });

  it('un téléphone se répond sur WhatsApp, dans la langue du message, et propose d’appeler (US2.3)', async () => {
    await open(PHONE);
    const whatsapp = q<HTMLAnchorElement>('#message-reply-whatsapp');
    expect(whatsapp.href).toContain('https://wa.me/22222334455?text=');
    expect(decodeURIComponent(whatsapp.href)).toContain('مرحبا Mariem S.');
    expect(decodeURIComponent(whatsapp.href)).toContain('Club des Jeunes de Dafort');
    expect(q<HTMLAnchorElement>('#message-call').getAttribute('href')).toBe('tel:+22222334455');
    expect(root().querySelector('#message-reply-mail')).toBeNull();
  });

  it('une adresse se répond par e-mail, dans la langue du message (US2.3)', async () => {
    await open(EMAIL);
    const mail = q<HTMLAnchorElement>('#message-reply-mail');
    expect(mail.getAttribute('href')).toContain('mailto:oumar@exemple.test?subject=');
    expect(decodeURIComponent(mail.getAttribute('href')!)).toContain('Bonjour Oumar D.');
    expect(root().querySelector('#message-reply-whatsapp')).toBeNull();
    expect(root().querySelector('#message-call')).toBeNull();
  });

  it('rapproche d’un mot générique tant que le nom de l’association n’est pas renseigné', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    await TestBed.configureTestingModule({
      imports: [MessageDetail],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MessageDetail);
    fixture.componentRef.setInput('id', 'm2');
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne('/api/admin/messages/m2').flush(EMAIL);
    await wait(fixture);
    http
      .match((r) => r.url === '/api/public/settings')
      .forEach((r) => r.flush({ settings: { name: { placeholder: '[NOM DE L’ASSOCIATION]' } } }));
    http.match('/api/admin/counters').forEach((r) => r.flush({ unreadMessages: 0 }));
    await wait(fixture);
    expect(
      decodeURIComponent(q<HTMLAnchorElement>('#message-reply-mail').getAttribute('href')!),
    ).toContain('merci pour votre message envoyé à le club.');
  });

  it('« Marquer comme traité » puis « Traité · annuler » (US2.4)', async () => {
    await open();
    const button = q<HTMLButtonElement>('#message-handled-mobile');
    expect(button.textContent!.trim()).toBe('Marquer comme traité');
    expect(button.getAttribute('aria-pressed')).toBe('false');
    button.click();
    await wait(fixture);
    const patch = http.expectOne({ method: 'PATCH', url: '/api/admin/messages/m1' });
    expect(patch.request.body).toEqual({ handled: true });
    patch.flush({
      ...PHONE,
      status: 'HANDLED',
      handledBy: 'Salou Camara',
      handledAt: '2026-10-12T11:00:00Z',
    });
    await wait(fixture);
    http.match('/api/admin/counters').forEach((r) => r.flush({ unreadMessages: 0 }));

    expect(q('#message-handled-mobile').textContent!.trim()).toBe('Traité · annuler');
    expect(q('#message-handled-mobile').getAttribute('aria-pressed')).toBe('true');
    expect(root().textContent).toContain('Traité par');

    q<HTMLButtonElement>('#message-handled-mobile').click();
    await wait(fixture);
    const undo = http.expectOne({ method: 'PATCH', url: '/api/admin/messages/m1' });
    expect(undo.request.body).toEqual({ handled: false });
    undo.flush(PHONE);
    await wait(fixture);
    http.match('/api/admin/counters').forEach((r) => r.flush({ unreadMessages: 0 }));
    expect(q('#message-handled-mobile').textContent!.trim()).toBe('Marquer comme traité');
  });

  it('enregistre la note interne, seulement quand elle a changé (US2.5)', async () => {
    await open();
    const save = q<HTMLButtonElement>('#message-note-save');
    expect(save.disabled).toBe(true);
    const note = q<HTMLTextAreaElement>('#message-note');
    note.value = 'Rappelée le 30/09.';
    note.dispatchEvent(new Event('input'));
    await wait(fixture);
    expect(q<HTMLButtonElement>('#message-note-save').disabled).toBe(false);
    q<HTMLButtonElement>('#message-note-save').click();
    await wait(fixture);
    const patch = http.expectOne({ method: 'PATCH', url: '/api/admin/messages/m1' });
    expect(patch.request.body).toEqual({ note: 'Rappelée le 30/09.' });
    patch.flush({
      ...PHONE,
      note: 'Rappelée le 30/09.',
      noteUpdatedBy: 'Salou Camara',
      noteUpdatedAt: '2026-10-12T11:00:00Z',
    });
    await wait(fixture);
    http.match('/api/admin/counters').forEach((r) => r.flush({ unreadMessages: 0 }));

    expect(root().textContent).toContain('Note enregistrée.');
    expect(root().textContent).toContain('Dernière modification : Salou Camara');
    expect(q<HTMLButtonElement>('#message-note-save').disabled).toBe(true);
  });

  it('refuse d’enregistrer une note de plus de 2 000 caractères', async () => {
    await open();
    const note = q<HTMLTextAreaElement>('#message-note');
    note.value = 'x'.repeat(2001);
    note.dispatchEvent(new Event('input'));
    await wait(fixture);
    expect(q<HTMLButtonElement>('#message-note-save').disabled).toBe(true);
    expect(note.getAttribute('aria-invalid')).toBe('true');
  });

  it('seul un administrateur voit « Supprimer » (US5.2)', async () => {
    await open(PHONE, 'EDITOR');
    expect(root().querySelector('#message-delete-desktop')).toBeNull();
    expect(root().querySelector('#message-delete-mobile')).toBeNull();
  });

  it('un administrateur supprime après confirmation, et revient à la liste (US5.1)', async () => {
    await open(PHONE, 'ADMIN');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    q<HTMLButtonElement>('#message-delete-desktop').click();
    await wait(fixture);
    http.expectNone({ method: 'DELETE', url: '/api/admin/messages/m1' });
    expect(root().querySelector('#message-delete-confirm')).not.toBeNull();

    q<HTMLButtonElement>('#message-delete-confirm').click();
    await wait(fixture);
    http
      .expectOne({ method: 'DELETE', url: '/api/admin/messages/m1' })
      .flush(null, { status: 204, statusText: 'No Content' });
    await wait(fixture);
    http.match('/api/admin/counters').forEach((r) => r.flush({ unreadMessages: 0 }));

    expect(navigate).toHaveBeenCalledWith(['/messages']);
  });

  it('annuler la confirmation ne supprime rien', async () => {
    await open(PHONE, 'ADMIN');
    q<HTMLButtonElement>('#message-delete-desktop').click();
    await wait(fixture);
    q<HTMLButtonElement>('#message-delete-cancel').click();
    await wait(fixture);
    http.expectNone({ method: 'DELETE', url: '/api/admin/messages/m1' });
  });

  it('signale une copie e-mail non envoyée ou non tentée (FR-017)', async () => {
    await open({ ...PHONE, copyStatus: 'FAILED' });
    expect(root().querySelector('#message-copy-failed')).not.toBeNull();
    TestBed.resetTestingModule();
    http.verify();
    await open({ ...PHONE, copyStatus: 'SKIPPED' });
    expect(root().querySelector('#message-copy-skipped')).not.toBeNull();
  });

  it('dit que le message n’existe plus quand il a été supprimé ailleurs', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    await TestBed.configureTestingModule({
      imports: [MessageDetail],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MessageDetail);
    fixture.componentRef.setInput('id', 'gone');
    fixture.detectChanges();
    await wait(fixture);
    http
      .expectOne('/api/admin/messages/gone')
      .flush({ title: 'Message introuvable' }, { status: 404, statusText: 'Not Found' });
    await wait(fixture);

    expect(q('#message-missing').textContent).toContain('n’existe plus');
    expect(root().querySelector('a[href="/messages"]')).not.toBeNull();
  });

  it('ouvrir un message prévient la liste et la pastille', async () => {
    const changes = () => TestBed.inject(MessagesService).changes();
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    await TestBed.configureTestingModule({
      imports: [MessageDetail],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MessageDetail);
    fixture.componentRef.setInput('id', 'm1');
    fixture.detectChanges();
    await wait(fixture);
    const before = changes();
    http.expectOne('/api/admin/messages/m1').flush(PHONE);
    await wait(fixture);
    http.match((r) => r.url === '/api/public/settings').forEach((r) => r.flush({ settings: {} }));
    expect(http.match('/api/admin/counters').length).toBe(1);
    expect(changes()).toBe(before + 1);
  });

  it('est accessible, au téléphone (avec la confirmation ouverte)', async () => {
    await open(PHONE, 'ADMIN');
    await verifyAccessibility(root());
    q<HTMLButtonElement>('#message-delete-desktop').click();
    await wait(fixture);
    await verifyAccessibility(root());
  });

  it('affiche l’erreur d’API sans détail technique', async () => {
    await open();
    q<HTMLButtonElement>('#message-handled-mobile').click();
    await wait(fixture);
    http
      .expectOne({ method: 'PATCH', url: '/api/admin/messages/m1' })
      .flush({}, { status: 500, statusText: 'Erreur' } satisfies Partial<HttpErrorResponse>);
    await wait(fixture);
    expect(root().textContent).toContain('Une erreur est survenue.');
  });
});
