import {
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { BoFormDialog } from '../../shared/bo-form-dialog';
import { Category, CategoryDirection } from './cash.models';
import { CashService, cashError, fieldErrors } from './cash.service';

/**
 * Catégories de la caisse (FR-009, administrateurs) : ajouter, renommer (français et arabe), désactiver ; une
 * catégorie utilisée ne se supprime pas. « Cotisation » reste réservée aux cotisations (SPEC 014).
 */
@Component({
  selector: 'bo-categories-dialog',
  imports: [BoFormDialog, ReactiveFormsModule],
  templateUrl: './categories-dialog.html',
})
export class CategoriesDialog {
  private readonly service = inject(CashService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly open = input(false);
  readonly closed = output<void>();

  readonly toDelete = signal<Category | null>(null);
  readonly categories = signal<Category[]>([]);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly busy = signal(false);
  readonly editing = signal<Category | null>(null);
  readonly formOpen = signal(false);
  readonly errors = signal<Record<string, string>>({});

  protected readonly groups = computed(() => [
    {
      direction: 'INCOME' as CategoryDirection,
      title: 'Recettes',
      items: this.categories().filter((c) => c.direction === 'INCOME'),
    },
    {
      direction: 'EXPENSE' as CategoryDirection,
      title: 'Dépenses',
      items: this.categories().filter((c) => c.direction === 'EXPENSE'),
    },
  ]);

  readonly form = this.fb.group({
    nameFr: [''],
    nameAr: [''],
    direction: this.fb.control<CategoryDirection>('EXPENSE'),
  });

  constructor() {
    effect(() => {
      if (this.open()) {
        untracked(() => {
          this.message.set(null);
          this.cancelForm();
          void this.load();
        });
      }
    });
  }

  protected async load(): Promise<void> {
    try {
      this.categories.set(await this.service.categories());
      this.error.set(null);
    } catch (error) {
      this.error.set(cashError(error));
    }
  }

  /** « Cotisation » : saisie par les cotisations, jamais modifiée ici. */
  protected isDue(c: Category): boolean {
    return c.direction === 'INCOME' && !c.selectable && c.active;
  }

  protected startCreate(): void {
    this.editing.set(null);
    this.form.reset({ nameFr: '', nameAr: '', direction: 'EXPENSE' });
    this.form.controls.direction.enable();
    this.errors.set({});
    this.formOpen.set(true);
    this.focus('category-name-fr');
  }

  protected startEdit(c: Category): void {
    this.editing.set(c);
    this.form.reset({ nameFr: c.nameFr, nameAr: c.nameAr, direction: c.direction });
    this.form.controls.direction.disable();
    this.errors.set({});
    this.formOpen.set(true);
    this.focus('category-name-fr');
  }

  protected cancelForm(): void {
    const editing = this.editing();
    this.formOpen.set(false);
    this.editing.set(null);
    this.errors.set({});
    this.focus(editing ? 'category-edit-' + editing.id : 'category-create');
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) {
      return;
    }
    const value = this.form.getRawValue();
    const errors: Record<string, string> = {};
    for (const [field, text, label] of [
      ['nameFr', value.nameFr, 'le nom en français'],
      ['nameAr', value.nameAr, 'le nom en arabe'],
    ] as const) {
      if (!text.trim()) {
        errors[field] = `Saisissez ${label}`;
      } else if (text.trim().length > 60) {
        errors[field] = 'Le nom ne doit pas dépasser 60 caractères';
      }
    }
    this.errors.set(errors);
    if (Object.keys(errors).length > 0) {
      this.focus(errors['nameFr'] ? 'category-name-fr' : 'category-name-ar');
      return;
    }
    await this.run(async () => {
      const editing = this.editing();
      const input = { nameFr: value.nameFr.trim(), nameAr: value.nameAr.trim() };
      if (editing) {
        await this.service.updateCategory(editing.id, input);
      } else {
        await this.service.createCategory({ ...input, direction: value.direction });
      }
      this.message.set(`Catégorie « ${input.nameFr} » enregistrée.`);
      this.cancelForm();
      this.focus('category-create');
    });
  }

  protected async toggleActive(c: Category): Promise<void> {
    await this.run(async () => {
      await this.service.updateCategory(c.id, { active: !c.active });
      this.message.set(
        c.active ? `Catégorie « ${c.nameFr} » désactivée.` : `Catégorie « ${c.nameFr} » réactivée.`,
      );
    });
  }

  protected askDelete(c: Category): void {
    this.toDelete.set(c);
    this.focus('category-delete-cancel');
  }

  protected keep(): void {
    const c = this.toDelete();
    this.toDelete.set(null);
    if (c) {
      this.focus('category-delete-' + c.id);
    }
  }

  protected async confirmDelete(): Promise<void> {
    const c = this.toDelete();
    if (!c) {
      return;
    }
    await this.run(async () => {
      await this.service.deleteCategory(c.id);
      this.message.set(`Catégorie « ${c.nameFr} » supprimée.`);
      this.toDelete.set(null);
      this.focus('category-create');
    });
  }

  protected fieldError(name: string): string | null {
    return this.errors()[name] ?? null;
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
      await this.load();
      this.service.changed();
    } catch (error) {
      const fields = fieldErrors(error);
      if (Object.keys(fields).length > 0) {
        this.errors.set(fields);
      } else {
        this.error.set(cashError(error));
      }
    } finally {
      this.busy.set(false);
    }
  }

  private focus(id: string): void {
    setTimeout(() => document.getElementById(id)?.focus());
  }
}
