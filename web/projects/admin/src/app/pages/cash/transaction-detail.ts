import {
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { UiAmount, UiIcon, UiStatusPill, formatMru } from 'ui';
import { HasUnsavedChanges, UNSAVED_MESSAGE, warnBeforeUnload } from '../../shared/unsaved-changes';
import { UndoToast } from '../../shared/undo-toast';
import { offerRejectionUndo, offerUndo } from './undo-validation';
import { BoFormDialog } from '../../shared/bo-form-dialog';
import { BoReceiptViewer } from '../../shared/bo-receipt-viewer/bo-receipt-viewer';
import {
  ReceiptViewerItem,
  ReceiptViewerOperation,
} from '../../shared/bo-receipt-viewer/receipt-viewer.models';
import {
  AccountList,
  CashWarning,
  DATE_PENDING_LABEL,
  TYPE_LABELS,
  TransactionDetail as Detail,
} from './cash.models';
import { CashService, cashError, fieldErrors, warningsOf } from './cash.service';
import { AllocationField } from './allocation-field';
import { ImportedComplement } from './imported-complement';
import { clock, fullDate, longDate, moment, shortDate, shortMoment, today } from './dates';
import { HistoryLine, fileSize, historyLine, historyLines } from './history';
import { seriesOf, viewerItems, viewerOperation } from './receipt-viewer-data';

/** Décision en cours de saisie : refus ou annulation demandent un motif. */
type Pending = 'REJECT' | 'CANCEL' | null;

/** Motifs de refus proposés sur ordinateur (BO-PC-Validation). */
const REJECT_REASONS = [
  'Justificatif illisible ou absent',
  'Montant à corriger',
  'Dépense non prévue',
] as const;

const ROLES: Record<string, string> = {
  ADMIN: 'administrateur',
  TREASURER: 'trésorier',
  EDITOR: 'éditeur',
};

/**
 * Détail d'une opération (SPEC 013 et 013.1). Deux dispositions : une dépense « À valider » suit BO-*-Validation
 * (justificatif en grand, décision) ; les autres opérations suivent BO-*-Operation-Detail (montant et statut, lignes,
 * carte du justificatif, historique, « Modifier » et « Annuler l'opération »). Un administrateur autre que l'auteur
 * valide ou refuse ; il annule une opération validée par contre-passation, avec un motif confirmé dans un dialogue.
 *
 * `panel` (SPEC 011.2) : fiche à droite de la liste, sur ordinateur. Une seule colonne, sans en-tête (la liste le
 * porte) ; décisions au pied de la fiche ; le message d'une décision est rendu à la liste, qui peut fermer la fiche.
 */
@Component({
  selector: 'bo-transaction-detail',
  imports: [
    AllocationField,
    BoFormDialog,
    BoReceiptViewer,
    ImportedComplement,
    NgTemplateOutlet,
    RouterLink,
    UiAmount,
    UiIcon,
    UiStatusPill,
  ],
  templateUrl: './transaction-detail.html',
  host: {
    '[class]': "panel() ? 'flex min-h-0 flex-1 flex-col' : ''",
    '(keydown.escape)': 'escapeWarning($event)',
  },
})
export class TransactionDetail implements HasUnsavedChanges {
  private readonly toast = inject(UndoToast);
  protected readonly unsavedMessage = UNSAVED_MESSAGE;
  /** Avertissement affiché : ce qu'il faut faire selon la réponse (SPEC 011.3, US1). */
  protected readonly leaving = signal<{ discard: () => void; stay: () => void } | null>(null);
  private readonly service = inject(CashService);
  private readonly router = inject(Router);
  /** Identifiant de l'opération (paramètre de route `:id`). */
  readonly id = input.required<string>();
  /** Intention choisie dans le panneau « À valider » (`?decision=reject|validate`) : la page s'ouvre prête à décider. */
  readonly decision = input<string | undefined>(undefined);
  readonly panel = input(false);
  /** Changé par la liste pour relire l'opération (validation groupée). */
  readonly refresh = input(0);
  readonly loaded = output<Detail>();
  readonly closed = output<void>();
  private readonly injector = inject(Injector);

  readonly transaction = signal<Detail | null>(null);
  readonly loading = signal(true);
  readonly missing = signal(false);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly busy = signal(false);
  readonly pending = signal<Pending>(null);
  readonly reason = signal('');
  readonly reasonError = signal<string | null>(null);
  readonly warnings = signal<CashWarning[] | null>(null);

  /** « Ne pas valider » : la barre de décision revient, le focus aussi. */
  protected dismissWarnings(): void {
    this.warnings.set(null);
    setTimeout(() => document.getElementById('transaction-validate')?.focus());
  }
  private readonly complements = viewChildren(ImportedComplement);
  /** Saisie commencée (date ou fichier), s'il y en a une. */
  private readonly started = () => this.complements().find((c) => c.hasUnsavedChanges());
  protected readonly datePendingLabel = DATE_PENDING_LABEL;
  /** Part du même versement qui porte le justificatif (SPEC 038). */
  protected readonly receiptPart = computed(
    () => this.transaction()?.otherParts?.find((p) => p.receipt) ?? null,
  );

  protected completed(result: { transaction: Detail; message: string }): void {
    if (result.transaction.id === this.id()) {
      this.transaction.set(result.transaction);
      this.error.set(null);
      // La saisie disparaît : le focus passe au statut.
      setTimeout(() => document.getElementById('decision-status')?.focus());
    }
    this.announce(result.message);
    this.service.changed();
  }

  protected async outdated(message: string): Promise<void> {
    await this.load(this.id());
    this.service.changed();
    this.error.set(message);
  }

  /** Visionneuse de justificatif ouverte (SPEC 013.2) : null quand elle est fermée. */
  readonly viewing = signal(false);
  /** Encadré des blocs sur ordinateur ; la fiche étroite n'en a pas. */
  protected readonly box = computed(() =>
    this.panel() ? '' : 'lg:rounded-card lg:border lg:border-line lg:bg-white',
  );

  /** Page entière sur ordinateur hors validation : une seule carte (BO-PC-Operation-Detail). */
  protected readonly single = computed(() => this.wide() && !this.reviewing());

  protected readonly typeLabels = TYPE_LABELS;
  protected readonly formatMru = formatMru;
  protected readonly small =
    'flex h-10 items-center justify-center rounded-[10px] border border-button-line bg-white px-2 font-medium whitespace-nowrap text-navy hover:bg-sand';
  protected readonly longDate = longDate;
  protected readonly fullDate = fullDate;
  protected readonly moment = moment;
  protected readonly fileSize = fileSize;

  /** Dépense en attente : disposition de validation. */
  protected readonly reviewing = computed(() => {
    const t = this.transaction();
    return t?.type === 'EXPENSE' && t.status === 'PENDING';
  });

  /** Au-delà de 1024 px : décision dans l'en-tête et justificatif à droite (le balisage diffère). */
  private readonly desktop = signal(false);
  protected readonly wide = computed(() => this.desktop() && !this.panel());
  /** Seuil de validation et soldes, lus pour une dépense en attente (SPEC 013.8). */
  private readonly overview = signal<AccountList | null>(null);
  protected readonly threshold = computed(() => this.overview()?.validationThreshold ?? null);

  /** « Solde après » : ce que le compte aurait si la dépense était validée. */
  protected readonly balanceAfter = computed(() => {
    const t = this.transaction();
    const account = this.overview()?.accounts?.find((a) => a.id === t?.accountId);
    return t && account ? account.balance + t.signedAmount : null;
  });

  /** Dans la fiche : l'heure seule pour le jour même (BO-PC-Validation), sinon la date aussi. */
  protected readonly lineTime = (line: HistoryLine) =>
    line.when === `${shortDate(today())} ${line.clock}` ? line.clock : line.when;

  protected readonly history = computed(() => {
    const t = this.transaction();
    if (!t) {
      return [];
    }
    const lines = historyLines(t);
    const threshold = this.threshold();
    if (this.reviewing() && !t.countGap && threshold !== null && t.amount > threshold) {
      lines.splice(
        1,
        0,
        historyLine(
          t.createdAt,
          `Mise en attente : montant au-dessus du seuil de ${formatMru(threshold)} MRU.`,
        ),
      );
    }
    return lines;
  });

  /** « Dialla Camara · trésorier ». */
  protected readonly author = computed(() => {
    const t = this.transaction();
    const role = t?.createdByRole ? ROLES[t.createdByRole] : null;
    return [t?.createdBy ?? '—', role].filter(Boolean).join(' · ');
  });

  /** Justificatif affiché dans la fiche, à la place des détails (BO-PC-Justificatif). */
  protected readonly inline = signal(false);
  protected readonly rotation = signal(0);
  protected readonly rotate = () => this.rotation.update((r) => (r + 90) % 360);
  protected readonly inlineStyle = computed(
    () => `rotate(${this.rotation()}deg)${this.rotation() % 180 ? ' scale(.8)' : ''}`,
  );

  protected readonly rejectReasons = REJECT_REASONS;
  protected readonly rejectMotif = signal<string>(REJECT_REASONS[0]);
  /** Sur ordinateur, le motif se choisit dans une liste et la saisie libre n'est qu'une précision. */
  protected readonly listedReason = this.desktop.asReadonly();

  /** « +1 200 MRU sur Espèces » : ce que la contre-passation enregistre (effet inverse de l'originale). */
  protected readonly reversalEffect = computed(() => {
    const t = this.transaction();
    if (!t) {
      return '';
    }
    // Noms de comptes saisis : isolés (U+2068…U+2069) du reste de la phrase.
    const account = `\u2068${t.accountName}\u2069`;
    if (t.type === 'TRANSFER') {
      return `${formatMru(t.amount)} MRU, de \u2068${t.targetAccountName}\u2069 vers ${account}`;
    }
    return `${t.signedAmount > 0 ? '−' : '+'}${formatMru(t.amount)} MRU sur ${account}`;
  });

  protected readonly heading = computed(() => {
    const t = this.transaction();
    if (this.reviewing()) {
      return this.transaction()?.countGap ? 'Écart de caisse à valider' : 'Dépense à valider';
    }
    return t && this.wide() ? `Opération ${t.number}` : 'Opération';
  });

  /** Série de justificatifs de l'opération : l'actuel d'abord, puis les versions remplacées (FR-002). */
  protected readonly receiptItems = computed<ReceiptViewerItem[]>(() => {
    const t = this.transaction();
    return t ? viewerItems(this.service, seriesOf(t)) : [];
  });

  /** Opération liée affichée à côté du fichier sur ordinateur (FR-006). */
  protected readonly operationSummary = computed<ReceiptViewerOperation | null>(() => {
    const t = this.transaction();
    return t ? viewerOperation(t) : null;
  });

  constructor() {
    warnBeforeUnload(() => this.hasUnsavedChanges());
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const query = window.matchMedia('(min-width: 64rem)');
      const follow = (e: { matches: boolean }) => this.desktop.set(e.matches);
      follow(query);
      query.addEventListener('change', follow);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
    }
    const saved = this.router.currentNavigation()?.extras.state?.['saved'];
    if (saved) {
      // Après le premier rendu : une région d'annonce qui arrive déjà remplie n'est pas lue.
      const text =
        saved === 'PENDING' ? 'Dépense envoyée pour validation.' : 'Opération enregistrée.';
      afterNextRender(() => this.message.set(text));
    }
    effect(() => {
      const id = this.id();
      this.refresh();
      this.service.undone();
      untracked(() => {
        // Relecture de la même opération (validation groupée, « Annuler ») : la saisie en cours reste.
        if (id === this.shownId) {
          void this.load(id);
          return;
        }
        this.shownId = id;
        this.followed = false;
        // Jamais les boutons d'une opération sous le titre d'une autre.
        if (this.panel() && this.transaction()?.id !== id) {
          this.transaction.set(null);
        }
        this.pending.set(null);
        this.leaving.set(null);
        this.reason.set('');
        this.warnings.set(null);
        this.viewing.set(false);
        this.inline.set(false);
        this.rotation.set(0);
        void this.load(id);
      });
    });
  }

  private shownId: string | null = null;
  /** `?decision=` n'agit qu'à l'ouverture : une relecture ne doit pas rouvrir l'étape ni vider le motif. */
  private followed = false;

  protected async load(id: string): Promise<void> {
    this.loading.set(true);
    this.missing.set(false);
    try {
      const t = await this.service.read(id);
      if (id !== this.id()) {
        return;
      }
      // Des avertissements lus sur une autre version ne se confirment pas.
      if (!t.canDecide || t.version !== this.transaction()?.version) {
        this.warnings.set(null);
      }
      this.transaction.set(t);
      if (t.type === 'EXPENSE' && t.status === 'PENDING') {
        void this.loadOverview();
      }
      this.dropStaleStep(t);
      this.error.set(null);
      this.loaded.emit(t);
      this.followDecision(t);
    } catch (error) {
      if (id !== this.id()) {
        return;
      }
      if (error instanceof HttpErrorResponse && error.status === 404) {
        this.missing.set(true);
      } else {
        this.error.set(cashError(error));
      }
    } finally {
      if (id === this.id()) {
        this.loading.set(false);
      }
    }
  }

  /** Informations d'appoint : sans elles, la décision reste possible. */
  private async loadOverview(): Promise<void> {
    try {
      this.overview.set(await this.service.accounts());
    } catch {
      this.overview.set(null);
    }
  }

  /** La décision n'est plus possible (prise ailleurs) : l'étape et son motif n'ont plus d'objet. */
  private dropStaleStep(t: Detail): void {
    const kind = this.pending();
    if ((kind === 'REJECT' && !t.canDecide) || (kind === 'CANCEL' && !t.canCancel)) {
      this.pending.set(null);
      this.leaving.set(null);
      this.reason.set('');
    }
  }

  /** « Refuser » du panneau ouvre le motif ; « Valider » place le focus sur la décision (une seule fois). */
  private followDecision(t: Detail): void {
    const decision = this.decision();
    if (this.followed || !t.canDecide || !decision) {
      return;
    }
    this.followed = true;
    afterNextRender(
      () => {
        if (decision === 'reject') {
          this.ask('REJECT');
        } else if (decision === 'validate') {
          document.getElementById('transaction-validate')?.focus();
        }
      },
      { injector: this.injector },
    );
  }

  /** Refus ou annulation d'opération : le même message que la validation, sans action (BO-PC-Validation). */
  private announce(message: string): void {
    this.toast.show(message);
  }

  protected async validate(confirmed = false): Promise<void> {
    const t = this.transaction();
    if (!t || this.busy()) {
      return;
    }
    await this.decide(async () => {
      const codes = confirmed ? (this.warnings() ?? []).map((w) => w.code) : [];
      const result = await this.service.validate(t.id, t.version, codes);
      offerUndo(this.toast, this.service, 'Dépense validée.', [
        { id: result.id, version: result.version },
      ]);
      return result;
    });
  }

  /** Le bouton cliqué disparaît : le focus passe à celui qui le remplace. */
  protected showInline(shown: boolean): void {
    this.inline.set(shown);
    afterNextRender(
      () => document.getElementById(shown ? 'receipt-back' : 'receipt-show')?.focus(),
      { injector: this.injector },
    );
  }

  protected ask(kind: Pending): void {
    // Panneau déjà ouvert : un second clic n'efface pas le motif commencé.
    if (this.pending() === kind && !this.leaving()) {
      document.getElementById('decision-reason')?.focus();
      return;
    }
    // Avertissement affiché : on revient à la saisie, on ne la vide pas.
    if (this.leaving()) {
      this.stay();
      return;
    }
    this.pending.set(kind);
    this.error.set(null);
    this.reason.set('');
    this.rejectMotif.set(REJECT_REASONS[0]);
    this.reasonError.set(null);
    this.warnings.set(null);
    const first = kind === 'REJECT' && this.listedReason() ? 'reject-motif' : 'decision-reason';
    setTimeout(() => document.getElementById(first)?.focus());
  }

  /** Un motif commencé est une saisie à protéger. */
  hasUnsavedChanges(): boolean {
    return (
      (this.reason().trim() !== '' && (this.pending() !== null || this.leaving() !== null)) ||
      !!this.started()
    );
  }

  /** La liste demande à changer de ligne, d'onglet ou de page, ou à fermer la fiche. */
  requestLeave(go: () => void, stayed?: () => void): void {
    if (!this.hasUnsavedChanges()) {
      go();
      return;
    }
    const kind = this.pending();
    const previous = this.leaving()?.stay;
    this.warn(
      () => {
        this.pending.set(null);
        this.reason.set('');
        this.complements().forEach((c) => c.reset());
        go();
      },
      // Une seconde demande garde l'étape en cours de la première.
      () => {
        // Une seconde demande garde ce que la première devait rétablir.
        if (previous) {
          previous();
        } else if (kind) {
          this.resume(kind);
        } else {
          setTimeout(() => this.started()?.focus());
        }
        stayed?.();
      },
    );
  }

  /** « Retour », croix ou Échap sur le motif : un motif commencé ne s'efface pas sans prévenir. */
  protected closeReason(): void {
    const kind = this.pending();
    // Le dialogue signale aussi sa fermeture après une annulation réussie : rien à faire alors.
    if (!kind) {
      return;
    }
    const close = () => {
      this.pending.set(null);
      this.reason.set('');
      this.reasonError.set(null);
      setTimeout(() =>
        document
          .getElementById(kind === 'CANCEL' ? 'transaction-cancel' : 'transaction-reject')
          ?.focus(),
      );
    };
    if (!this.reason().trim()) {
      close();
      return;
    }
    // Le dialogue d'annulation est déjà fermé par le navigateur : « Continuer » le rouvre.
    if (kind === 'CANCEL') {
      this.pending.set(null);
    }
    this.warn(close, () => this.resume(kind));
  }

  private warn(discard: () => void, stay: () => void): void {
    this.leaving.set({ discard, stay });
    setTimeout(() => document.getElementById('unsaved-stay')?.focus());
  }

  private resume(kind: Exclude<Pending, null>): void {
    this.pending.set(kind);
    setTimeout(() => document.getElementById('decision-reason')?.focus());
  }

  /** Vrai tant que « Continuer » / « Abandonner » est affiché. */
  warned(): boolean {
    return this.leaving() !== null;
  }

  stay(): void {
    const leaving = this.leaving();
    this.leaving.set(null);
    leaving?.stay();
  }

  protected discard(): void {
    const leaving = this.leaving();
    this.leaving.set(null);
    leaving?.discard();
  }

  /** Échap ferme l'avertissement avant l'étape en cours, puis la fiche (US4). */
  protected escapeWarning(event: Event): void {
    if (this.leaving()) {
      event.stopPropagation();
      this.stay();
    }
  }

  /** Échap ferme d'abord le motif ou l'avertissement, puis seulement la fiche. */
  protected escapeStep(event: Event, back: () => void): void {
    // Avertissement ouvert : Échap le ferme d'abord.
    if (this.leaving()) {
      return;
    }
    if (this.panel()) {
      event.stopPropagation();
      back();
    }
  }

  protected readonly leaveReason = () => this.closeReason();
  protected readonly leaveWarnings = () => this.dismissWarnings();

  protected typeReason(event: Event): void {
    this.reason.set((event.target as HTMLTextAreaElement).value);
  }

  protected async confirmReason(): Promise<void> {
    const t = this.transaction();
    const kind = this.pending();
    if (!t || !kind || this.busy()) {
      return;
    }
    let reason = this.reason().trim();
    if (kind === 'REJECT' && this.listedReason()) {
      reason = [this.rejectMotif(), reason].filter(Boolean).join(' — ');
    }
    if (!reason) {
      this.reasonError.set(
        kind === 'REJECT' ? 'Indiquez le motif du refus' : 'Indiquez le motif de l’annulation',
      );
      document.getElementById('decision-reason')?.focus();
      return;
    }
    await this.decide(async () => {
      if (kind === 'REJECT') {
        const result = await this.service.reject(t.id, t.version, reason);
        offerRejectionUndo(
          this.toast,
          this.service,
          this.listedReason()
            ? `Dépense refusée : ${reason.charAt(0).toLowerCase()}${reason.slice(1)}`
            : `Refusée — ${t.createdBy ?? 'l’auteur'} est prévenu·e.`,
          { id: result.id, version: result.version },
        );
        return result;
      }
      const result = await this.service.cancel(t.id, t.version, reason);
      this.announce('Opération annulée, contre-opération créée');
      return result;
    });
  }

  private async decide(action: () => Promise<Detail>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      const result = await action();
      if (result.id === this.id()) {
        this.transaction.set(result);
      }
      this.pending.set(null);
      this.leaving.set(null);
      this.warnings.set(null);
      this.service.changed();
      setTimeout(() => document.getElementById('decision-status')?.focus());
    } catch (error) {
      const warnings = warningsOf(error);
      if (warnings) {
        this.warnings.set(warnings);
        setTimeout(() => document.getElementById('warnings-cancel')?.focus());
        return;
      }
      const fields = fieldErrors(error);
      if (fields['reason']) {
        this.reasonError.set(fields['reason']);
        return;
      }
      // « Déjà traitée » : l'état a changé ailleurs, on le recharge avant d'afficher le message.
      if (error instanceof HttpErrorResponse && error.status === 409) {
        // Le motif reste tant que la décision reste possible (voir dropStaleStep).
        await this.load(this.id());
        this.service.changed();
      }
      this.error.set(cashError(error));
    } finally {
      this.busy.set(false);
    }
  }
}
