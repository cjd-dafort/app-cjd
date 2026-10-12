import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { CountedField, UiIcon, UiSegmentedTabs, UiSortableList, UiTab } from 'ui';
import { messageError } from '../../auth/errors';
import { SessionService } from '../../auth/session.service';
import { conflictMessage, conflictOf, errorsFields } from '../../shared/api-errors';
import { ABOUT_LIMITS, AboutAdmin } from './about.models';
import { AboutService } from './about.service';

/** Une mission en cours de saisie : identifiant local stable (pour le glisser-déposer) et un champ par langue. */
interface MissionRow {
  id: string;
  fr: FormControl<string>;
  ar: FormControl<string>;
}

const HOUR = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Africa/Nouakchott',
});

/**
 * « Qui sommes-nous » du site (SPEC 008, FR-006, FR-018) : titre, présentation, vision, zone d'action et missions, en
 * français et en arabe. Au téléphone, onglets Français / العربية ; sur ordinateur, les deux langues côte à côte. Les
 * changements sont publiés immédiatement (pas de brouillon). Un éditeur voit le texte en lecture seule. Aucune planche
 * pour cet écran (spec § Hypothèses) : composé comme « Bureau » et « Paramètres ».
 */
@Component({
  selector: 'bo-about-page',
  imports: [ReactiveFormsModule, CountedField, UiIcon, UiSegmentedTabs, UiSortableList],
  templateUrl: './about-page.html',
})
export class AboutPage {
  private readonly service = inject(AboutService);
  private readonly session = inject(SessionService);

  protected readonly limits = ABOUT_LIMITS;
  protected readonly isAdmin = this.session.isAdmin;
  /** Au-delà de 1024 px : deux colonnes ; en dessous : onglets (le balisage diffère). */
  readonly wide = signal(false);
  /** Langue affichée au téléphone. */
  readonly lang = signal<string>('fr');
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly conflicted = signal(false);
  readonly fields = signal<Record<string, string>>({});
  readonly version = signal(0);
  readonly missingArabic = signal(0);
  readonly updated = signal<string | null>(null);
  readonly missions = signal<MissionRow[]>([]);

  protected readonly form = new FormGroup({
    titleFr: new FormControl('', { nonNullable: true }),
    titleAr: new FormControl('', { nonNullable: true }),
    presentationFr: new FormControl('', { nonNullable: true }),
    presentationAr: new FormControl('', { nonNullable: true }),
    visionFr: new FormControl('', { nonNullable: true }),
    visionAr: new FormControl('', { nonNullable: true }),
    actionAreaFr: new FormControl('', { nonNullable: true }),
    actionAreaAr: new FormControl('', { nonNullable: true }),
  });

  protected readonly tabs = computed<UiTab[]>(() => [
    {
      value: 'fr',
      label: 'Français',
    },
    {
      value: 'ar',
      label: 'العربية',
      lang: 'ar',
      marker: this.missingArabic() > 0 ? 'Traduction incomplète' : null,
    },
  ]);
  protected readonly panelOf = () => 'about-panel';
  protected readonly missionLabel = (row: MissionRow) =>
    row.fr.value || row.ar.value || 'Nouvelle mission';
  protected readonly canAdd = computed(() => this.missions().length < ABOUT_LIMITS.missions);

  private counter = 0;

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const query = window.matchMedia('(min-width: 64rem)');
      const follow = (e: { matches: boolean }) => this.wide.set(e.matches);
      follow(query);
      query.addEventListener('change', follow);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
    }
    void this.load();
  }

  protected async load(): Promise<void> {
    this.error.set(null);
    try {
      this.apply(await this.service.read());
    } catch (e) {
      this.error.set(messageError(e));
    } finally {
      this.loading.set(false);
    }
  }

  private apply(about: AboutAdmin): void {
    this.form.setValue({
      titleFr: about.title.fr ?? '',
      titleAr: about.title.ar ?? '',
      presentationFr: about.presentation.fr ?? '',
      presentationAr: about.presentation.ar ?? '',
      visionFr: about.vision.fr ?? '',
      visionAr: about.vision.ar ?? '',
      actionAreaFr: about.actionArea.fr ?? '',
      actionAreaAr: about.actionArea.ar ?? '',
    });
    this.missions.set(about.missions.map((m) => this.row(m.label.fr ?? '', m.label.ar ?? '')));
    this.version.set(about.version);
    this.missingArabic.set(about.missingArabicFields);
    this.updated.set(
      about.updatedAt
        ? `Modifié le ${HOUR.format(new Date(about.updatedAt))}${about.updatedBy ? ' par ' + about.updatedBy : ''}`
        : null,
    );
    if (!this.isAdmin()) {
      this.form.disable({ emitEvent: false });
      this.missions().forEach((row) => {
        row.fr.disable({ emitEvent: false });
        row.ar.disable({ emitEvent: false });
      });
    }
  }

  private row(fr: string, ar: string): MissionRow {
    return {
      id: `mission-${++this.counter}`,
      fr: new FormControl(fr, { nonNullable: true }),
      ar: new FormControl(ar, { nonNullable: true }),
    };
  }

  // --- Missions (liste complète, dans l'ordre) -------------------------------------------------------------------

  protected addMission(): void {
    if (this.canAdd()) {
      this.missions.update((list) => [...list, this.row('', '')]);
    }
  }

  protected removeMission(id: string): void {
    this.missions.update((list) => list.filter((m) => m.id !== id));
  }

  protected reorder(ids: string[]): void {
    const rows = this.missions();
    this.missions.set(ids.map((id) => rows.find((m) => m.id === id)!));
  }

  // --- Enregistrement ----------------------------------------------------------------------------------------------

  protected errorOf(field: string): string | null {
    return this.fields()[field] ?? null;
  }

  protected missionError(index: number, language: 'fr' | 'ar'): string | null {
    return this.errorOf(`missions[${index}].label.${language}`);
  }

  protected async save(): Promise<void> {
    if (!this.isAdmin()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.message.set(null);
    this.conflicted.set(false);
    this.fields.set({});
    const v = this.form.getRawValue();
    try {
      const saved = await this.service.save({
        version: this.version(),
        title: { fr: v.titleFr, ar: v.titleAr },
        presentation: { fr: v.presentationFr, ar: v.presentationAr },
        vision: { fr: v.visionFr, ar: v.visionAr },
        actionArea: { fr: v.actionAreaFr, ar: v.actionAreaAr },
        missions: this.missions().map((m) => ({
          label: { fr: m.fr.value, ar: m.ar.value },
        })),
      });
      this.apply(saved);
      this.message.set('Enregistré. Le site est à jour dans la minute.');
    } catch (e) {
      const conflict = conflictOf(e, 'Un autre utilisateur a modifié ce texte.');
      const fields = errorsFields(e);
      if (conflict) {
        this.conflicted.set(true);
        this.error.set(
          `${conflictMessage(conflict, 'Ce texte')} Rechargez la page pour voir la dernière version.`,
        );
      } else if (Object.keys(fields).length > 0) {
        this.fields.set(fields);
        this.error.set('Certains champs sont invalides ; rien n’a été enregistré.');
      } else {
        this.error.set(messageError(e));
      }
    } finally {
      this.busy.set(false);
    }
  }

  protected reload(): void {
    this.conflicted.set(false);
    this.message.set(null);
    this.fields.set({});
    this.loading.set(true);
    void this.load();
  }
}
