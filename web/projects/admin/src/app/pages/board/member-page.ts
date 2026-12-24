import {
  Component,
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
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  CountedField,
  Media,
  MediaPicker,
  MediaService,
  UiChoice,
  UiChoiceChips,
  UiIcon,
} from 'ui';
import { messageError } from '../../auth/errors';
import { SessionService } from '../../auth/session.service';
import { conflictMessage, conflictOf, errorsFields } from '../../shared/api-errors';
import { BoConfirmDialog } from '../../shared/bo-confirm-dialog';
import { BoFormPage } from '../../shared/bo-form-page';
import {
  BoardMember,
  BoardMemberInput,
  MemberStatus,
  RegistryMember,
  memberInitials,
} from './board.models';
import { BoardService } from './board.service';
import { RegistryLink } from './registry-link';

const LIMITS = { name: 80, role: 80 };

/** Champ à focaliser pour chaque erreur, dans l'ordre de l'écran. */
const FIELD_IDS: [string, string][] = [
  ['portraitId', 'member-portrait-choose'],
  ['name', 'member-name'],
  ['role.fr', 'member-role-fr'],
  ['role.ar', 'member-role-ar'],
  ['registryLink', 'member-registry-choose'],
];

/**
 * Ajouter ou modifier un membre du bureau (SPEC 007.1, planches `BO-Mobile-Bureau-Membre` et `BO-PC-Bureau-Membre`) :
 * page dédiée, publiée dès l'enregistrement, avec l'aperçu de la carte du site sur ordinateur. La suppression
 * (administrateurs) propose d'abord le statut « Ancien ».
 */
@Component({
  selector: 'bo-member-page',
  imports: [
    ReactiveFormsModule,
    CountedField,
    MediaPicker,
    UiChoiceChips,
    UiIcon,
    BoConfirmDialog,
    BoFormPage,
    RegistryLink,
  ],
  templateUrl: './member-page.html',
})
export class MemberPage implements OnInit {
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

  protected readonly isAdmin = this.session.isAdmin;
  protected readonly limits = LIMITS;
  protected readonly statuses: UiChoice[] = [
    { value: 'ACTIVE', label: 'Actif' },
    { value: 'FORMER', label: 'Ancien' },
  ];
  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true }),
    roleFr: new FormControl('', { nonNullable: true }),
    roleAr: new FormControl('', { nonNullable: true }),
  });
  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.value });
  protected readonly preview = computed(() => {
    const { name = '', roleFr = '', roleAr = '' } = this.value();
    return {
      name: name.trim(),
      roleFr: roleFr.trim(),
      roleAr: roleAr.trim(),
      initials: memberInitials(name),
    };
  });
  protected readonly arMissing = computed(
    () => this.preview().roleFr !== '' && this.preview().roleAr === '',
  );
  protected readonly status = signal<string | null>('ACTIVE');
  protected readonly media = signal<Media | null>(null);
  /** Portrait illisible à l'ouverture : il est conservé à l'enregistrement. */
  private readonly unreadablePortrait = signal<string | null>(null);
  protected readonly registryMember = signal<RegistryMember | null>(null);
  protected readonly member = signal<BoardMember | null>(null);
  protected readonly loading = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly fields = signal<Record<string, string>>({});
  protected readonly conflicted = signal(false);
  protected readonly uploading = computed(() => this.picker()?.uploading() ?? false);
  protected readonly heading = computed(() =>
    this.id() ? 'Modifier un membre du bureau' : 'Ajouter un membre du bureau',
  );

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
      const m = await this.service.member(this.id()!);
      const media = m.portraitId
        ? await this.mediaService.read(m.portraitId).catch(() => null)
        : null;
      this.member.set(m);
      this.form.setValue({ name: m.name, roleFr: m.role.fr ?? '', roleAr: m.role.ar ?? '' });
      this.status.set(m.status);
      this.registryMember.set(m.registryLink.member);
      this.media.set(media);
      this.unreadablePortrait.set(media ? null : m.portraitId);
    } catch (e) {
      this.error.set(messageError(e));
    } finally {
      this.loading.set(false);
    }
  }

  /** « Recharger » disparaît avec le conflit : le focus revient sur le nom relu. */
  protected async reload(): Promise<void> {
    await this.load();
    this.focusAfterRender('member-name');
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
    const m = this.member();
    const value = this.form.getRawValue();
    const input: BoardMemberInput = {
      name: value.name,
      role: { fr: value.roleFr, ar: value.roleAr },
      portraitId: this.media()?.id ?? this.unreadablePortrait(),
    };
    const sheet = this.registryMember()?.id ?? null;
    // Envoyé seulement s'il change : un éditeur ne connaît pas la fiche et ne doit pas la retirer.
    if (this.isAdmin() && sheet !== (m?.registryLink.member?.id ?? null)) {
      input.registryLink = { memberId: sheet };
    }
    try {
      if (m) {
        await this.service.saveMember(m.id, {
          ...input,
          version: m.version,
          status: this.status() as MemberStatus,
        });
      } else {
        await this.service.createMember(input);
      }
      await this.leave('Le membre est enregistré. Le site est à jour dans la minute.');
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
    this.focusAfterRender('member-delete');
  }

  protected async delete(): Promise<void> {
    const m = this.member();
    if (!m) {
      return;
    }
    this.confirmDeletion().close();
    this.busy.set(true);
    try {
      await this.service.deleteMember(m.id);
      await this.leave(`« ${m.name} » est supprimé.`);
    } catch (e) {
      this.error.set(messageError(e));
      // Le bouton est désactivé pendant l'appel : on ne le refocalise qu'une fois réactivé.
      this.focusAfterRender('member-delete');
    } finally {
      this.busy.set(false);
    }
  }

  private async leave(notice: string): Promise<void> {
    this.service.notice.set(notice);
    this.service.changes.update((n) => n + 1);
    await this.router.navigate(['/board']);
  }

  private fail(e: unknown): void {
    const conflict = conflictOf(e, 'Un autre utilisateur a modifié ce membre.');
    const fields = errorsFields(e);
    if (conflict) {
      this.conflicted.set(true);
      this.error.set(
        `${conflictMessage(conflict, 'Ce membre')} Rechargez pour voir la dernière version.`,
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
