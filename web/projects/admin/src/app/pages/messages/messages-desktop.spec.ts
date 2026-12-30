import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Role } from '../../auth/auth.models';
import { UndoToast } from '../../shared/undo-toast';
import { verifyAccessibility } from '../../testing/axe';
import { prepare } from '../board/board.testing';
import { MessagesDesktop } from './messages-desktop';
import { MessageList, MessageSummary, MessageView } from './messages.models';

const summary = (id: string, changes: Partial<MessageSummary> = {}): MessageSummary => ({
  id,
  name: `Expéditeur ${id}`,
  profile: 'DONOR',
  status: 'READ',
  receivedAt: '2026-10-12T10:24:00Z',
  preview: 'Bonjour, un message d’essai.',
  ...changes,
});

const LIST: MessageList = {
  items: [summary('a', { status: 'NEW' }), summary('b')],
  page: 0,
  size: 10,
  total: 2,
  counts: { all: 2, unread: 1, toHandle: 1, handled: 0 },
  recipientConfigured: true,
  recipient: 'copie@exemple.test',
  copyFailures: 0,
};

const view = (id: string, changes: Partial<MessageView> = {}): MessageView => ({
  id,
  name: `Expéditeur ${id}`,
  contact: '+22222334455',
  contactType: 'PHONE',
  profile: 'DONOR',
  text: 'Bonjour, un message d’essai.',
  language: 'FR',
  status: 'READ',
  receivedAt: '2026-10-12T10:24:00Z',
  handledBy: null,
  handledAt: null,
  note: null,
  noteUpdatedBy: null,
  noteUpdatedAt: null,
  copyStatus: 'SENT',
  ...changes,
});

describe('MessagesDesktop (messages sur ordinateur, SPEC 034)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<MessagesDesktop>;
  let navigate: ReturnType<typeof vi.spyOn>;

  const root = () => fixture.nativeElement as HTMLElement;
  const find = <T extends HTMLElement = HTMLElement>(selector: string) =>
    root().querySelector<T>(selector);
  const button = (text: string) =>
    [...root().querySelectorAll('button')].find((b) => b.textContent!.trim() === text);
  const toast = () => TestBed.inject(UndoToast);

  async function settle() {
    for (let i = 0; i < 5; i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      fixture.detectChanges();
      await fixture.whenStable();
    }
  }

  /** Répond à toutes les lectures de la liste encore en attente. */
  async function flushList(list: MessageList = LIST) {
    http.match((r) => r.url === '/api/admin/messages').forEach((r) => r.flush(list));
    await settle();
  }

  async function open(role: Role = 'ADMIN', list: MessageList = LIST) {
    fixture = prepare(MessagesDesktop, { role, wide: true });
    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await settle();
    await flushList(list);
  }

  /** Ouvre la fiche comme le ferait l'adresse `/messages/:id`. */
  async function openMessage(message: MessageView = view('a')) {
    fixture.componentInstance.list.open(message.id);
    await settle();
    http.expectOne(`/api/admin/messages/${message.id}`).flush(message);
    await settle();
    http.match((r) => r.url === '/api/public/settings').forEach((r: TestRequest) => r.flush({}));
    http.match('/api/admin/counters').forEach((r) => r.flush({ unreadMessages: 0 }));
    await flushList();
  }

  afterEach(() => vi.unstubAllGlobals());

  it('montre les colonnes, les onglets comptés et l’adresse des copies (SPEC 009.1)', async () => {
    await open();

    expect(find('#messages-subtitle')!.textContent).toContain('copie envoyée à copie@exemple.test');
    for (const label of ['De', 'Profil', 'Message', 'Reçu', 'Statut']) {
      expect(root().querySelector('thead')!.textContent).toContain(label);
    }
    const tabs = root().querySelector('[role="tablist"]')!.textContent!;
    for (const label of ['Tous', 'Non lus', 'À traiter', 'Traités']) {
      expect(tabs).toContain(label);
    }
    expect(root().querySelector('tbody')!.textContent).toContain('Non lu');
    await verifyAccessibility(root());
  });

  it('un clic sur un message mène à sa fiche', async () => {
    await open();

    find('#row-a')!.click();
    await settle();

    expect(navigate).toHaveBeenCalledWith(['/messages', 'a']);
  });

  it('la fiche propose les réponses du contact laissé et masque la colonne « Profil »', async () => {
    await open();
    await openMessage();

    expect(find('#message-reply-whatsapp')).not.toBeNull();
    expect(find('#message-reply-mail')).toBeNull();
    expect(find('#message-status')!.textContent).toContain('À traiter');
    expect(root().querySelector('thead')!.textContent).not.toContain('Profil');
    find('#message-reply-whatsapp')!.addEventListener('click', (e) => e.preventDefault());
    find('#message-reply-whatsapp')!.click();
    expect(toast().message()).toBe('Réponse prête dans WhatsApp : à vous de l’envoyer');
    await verifyAccessibility(root());
  });

  it('« Marquer comme traité » peut être annulé', async () => {
    await open();
    await openMessage();

    find('#message-handled')!.click();
    await settle();
    const patch = http.expectOne('/api/admin/messages/a');
    expect(patch.request.body).toEqual({ handled: true });
    patch.flush(view('a', { status: 'HANDLED' }));
    await settle();
    expect(toast().message()).toBe('Message marqué comme traité');
    expect(find('#message-handled')!.textContent).toContain('Remettre à traiter');

    toast().runUndo();
    await settle();
    const undo = http.expectOne('/api/admin/messages/a');
    expect(undo.request.body).toEqual({ handled: false });
    undo.flush(view('a'));
  });

  it('une note non enregistrée demande avant de fermer la fiche', async () => {
    await open();
    await openMessage();
    const note = find<HTMLTextAreaElement>('#message-note')!;
    note.value = 'Rappelée';
    note.dispatchEvent(new Event('input'));
    await settle();
    find('[aria-label="Fermer le détail"]')!.click();
    await settle();

    expect(find('#unsaved-warning')!.textContent).toContain(
      'Des modifications ne sont pas enregistrées.',
    );
    expect(find('#message-handled')).toBeNull();
    await verifyAccessibility(root());
    find('#unsaved-stay')!.click();
    await settle();
    expect(navigate).not.toHaveBeenCalledWith(['/messages']);
    expect(find<HTMLTextAreaElement>('#message-note')!.value).toBe('Rappelée');
    expect(find('#unsaved-warning')).toBeNull();

    find('[aria-label="Fermer le détail"]')!.click();
    await settle();
    find('#unsaved-discard')!.click();
    await settle();
    expect(navigate).toHaveBeenCalledWith(['/messages']);
  });

  it('supprime sans confirmation, avec annulation', async () => {
    await open();
    await openMessage();

    find('#message-delete')!.click();
    await settle();
    http.expectOne('/api/admin/messages/a').flush(null);
    await settle();

    expect(navigate).toHaveBeenCalledWith(['/messages']);
    await flushList({ ...LIST, items: [summary('b')], total: 1 });
    // La navigation est simulée : la liste croit la fiche encore ouverte et la cherche dans le résultat.
    http.match((r) => r.url === '/api/admin/messages/ids').forEach((r) => r.flush(['b']));
    await settle();
    expect(toast().message()).toBe('Message supprimé');
    expect(document.activeElement).not.toBe(document.body);
    toast().runUndo();
    await settle();
    expect(http.expectOne('/api/admin/messages/restorations').request.body).toEqual({ ids: ['a'] });
  });

  it('traite la sélection et rend à chacun son statut en annulant', async () => {
    await open();
    for (const box of root().querySelectorAll<HTMLInputElement>('tbody input[type=checkbox]')) {
      box.click();
      await settle();
    }

    button('Marquer traités')!.click();
    await settle();
    const put = http.expectOne('/api/admin/messages/status');
    expect(put.request.body.items).toHaveLength(2);
    put.flush({
      changed: [
        { id: 'a', status: 'NEW' },
        { id: 'b', status: 'READ' },
      ],
    });
    await settle();
    expect(toast().message()).toBe('2 messages traités');

    toast().runUndo();
    await settle();
    expect(http.expectOne('/api/admin/messages/status').request.body.items).toEqual([
      { id: 'a', status: 'NEW' },
      { id: 'b', status: 'READ' },
    ]);
  });

  it('exporte en Excel le résultat filtré', async () => {
    await open();

    void fixture.componentInstance['export']('xlsx');
    await settle();
    http.expectOne((r) => r.url === '/api/admin/messages/ids').flush(['a', 'b']);
    await settle();

    expect(http.expectOne('/api/admin/messages/export.xlsx').request.body).toEqual({
      ids: ['a', 'b'],
    });
  });

  it('un éditeur ne peut ni exporter ni supprimer', async () => {
    await open('EDITOR');
    root().querySelector<HTMLInputElement>('tbody input[type=checkbox]')!.click();
    await settle();
    expect(button('Supprimer')).toBeUndefined();
    expect(root().querySelector('ui-data-list-export')).toBeNull();

    await openMessage();
    expect(find('#message-delete')).toBeNull();
  });

  it('dit qu’il n’y a aucun message', async () => {
    await open('ADMIN', {
      ...LIST,
      items: [],
      total: 0,
      counts: { all: 0, unread: 0, toHandle: 0, handled: 0 },
    });

    expect(root().textContent).toContain('Aucun message pour le moment.');
  });
});
