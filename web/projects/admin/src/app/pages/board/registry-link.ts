import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  model,
  signal,
} from '@angular/core';
import { UiIcon } from 'ui';
import { messageError } from '../../auth/errors';
import { MemberSummary, formatPhone, matches } from '../dues/dues.models';
import { DuesService } from '../dues/dues.service';
import { RegistryMember } from './board.models';

const MAX_RESULTS = 6;

/**
 * Fiche du registre liée à un membre du bureau (SPEC 007.1, FR-001) : l'administrateur la cherche, la change ou la
 * retire ; un éditeur, qui n'a pas accès au registre, sait seulement qu'un lien existe (FR-006). La recherche se fait
 * dans le navigateur : le nom cherché n'entre pas dans les journaux d'accès.
 */
@Component({
  selector: 'bo-registry-link',
  imports: [UiIcon],
  template: `
    <div role="group" aria-labelledby="member-registry-label" class="flex flex-col gap-1.5">
      <span id="member-registry-label" class="font-medium text-gray"
        >Fiche membre liée (facultatif)</span
      >
      @if (!canChange()) {
        <p id="member-registry-readonly" class="text-sm text-gray">
          {{ linked() ? 'Une fiche du registre est liée.' : 'Aucune fiche du registre liée.' }}
          Seul un administrateur peut la voir ou la changer.
        </p>
      } @else {
        <div class="flex flex-wrap items-center gap-2">
          @if (member(); as m) {
            <span
              id="member-registry-current"
              class="flex min-h-12 min-w-0 grow items-center rounded-field border border-field bg-white px-4 py-2 text-base wrap-anywhere text-ink"
              >{{ label(m) }}</span
            >
          }
          <button
            id="member-registry-choose"
            type="button"
            class="min-h-11 rounded-xl border-[1.5px] border-line bg-white px-4 text-[15px] font-medium text-navy"
            [attr.aria-expanded]="searching()"
            [attr.aria-describedby]="
              'member-registry-help' + (error() ? ' member-registry-error' : '')
            "
            (click)="toggle()"
          >
            {{ member() ? 'Changer' : 'Choisir une fiche' }}
          </button>
          @if (member()) {
            <button
              id="member-registry-remove"
              type="button"
              class="min-h-11 rounded-xl px-2 text-[15px] font-medium text-error underline"
              (click)="choose(null)"
            >
              Retirer
            </button>
          }
        </div>
        @if (error(); as text) {
          <p id="member-registry-error" role="alert" class="text-sm text-error">{{ text }}</p>
        }
        <p id="member-registry-help" class="text-sm text-gray">
          Relie ce membre du bureau à sa fiche du registre (cotisations, carte).
        </p>
        @if (searching()) {
          <div
            class="flex flex-col gap-2 rounded-[14px] border border-line bg-sand p-3"
            (keydown.escape)="close()"
          >
            <label
              class="flex min-h-12 items-center gap-2 rounded-field border border-field bg-white px-3.5 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-navy"
            >
              <ui-icon name="search" [size]="18" />
              <span class="sr-only">Rechercher une fiche du registre</span>
              <input
                id="member-registry-search"
                type="search"
                autocomplete="off"
                placeholder="Nom, téléphone ou numéro"
                class="min-w-0 grow bg-transparent text-base outline-none"
                [value]="query()"
                (input)="query.set($any($event.target).value)"
                (keydown.enter)="$event.preventDefault()"
              />
            </label>
            @if (results().length > 0) {
              <ul aria-label="Fiches trouvées" class="flex flex-col gap-1.5">
                @for (r of results(); track r.id) {
                  <li>
                    <button
                      type="button"
                      [id]="'registry-' + r.id"
                      class="flex min-h-12 w-full flex-col items-start justify-center rounded-xl border border-line bg-white px-3.5 py-1.5 text-start"
                      (click)="choose(r)"
                    >
                      <span class="text-[15px] font-semibold wrap-anywhere text-ink">{{
                        r.name
                      }}</span>
                      <span class="text-[13px] text-gray">{{ detail(r) }}</span>
                    </button>
                  </li>
                }
              </ul>
            }
            @if (failure(); as text) {
              <p role="alert" class="text-sm text-error">{{ text }}</p>
            }
          </div>
        }
        <!-- Région toujours présente : seul son contenu change, il est donc annoncé. -->
        <p role="status" class="text-sm text-gray empty:hidden">{{ status() }}</p>
      }
    </div>
  `,
})
export class RegistryLink {
  private readonly dues = inject(DuesService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly canChange = input.required<boolean>();
  /** Un lien existe (seule information donnée à un éditeur). */
  readonly linked = input(false);
  readonly error = input<string | null>(null);
  readonly member = model<RegistryMember | null>(null);

  protected readonly searching = signal(false);
  protected readonly query = signal('');
  protected readonly failure = signal<string | null>(null);
  private readonly sheets = signal<MemberSummary[] | null>(null);
  private readonly found = computed(() => {
    const query = this.query().trim();
    return query ? (this.sheets() ?? []).filter((s) => !s.anonymized && matches(s, query)) : [];
  });
  protected readonly results = computed(() => this.found().slice(0, MAX_RESULTS));
  protected readonly status = computed(() => {
    if (!this.searching() || this.failure()) {
      return '';
    }
    if (this.sheets() === null) {
      return 'Chargement du registre…';
    }
    if (!this.query().trim()) {
      return 'Saisissez un nom, un téléphone ou un numéro.';
    }
    const total = this.found().length;
    if (total === 0) {
      return 'Aucune fiche ne correspond.';
    }
    return total > MAX_RESULTS
      ? `${total} fiches trouvées : précisez la recherche.`
      : `${total} fiche${total > 1 ? 's' : ''} trouvée${total > 1 ? 's' : ''}.`;
  });

  protected label(m: RegistryMember): string {
    return m.memberNumber ? `${m.name} · ${m.memberNumber}` : m.name;
  }

  /** Numéro, téléphone et statut : de quoi départager deux homonymes. */
  protected detail(s: MemberSummary): string {
    return [
      s.memberNumber,
      s.phone ? formatPhone(s.phone) : null,
      s.status === 'FORMER' ? 'Ancien' : null,
    ]
      .filter(Boolean)
      .join(' · ');
  }

  protected toggle(): void {
    if (this.searching()) {
      this.searching.set(false);
      return;
    }
    this.query.set('');
    this.searching.set(true);
    this.focus('member-registry-search');
    if (this.sheets() === null) {
      void this.load();
    }
  }

  protected choose(sheet: RegistryMember | null): void {
    this.member.set(sheet && { id: sheet.id, name: sheet.name, memberNumber: sheet.memberNumber });
    this.close();
  }

  /** Après un choix ou Échap : le focus revient sur le bouton qui a ouvert la recherche. */
  protected close(): void {
    this.searching.set(false);
    this.focus('member-registry-choose');
  }

  private async load(): Promise<void> {
    this.failure.set(null);
    try {
      this.sheets.set(await this.dues.members());
    } catch (e) {
      this.failure.set(messageError(e));
    }
  }

  private focus(id: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(`#${id}`)?.focus(), {
      injector: this.injector,
    });
  }
}
