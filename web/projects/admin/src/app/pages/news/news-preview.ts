import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { UiImage, UiNewsCardContent } from 'ui';
import { Language, SharePreview } from './news.models';

/**
 * « Aperçu » de l'éditeur (SPEC 010.2, US1-6) : l'article tel que saisi, dans la langue de l'onglet, puis l'aperçu de
 * partage WhatsApp / Facebook de la dernière version enregistrée (SPEC 010, US3). Rien n'est publié ni enregistré.
 */
@Component({
  selector: 'bo-news-preview',
  imports: [UiImage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      id="news-preview"
      aria-labelledby="news-preview-heading"
      class="m-auto max-h-[90dvh] w-[min(42rem,calc(100vw-1.5rem))] rounded-card border border-line bg-white p-0 text-ink backdrop:bg-ink/60"
      (close)="opened.set(false)"
    >
      @if (opened()) {
        <div
          class="sticky top-0 flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-2"
        >
          <h2 id="news-preview-heading" class="text-base font-semibold">Aperçu</h2>
          <button
            #closeButton
            id="news-preview-close"
            type="button"
            class="min-h-11 rounded-xl border border-line-strong px-3.5 text-sm font-medium text-navy"
            (click)="close()"
          >
            Fermer
          </button>
        </div>
        <article
          id="news-preview-article"
          class="flex flex-col gap-3 p-4"
          [attr.lang]="language()"
          [attr.dir]="language() === 'ar' ? 'rtl' : 'ltr'"
        >
          @if (card().cover; as cover) {
            <ui-image class="block overflow-hidden rounded-xl" [image]="cover" />
          }
          <p class="text-sm font-medium text-blue">{{ card().date }}</p>
          <h3 class="text-[24px] leading-tight font-extrabold ltr:font-heading">
            {{ card().title }}
          </h3>
          <p class="font-medium text-gray">{{ card().summary }}</p>
          <div
            id="body-preview"
            class="flex flex-col gap-3 leading-relaxed [&_a]:text-blue [&_a]:underline [&_ol]:list-decimal [&_ol]:ps-5 [&_ul]:list-disc [&_ul]:ps-5"
            [innerHTML]="bodyHtml()"
          ></div>
        </article>
        <section
          aria-labelledby="share-label"
          class="flex flex-col gap-2 border-t border-line bg-sand p-4"
        >
          <h3 id="share-label" class="text-sm font-medium text-gray">
            Aperçu du partage (WhatsApp, Facebook), version enregistrée
          </h3>
          @if (share(); as p) {
            <div id="share-preview" class="flex gap-3 rounded-field bg-success-bg p-2.5">
              @if (p.image; as image) {
                <img [src]="image.url" alt="" class="size-18 shrink-0 rounded-lg object-cover" />
              }
              <span class="flex min-w-0 flex-col gap-0.5">
                <span
                  id="share-title"
                  class="text-sm font-semibold"
                  [attr.lang]="p.title ? language() : 'fr'"
                  [attr.dir]="p.title && language() === 'ar' ? 'rtl' : 'ltr'"
                  >{{ p.title ?? '[Titre manquant]' }}</span
                >
                <span
                  id="share-description"
                  class="text-[13px] leading-snug text-gray"
                  [attr.lang]="p.description ? language() : 'fr'"
                  [attr.dir]="p.description && language() === 'ar' ? 'rtl' : 'ltr'"
                  >{{ p.description ?? '[Résumé manquant]' }}</span
                >
                <span dir="ltr" class="truncate text-xs text-success">{{ p.url }}</span>
              </span>
            </div>
          } @else {
            <p class="text-sm text-gray">L’aperçu apparaît après le premier enregistrement.</p>
          }
        </section>
      }
    </dialog>
  `,
})
export class NewsPreview {
  readonly card = input.required<UiNewsCardContent>();
  readonly language = input.required<Language>();
  readonly bodyHtml = input.required<string>();
  readonly share = input.required<SharePreview | null>();

  protected readonly opened = signal(false);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly closeButton = viewChild<ElementRef<HTMLButtonElement>>('closeButton');
  private readonly injector = inject(Injector);

  /** La boîte s'ouvre une fois son contenu rendu : elle a alors son titre, et le focus va sur « Fermer ». */
  open(): void {
    this.opened.set(true);
    afterNextRender(
      () => {
        this.dialog().nativeElement.showModal?.();
        this.closeButton()?.nativeElement.focus();
      },
      { injector: this.injector },
    );
  }

  close(): void {
    this.dialog().nativeElement.close?.();
    this.opened.set(false);
  }
}
