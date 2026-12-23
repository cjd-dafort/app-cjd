import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** `SCHEDULED` n'existe que pour les actualités (SPEC 010). */
export type PublicationStatus = 'DRAFT' | 'PUBLISHED' | 'PUBLISHED_MODIFIED' | 'SCHEDULED';

/** Pastille d'état (maquettes : « Publié » en vert). */
const STATUSES: Record<PublicationStatus, { label: string; clazz: string }> = {
  DRAFT: { label: 'Brouillon', clazz: 'bg-line text-gray' },
  PUBLISHED: { label: 'Publié', clazz: 'bg-success-bg text-success' },
  PUBLISHED_MODIFIED: { label: 'Modifications non publiées', clazz: 'bg-warning-bg text-warning' },
  SCHEDULED: { label: 'Programmé', clazz: 'bg-blue-soft text-blue' },
};

const FORMAT_DATE = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'Africa/Nouakchott',
});

/**
 * En-tête d'un contenu publiable (SPEC 004, 005) : titre de l'écran, pastille d'état, pastilles projetées (« 1 à
 * confirmer ») et ligne « Modifié par … le … ». Rien n'est affiché sous le titre tant que le contenu n'est pas chargé.
 */
@Component({
  selector: 'bo-publication-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-col gap-1">
        <div class="flex flex-wrap items-center gap-2">
          <h1 class="font-heading text-[22px] font-extrabold text-ink lg:text-[26px]">
            {{ heading() }}
          </h1>
          @if (badge(); as s) {
            <span
              id="badge-status"
              class="rounded-full px-3 py-1 text-sm font-semibold"
              [class]="s.clazz"
              >{{ s.label }}</span
            >
          }
          <ng-content />
        </div>
        @if (status()) {
          <p id="line-modification" class="text-sm text-gray">
            {{ line() ?? 'Aucune modification enregistrée.' }}
          </p>
        }
      </div>
      <!-- Actions de l'en-tête (BO-PC-Actions : « Historique », corbeille) ; vide pour les autres écrans. -->
      <ng-content select="[headerActions]" />
    </header>
  `,
})
export class BoPublicationHeader {
  readonly heading = input.required<string>();
  /** `null` tant que le contenu n'est pas chargé. */
  readonly status = input<PublicationStatus | null>(null);
  readonly updatedBy = input<string | null>(null);
  readonly updatedAt = input<string | null>(null);

  protected readonly badge = computed(() => {
    const s = this.status();
    return s ? STATUSES[s] : null;
  });

  /** « Modifié par Aïssata le 9 octobre 2026 à 02:03 » ; `null` tant que rien n'a été enregistré. */
  protected readonly line = computed(() => {
    const at = this.updatedAt();
    if (!at) {
      return null;
    }
    const when = FORMAT_DATE.format(new Date(at));
    return this.updatedBy() ? `Modifié par ${this.updatedBy()} le ${when}` : `Modifié le ${when}`;
  });
}
