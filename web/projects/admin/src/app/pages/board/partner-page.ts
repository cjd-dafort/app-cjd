import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CountedField, Media, MediaPicker, MediaService, UiIcon, UiSwitch } from 'ui';
import { messageError } from '../../auth/errors';
import { SessionService } from '../../auth/session.service';
import { conflictMessage, conflictOf, errorsFields } from '../../shared/api-errors';
import { BoConfirmDialog } from '../../shared/bo-confirm-dialog';
import { Partner, PartnerInput } from './board.models';
import { BoardService } from './board.service';

const LIMITS = { name: 80, link: 300 };

/** Champ à focaliser pour chaque erreur, dans l'ordre de l'écran. */
const FIELD_IDS: [string, string][] = [
  ['logoId', 'partner-logo-choose'],
  ['name', 'partner-name'],
  ['link', 'partner-link'],
];

/**
 * Ajouter ou modifier un partenaire (SPEC 007.2, planches `BO-Mobile-Bureau-Partenaire` et `BO-PC-Bureau-Partenaire`) :
 * page dédiée, publiée dès l'enregistrement. La suppression (administrateurs) propose d'abord le masquage.
 */
@Component({
  selector: 'bo-partner-page',
  imports: [
    NgTemplateOutlet,
    ReactiveFormsModule,
    RouterLink,
    CountedField,
    MediaPicker,
    UiIcon,
    UiSwitch,
    BoConfirmDialog,
  ],
  templateUrl: './partner-page.html',
})
export class PartnerPage implements OnInit {
  private readonly service = inject(BoardService);
  private readonly mediaService = inject(MediaService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Paramètre de route `:id` ; absent pour un ajout. */
  readonly id = input<string | undefined>(undefined);

  private readonly picker = viewChild(MediaPicker);
  private readonly confirmDeletion = viewChild.required<BoConfirmDialog>('confirmDeletion');

  /** Dès 1024 px, les actions sont dans l'en-tête ; en dessous, dans une barre en bas (le balisage diffère). */
  readonly wide = signal(false);
  protected readonly isAdmin = this.session.isAdmin;
  protected readonly limits = LIMITS;
  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true }),
    link: new FormControl('', { nonNullable: true }),
  });
  protected readonly visible = signal(true);
  protected readonly media = signal<Media | null>(null);
  protected readonly partner = signal<Partner | null>(null);
  protected readonly loading = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly fields = signal<Record<string, string>>({});
  protected readonly conflicted = signal(false);
  protected readonly uploading = computed(() => this.picker()?.uploading() ?? false);
  protected readonly heading = computed(() =>
    this.id() ? 'Modifier un partenaire' : 'Ajouter un partenaire',
  );

  /** La note de la planche ; les intitulés ne sont connus que d'un administrateur. */
  protected readonly fundingNote = computed(() => {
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

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const query = window.matchMedia('(min-width: 64rem)');
      const follow = (e: { matches: boolean }) => this.wide.set(e.matches);
      follow(query);
      query.addEventListener('change', follow);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
    }
  }

  ngOnInit(): void {
    if (this.id()) {
      void this.load();
    }
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    this.conflicted.set(false);
    this.fields.set({});
    try {
      const p = await this.service.partner(this.id()!);
      this.partner.set(p);
      this.form.setValue({ name: p.name, link: p.link ?? '' });
      this.visible.set(p.visible);
      this.media.set(await this.mediaService.read(p.logoId).catch(() => null));
    } catch (e) {
      this.error.set(messageError(e));
    } finally {
      this.loading.set(false);
    }
  }

  /** « Recharger » disparaît avec le conflit : le focus revient sur le nom relu. */
  protected async reload(): Promise<void> {
    await this.load();
    this.focusAfterRender('partner-name');
  }

  protected errorOf(field: string): string | null {
    return this.fields()[field] ?? null;
  }

  protected async save(): Promise<void> {
    if (this.busy() || this.uploading()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.conflicted.set(false);
    this.fields.set({});
    const p = this.partner();
    const value = this.form.getRawValue();
    const input: PartnerInput = {
      name: value.name,
      // Média illisible à l'ouverture : le logo actuel est conservé.
      logoId: this.media()?.id ?? p?.logoId ?? null,
      link: value.link,
      visible: this.visible(),
    };
    try {
      if (p) {
        await this.service.savePartner(p.id, { ...input, version: p.version });
      } else {
        await this.service.createPartner(input);
      }
      await this.leave('Le partenaire est enregistré. Le site est à jour dans la minute.');
    } catch (e) {
      this.fail(e);
    } finally {
      this.busy.set(false);
    }
  }

  protected askDeletion(): void {
    this.confirmDeletion().open();
  }

  protected cancelDeletion(): void {
    this.confirmDeletion().close();
    this.focusAfterRender('partner-delete');
  }

  protected async delete(): Promise<void> {
    const p = this.partner();
    if (!p) {
      return;
    }
    this.confirmDeletion().close();
    this.busy.set(true);
    try {
      await this.service.deletePartner(p.id);
      await this.leave(`« ${p.name} » est supprimé.`);
    } catch (e) {
      this.error.set(messageError(e));
      // Le bouton est désactivé pendant l'appel : on ne le refocalise qu'une fois réactivé.
      this.focusAfterRender('partner-delete');
    } finally {
      this.busy.set(false);
    }
  }

  private async leave(notice: string): Promise<void> {
    this.service.notice.set(notice);
    this.service.changes.update((n) => n + 1);
    await this.router.navigate(['/board'], { fragment: 'partners' });
  }

  private fail(e: unknown): void {
    const conflict = conflictOf(e, 'Un autre utilisateur a modifié ce partenaire.');
    const fields = errorsFields(e);
    if (conflict) {
      this.conflicted.set(true);
      this.error.set(
        `${conflictMessage(conflict, 'Ce partenaire')} Rechargez pour voir la dernière version.`,
      );
    } else if (Object.keys(fields).length > 0) {
      this.fields.set(fields);
      this.error.set('Certains champs sont invalides ; rien n’a été enregistré.');
      const first = FIELD_IDS.find(([field]) => fields[field]);
      if (first) {
        this.focusAfterRender(first[1]);
      }
    } else {
      this.error.set(messageError(e));
    }
  }

  private focusAfterRender(id: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(`#${id}`)?.focus(), {
      injector: this.injector,
    });
  }
}
