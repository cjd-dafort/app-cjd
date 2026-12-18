import { Component, computed, inject, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { UiIcon } from 'ui';
import { CardPanel } from './card-panel';

/** Carte d'un membre en plein écran (planche BO-Mobile-Carte) ; ouverte depuis la liste, la fiche ou les cotisations. */
@Component({
  selector: 'bo-member-card',
  imports: [RouterLink, UiIcon, CardPanel],
  template: `
    <main class="flex min-h-full flex-col">
      <header
        class="flex min-h-[60px] shrink-0 items-center gap-1 border-b border-line bg-white ps-1 pe-2 lg:px-8"
      >
        <a
          routerLink="/cards"
          aria-label="Retour aux cartes de membre"
          class="flex size-11 items-center justify-center text-ink"
        >
          <ui-icon name="chevron" [size]="22" class="rotate-180" />
        </a>
        <h1 class="grow font-body text-[17px] font-semibold text-ink">{{ title() }}</h1>
      </header>
      <div class="mx-auto flex w-full max-w-[480px] flex-col px-4 pt-4 pb-28">
        @if (memberId(); as id) {
          <bo-card-panel [memberId]="id" [showTitle]="false" />
        }
      </div>
    </main>
  `,
})
export class MemberCardPage {
  private readonly panel = viewChild(CardPanel);
  readonly memberId = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((params) => params.get('memberId'))),
  );
  protected readonly title = computed(() => {
    const name = this.panel()?.view()?.member.name;
    return name ? `Carte de ${name}` : 'Carte de membre';
  });
}
