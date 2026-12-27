import {
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { MediaService, UiSwitch, messageError as mediaError } from 'ui';
import { messageError } from '../../../auth/errors';
import { SessionService } from '../../../auth/session.service';
import { conflictMessage, conflictOf, errorsFields } from '../../../shared/api-errors';
import { Partner, PartnerInput } from '../board.models';
import { BoardService } from '../board.service';
import { focusFirstInvalid } from './focus';
import { Done, SHEET, SheetDelete } from './sheet';
import { upload } from './upload';

interface Draft {
  name: string;
  link: string;
  visible: boolean;
  logoId: string | null;
}

/** Fiche d'un partenaire sur ordinateur (SPEC 033, `BO-PC-Bureau-Partenaire`). */
@Component({
  selector: 'bo-partner-panel',
  imports: [SheetDelete, UiSwitch],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  templateUrl: './partner-panel.html',
})
export class PartnerPanel implements OnInit {
  private readonly service = inject(BoardService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly mediaService = inject(MediaService);
  private readonly session = inject(SessionService);

  /** `null` : nouveau partenaire. */
  readonly partner = input<Partner | null>(null);
  /** Rang dans la liste (0 en tête) et nombre de partenaires. */
  readonly position = input(-1);
  readonly count = input(0);

  readonly saved = output<Done>();
  readonly cancelled = output<void>();
  readonly moved = output<-1 | 1>();
  readonly reload = output<void>();

  protected readonly sheet = SHEET;
  protected readonly isAdmin = this.session.isAdmin;
  protected readonly draft = signal<Draft>({ name: '', link: '', visible: true, logoId: null });
  private readonly initial = signal<Draft>(this.draft());
  protected readonly logo = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly confirming = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly conflicted = signal(false);
  protected readonly fields = signal<Record<string, string>>({});

  readonly dirty = computed(() => JSON.stringify(this.draft()) !== JSON.stringify(this.initial()));
  protected readonly blocked = computed(() => {
    if (!this.draft().name.trim() || !this.draft().logoId) {
      return 'Le nom et le logo sont obligatoires.';
    }
    return this.partner() && !this.dirty() ? 'Aucune modification à enregistrer.' : null;
  });
  protected readonly funding = computed(() => {
    const funding = this.partner()?.funding;
    if (!funding?.funded) {
      return null;
    }
    const titles = funding.grantTitles.map((t) => `« ${t} »`);
    const what =
      titles.length === 0
        ? 'd’une subvention'
        : titles.length === 1
          ? `de la subvention ${titles[0]}`
          : `des subventions ${titles.join(', ')}`;
    return `Ce partenaire est aussi bailleur ${what} : le nom reste lié dans les rapports financiers.`;
  });

  ngOnInit(): void {
    const p = this.partner();
    if (p) {
      const draft = { name: p.name, link: p.link ?? '', visible: p.visible, logoId: p.logoId };
      this.draft.set(draft);
      this.initial.set(draft);
      this.logo.set(p.logoSrc);
    }
  }

  protected set(key: 'name' | 'link', event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.draft.update((d) => ({ ...d, [key]: value }));
  }

  protected show(visible: boolean): void {
    this.draft.update((d) => ({ ...d, visible }));
  }

  protected async choose(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    if (!file || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      const media = await upload(this.mediaService, file, 'PARTNER_LOGO');
      this.logo.set(media.preview);
      this.draft.update((d) => ({ ...d, logoId: media.id }));
    } catch (e) {
      this.error.set(e instanceof Error && !('status' in e) ? e.message : mediaError(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    if (this.blocked() || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.conflicted.set(false);
    this.fields.set({});
    const d = this.draft();
    const before = this.initial();
    const p = this.partner();
    const input: PartnerInput = { ...d };
    try {
      if (!p) {
        const created = await this.service.createPartner(input);
        this.done({ message: 'Ajouté et visible sur le site', open: created.id });
        return;
      }
      const result = await this.service.savePartner(p.id, { ...input, version: p.version });
      const service = this.service;
      this.done({
        message: 'Enregistré et visible sur le site',
        open: p.id,
        undo: () => service.savePartner(p.id, { ...before, version: result.version }),
      });
    } catch (e) {
      this.fail(e);
    } finally {
      this.busy.set(false);
    }
  }

  private done(done: Done): void {
    this.initial.set(this.draft());
    this.saved.emit(done);
  }

  /** « Retour » : le focus revient au bouton qui avait ouvert la confirmation. */
  protected keep(): void {
    this.confirming.set(false);
    setTimeout(() => this.host.querySelector<HTMLElement>('#sheet-delete')?.focus());
  }

  protected async delete(): Promise<void> {
    const p = this.partner();
    if (!p || this.busy()) {
      return;
    }
    this.busy.set(true);
    try {
      await this.service.deletePartner(p.id);
      this.done({ message: `${p.name} supprimé du site`, open: null });
    } catch (e) {
      this.confirming.set(false);
      this.fail(e);
    } finally {
      this.busy.set(false);
    }
  }

  private fail(e: unknown): void {
    const conflict = conflictOf(e, 'Un autre utilisateur a modifié ce partenaire.');
    const fields = errorsFields(e);
    if (conflict) {
      this.conflicted.set(true);
      this.error.set(
        `${conflictMessage(conflict, 'Ce partenaire')} Rechargez pour voir la dernière version.`,
      );
    } else if (Object.keys(fields).length) {
      this.fields.set(fields);
      this.error.set('Certains champs sont invalides ; rien n’a été enregistré.');
      focusFirstInvalid(this.host);
    } else {
      this.error.set(messageError(e));
    }
  }
}
