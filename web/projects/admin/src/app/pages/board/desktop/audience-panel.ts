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
import { messageError } from '../../../auth/errors';
import { SessionService } from '../../../auth/session.service';
import { conflictMessage, conflictOf, errorsFields } from '../../../shared/api-errors';
import { Audience } from '../board.models';
import { BoardService } from '../board.service';
import { focusFirstInvalid } from './focus';
import { Done, SHEET } from './sheet';

interface Draft {
  titleFr: string;
  titleAr: string;
  textFr: string;
  textAr: string;
}

const FIELDS = [
  {
    key: 'titleFr',
    error: 'title.fr',
    label: 'Titre en français',
    max: 80,
    area: false,
    arabic: false,
  },
  {
    key: 'textFr',
    error: 'text.fr',
    label: 'Texte en français',
    max: 300,
    area: true,
    arabic: false,
  },
  {
    key: 'titleAr',
    error: 'title.ar',
    label: 'Titre en arabe',
    max: 80,
    area: false,
    arabic: true,
  },
  { key: 'textAr', error: 'text.ar', label: 'Texte en arabe', max: 300, area: true, arabic: true },
] as const;

/** Fiche d'un public « Devenir partenaire » (SPEC 033) : lecture seule pour un éditeur. */
@Component({
  selector: 'bo-audience-panel',
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  templateUrl: './audience-panel.html',
})
export class AudiencePanel implements OnInit {
  private readonly service = inject(BoardService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly audience = input.required<Audience>();
  readonly position = input(-1);
  readonly count = input(4);

  readonly saved = output<Done>();
  readonly cancelled = output<void>();
  readonly moved = output<-1 | 1>();
  readonly reload = output<void>();

  protected readonly sheet = SHEET;
  protected readonly fieldList = FIELDS;
  protected readonly isAdmin = inject(SessionService).isAdmin;
  protected readonly draft = signal<Draft>({ titleFr: '', titleAr: '', textFr: '', textAr: '' });
  private readonly initial = signal<Draft>(this.draft());
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly conflicted = signal(false);
  protected readonly fields = signal<Record<string, string>>({});

  readonly dirty = computed(() => JSON.stringify(this.draft()) !== JSON.stringify(this.initial()));

  ngOnInit(): void {
    const a = this.audience();
    const draft = {
      titleFr: a.title.fr ?? '',
      titleAr: a.title.ar ?? '',
      textFr: a.text.fr ?? '',
      textAr: a.text.ar ?? '',
    };
    this.draft.set(draft);
    this.initial.set(draft);
  }

  protected set(key: keyof Draft, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.draft.update((d) => ({ ...d, [key]: value }));
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    if (!this.dirty() || this.busy() || !this.isAdmin()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.conflicted.set(false);
    this.fields.set({});
    const a = this.audience();
    const body = (d: Draft) => ({
      title: { fr: d.titleFr, ar: d.titleAr },
      text: { fr: d.textFr, ar: d.textAr },
    });
    const before = this.initial();
    try {
      const result = await this.service.saveAudience(a.key, {
        version: a.version,
        ...body(this.draft()),
      });
      const service = this.service;
      this.initial.set(this.draft());
      this.saved.emit({
        message: 'Enregistré et visible sur le site',
        open: a.key,
        undo: () => service.saveAudience(a.key, { version: result.version, ...body(before) }),
      });
    } catch (e) {
      const conflict = conflictOf(e, 'Un autre utilisateur a modifié ce texte.');
      const fields = errorsFields(e);
      if (conflict) {
        this.conflicted.set(true);
        this.error.set(
          `${conflictMessage(conflict, 'Ce texte')} Rechargez pour voir la dernière version.`,
        );
      } else if (Object.keys(fields).length) {
        this.fields.set(fields);
        this.error.set('Certains champs sont invalides ; rien n’a été enregistré.');
        focusFirstInvalid(this.host);
      } else {
        this.error.set(messageError(e));
      }
    } finally {
      this.busy.set(false);
    }
  }
}
