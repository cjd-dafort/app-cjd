import { HttpClient, HttpErrorResponse, HttpEventType, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom, lastValueFrom, tap } from 'rxjs';
import { ListExportFormat } from 'ui';
import {
  AccountInput,
  AccountList,
  AccountPatch,
  Account,
  BulkItem,
  BulkPreview,
  BulkResult,
  CashCount,
  CashCountInput,
  CashWarning,
  Category,
  CategoryInput,
  ClosingChecks,
  ClosingOverview,
  JournalFilter,
  Receipt,
  TransactionDetail,
  TransactionInput,
  TransactionPage,
  WarningCode,
} from './cash.models';

const BASE = '/api/admin/cashbook';

/** Avertissements renvoyés par l'API (409) : l'écran les fait confirmer puis renvoie la requête. */
export function warningsOf(error: unknown): CashWarning[] | null {
  if (error instanceof HttpErrorResponse && error.status === 409) {
    const warnings = (error.error as { warnings?: CashWarning[] } | null)?.warnings;
    return warnings && warnings.length > 0 ? warnings : null;
  }
  return null;
}

/** Erreurs par champ d'un 400 (`errors[]` du ProblemDetail). */
export function fieldErrors(error: unknown): Record<string, string> {
  const result: Record<string, string> = {};
  if (error instanceof HttpErrorResponse && error.status === 400) {
    const errors = (error.error as { errors?: { field: string; message: string }[] } | null)
      ?.errors;
    for (const e of errors ?? []) {
      result[e.field] ??= e.message;
    }
  }
  return result;
}

/** Message français d'une erreur de la caisse, sans détail technique. */
export function cashError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const problem = error.error as {
      detail?: string;
      errors?: { message: string }[];
    } | null;
    if (error.status === 0) {
      return 'Connexion perdue. Vérifiez le réseau puis réessayez.';
    }
    if (error.status === 413) {
      return 'Fichier trop lourd (15 Mo au plus).';
    }
    if (error.status === 403) {
      return problem?.detail?.replace(/\.$/, '') ?? 'Accès réservé aux administrateurs';
    }
    if (problem?.errors?.[0]?.message) {
      return problem.errors[0].message;
    }
    if (problem?.detail) {
      return problem.detail;
    }
  }
  return 'Une erreur est survenue. Réessayez dans un instant.';
}

/** Une requête qui attend un fichier reçoit aussi l'erreur en fichier : on relit son texte pour en garder le message. */
async function readableError(error: unknown): Promise<unknown> {
  if (!(error instanceof HttpErrorResponse) || !(error.error instanceof Blob)) {
    return error;
  }
  let problem: unknown = null;
  try {
    problem = JSON.parse(await error.error.text());
  } catch {
    // Réponse sans explication : message général.
  }
  return new HttpErrorResponse({
    error: problem,
    status: error.status,
    statusText: error.statusText,
    url: error.url ?? undefined,
  });
}

/** Appels de la caisse (trésorier et administrateurs ; décisions et catégories réservées aux administrateurs, API). */
@Injectable({ providedIn: 'root' })
export class CashService {
  private readonly http = inject(HttpClient);
  private readonly inflight = new Map<string, Promise<unknown>>();

  /** Incrémenté après chaque changement (saisie, décision, compte) : l'écran recharge soldes et journal. */
  readonly changes = signal(0);

  /** Change après l'annulation d'une validation : l'opération affichée se relit. */
  readonly undone = signal(0);

  changed(): void {
    this.changes.update((n) => n + 1);
  }

  accounts(): Promise<AccountList> {
    return this.shared(`${BASE}/accounts`, () =>
      firstValueFrom(this.http.get<AccountList>(`${BASE}/accounts`)),
    );
  }

  createAccount(input: AccountInput): Promise<Account> {
    return firstValueFrom(this.http.post<Account>(`${BASE}/accounts`, input));
  }

  updateAccount(id: string, patch: AccountPatch): Promise<Account> {
    return firstValueFrom(this.http.patch<Account>(`${BASE}/accounts/${id}`, patch));
  }

  async deleteAccount(id: string): Promise<void> {
    await firstValueFrom(this.http.delete<void>(`${BASE}/accounts/${id}`));
  }

  categories(): Promise<Category[]> {
    return this.shared(`${BASE}/categories`, () =>
      firstValueFrom(this.http.get<Category[]>(`${BASE}/categories`)),
    );
  }

  /**
   * Partage une lecture déjà en cours : au téléphone, la caisse et la saisie qui s'ouvre par-dessus demandent les
   * mêmes comptes et catégories au même moment ; la saisie reçoit la réponse de la première demande au lieu d'en
   * attendre une seconde (T061). Rien n'est gardé une fois la réponse reçue : la lecture suivante interroge l'API.
   */
  private shared<T>(key: string, read: () => Promise<T>): Promise<T> {
    const pending = this.inflight.get(key) as Promise<T> | undefined;
    if (pending) {
      return pending;
    }
    const request = read().finally(() => this.inflight.delete(key));
    this.inflight.set(key, request);
    return request;
  }

  createCategory(input: CategoryInput): Promise<Category> {
    return firstValueFrom(this.http.post<Category>(`${BASE}/categories`, input));
  }

  updateCategory(
    id: string,
    patch: Partial<CategoryInput> & { active?: boolean },
  ): Promise<Category> {
    return firstValueFrom(this.http.patch<Category>(`${BASE}/categories/${id}`, patch));
  }

  async deleteCategory(id: string): Promise<void> {
    await firstValueFrom(this.http.delete<void>(`${BASE}/categories/${id}`));
  }

  /** Envoie un justificatif dès qu'il est choisi ; `progress` reçoit le pourcentage envoyé. */
  uploadReceipt(file: Blob, name: string, progress: (percent: number) => void): Promise<Receipt> {
    const form = new FormData();
    form.append('file', file, name);
    let result: Receipt | null = null;
    return lastValueFrom(
      this.http
        .post<Receipt>(`${BASE}/receipts`, form, { reportProgress: true, observe: 'events' })
        .pipe(
          tap((event) => {
            if (event.type === HttpEventType.UploadProgress && event.total) {
              progress(Math.round((100 * event.loaded) / event.total));
            } else if (event.type === HttpEventType.Response) {
              result = event.body;
            }
          }),
        ),
    ).then(() => {
      if (!result) {
        throw new Error('Réponse vide');
      }
      return result;
    });
  }

  /** Adresse du justificatif, lue avec la session (jamais publique). */
  receiptAddress(id: string, options: { download?: boolean } = {}): string {
    return `${BASE}/receipts/${id}${options.download ? '?download=1' : ''}`;
  }

  /** `sort` : « DATE,desc » ; absent, la plus récente en premier. */
  journal(filter: JournalFilter, page = 0, size = 50, sort?: string): Promise<TransactionPage> {
    const params = this.params(filter).set('page', page).set('size', size);
    return firstValueFrom(
      this.http.get<TransactionPage>(`${BASE}/transactions`, {
        params: sort ? params.set('sort', sort) : params,
      }),
    );
  }

  /** Identifiants de tout le résultat filtré (SPEC 011.2). */
  async ids(filter: JournalFilter, sort: string): Promise<string[]> {
    const answer = await firstValueFrom(
      this.http.get<{ ids: string[] }>(`${BASE}/transactions/ids`, {
        params: this.params(filter).set('sort', sort),
      }),
    );
    return answer.ids;
  }

  /** Fichier Excel ou PDF du résultat filtré, ou des seules lignes `ids`. */
  async exportList(
    format: ListExportFormat,
    filter: JournalFilter,
    sort: string,
    ids: readonly string[] | null,
  ): Promise<Blob> {
    try {
      return await firstValueFrom(
        this.http.post(
          `${BASE}/transactions/export.${format}`,
          { filter, sort, ids },
          { responseType: 'blob' },
        ),
      );
    } catch (error) {
      throw await readableError(error);
    }
  }

  /** Justificatifs des lignes `ids` réunis en un PDF (SPEC 013.6). */
  async receiptsPdf(filter: JournalFilter, ids: readonly string[]): Promise<Blob> {
    try {
      return await firstValueFrom(
        this.http.post(
          `${BASE}/transactions/receipts.pdf`,
          { filter, ids },
          { responseType: 'blob' },
        ),
      );
    } catch (error) {
      throw await readableError(error);
    }
  }

  /** Ce que « Valider » ferait sur la sélection ; n'écrit rien. */
  previewValidation(filter: JournalFilter, ids: readonly string[]): Promise<BulkPreview> {
    return firstValueFrom(
      this.http.post<BulkPreview>(`${BASE}/transactions/bulk-validation/preview`, { filter, ids }),
    );
  }

  validateAll(items: BulkItem[]): Promise<BulkResult> {
    return firstValueFrom(
      this.http.post<BulkResult>(`${BASE}/transactions/bulk-validation`, { items }),
    );
  }

  exportAddress(filter: JournalFilter): string {
    const query = this.params(filter).toString();
    return `${BASE}/transactions/export.csv` + (query ? `?${query}` : '');
  }

  read(id: string): Promise<TransactionDetail> {
    return firstValueFrom(this.http.get<TransactionDetail>(`${BASE}/transactions/${id}`));
  }

  create(input: TransactionInput): Promise<TransactionDetail> {
    return firstValueFrom(this.http.post<TransactionDetail>(`${BASE}/transactions`, input));
  }

  edit(id: string, input: TransactionInput): Promise<TransactionDetail> {
    return firstValueFrom(this.http.put<TransactionDetail>(`${BASE}/transactions/${id}`, input));
  }

  validate(id: string, version: number, confirmed: WarningCode[] = []): Promise<TransactionDetail> {
    return firstValueFrom(
      this.http.post<TransactionDetail>(`${BASE}/transactions/${id}/validate`, {
        version,
        confirmedWarnings: confirmed,
      }),
    );
  }

  undoValidation(id: string, version: number): Promise<TransactionDetail> {
    return firstValueFrom(
      this.http.post<TransactionDetail>(`${BASE}/transactions/${id}/undo-validation`, { version }),
    );
  }

  undoRejection(id: string, version: number): Promise<TransactionDetail> {
    return firstValueFrom(
      this.http.post<TransactionDetail>(`${BASE}/transactions/${id}/undo-rejection`, { version }),
    );
  }

  undoValidations(items: BulkItem[]): Promise<{ undone: number }> {
    return firstValueFrom(
      this.http.post<{ undone: number }>(`${BASE}/transactions/bulk-validation/undo`, { items }),
    );
  }

  reject(id: string, version: number, reason: string): Promise<TransactionDetail> {
    return firstValueFrom(
      this.http.post<TransactionDetail>(`${BASE}/transactions/${id}/reject`, { version, reason }),
    );
  }

  cancel(id: string, version: number, reason: string): Promise<TransactionDetail> {
    return firstValueFrom(
      this.http.post<TransactionDetail>(`${BASE}/transactions/${id}/cancel`, { version, reason }),
    );
  }

  /** Vraie date d'un versement repris (SPEC 038) ; une seule fois. */
  confirmDate(id: string, date: string, version: number): Promise<TransactionDetail> {
    return firstValueFrom(
      this.http.post<TransactionDetail>(`${BASE}/transactions/${id}/confirm-date`, {
        date,
        version,
      }),
    );
  }

  /** Joint un fichier déjà envoyé à une opération reprise qui n'en a pas (SPEC 038) ; définitif. */
  attachReceipt(id: string, receiptId: string): Promise<TransactionDetail> {
    return firstValueFrom(
      this.http.post<TransactionDetail>(`${BASE}/transactions/${id}/receipt`, { receiptId }),
    );
  }

  counts(): Promise<CashCount[]> {
    return firstValueFrom(this.http.get<CashCount[]>(`${BASE}/counts`));
  }

  recordCount(input: CashCountInput): Promise<CashCount> {
    return firstValueFrom(this.http.post<CashCount>(`${BASE}/counts`, input));
  }

  closings(): Promise<ClosingOverview> {
    return firstValueFrom(this.http.get<ClosingOverview>(`${BASE}/closings`));
  }

  closingChecks(month: string): Promise<ClosingChecks> {
    return firstValueFrom(this.http.get<ClosingChecks>(`${BASE}/closings/${month}/checks`));
  }

  closeMonth(month: string): Promise<ClosingOverview> {
    return firstValueFrom(this.http.post<ClosingOverview>(`${BASE}/closings/${month}`, {}));
  }

  private params(filter: JournalFilter): HttpParams {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filter)) {
      if (value) {
        params = params.set(key, value);
      }
    }
    return params;
  }
}
