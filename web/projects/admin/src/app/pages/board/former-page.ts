import { Component, ElementRef, Injector, afterNextRender, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiAvatar, UiIcon } from 'ui';
import { messageError } from '../../auth/errors';
import { conflictMessage, conflictOf } from '../../shared/api-errors';
import { BoFormPage } from '../../shared/bo-form-page';
import { BoardMember, memberInitials } from './board.models';
import { BoardService } from './board.service';

/**
 * Anciens membres du bureau (SPEC 007.1, planches `BO-Mobile-Anciens` et `BO-PC-Anciens`) : « Réactiver » s'applique
 * tout de suite ; le nom ouvre la page du membre. « Années au bureau » (SPEC 033) suit la fonction.
 */
@Component({
  selector: 'bo-former-page',
  imports: [RouterLink, UiAvatar, UiIcon, BoFormPage],
  template: `
    <bo-form-page
      idPrefix="former"
      heading="Anciens membres du bureau"
      crumb="Anciens membres"
      parentLabel="Bureau et partenaires"
      parentLink="/board"
      [loading]="loading()"
      [message]="message()"
      [error]="error()"
    >
      <div class="flex max-w-[760px] flex-col gap-4">
        <p
          class="flex items-start gap-2.5 rounded-[14px] bg-neutral-bg px-3.5 py-3 text-[14.5px] leading-snug text-neutral"
        >
          <ui-icon name="info" [size]="20" class="shrink-0" />
          <span
            >Un ancien membre n’apparaît plus sur le site. Son nom reste dans l’historique et dans
            le journal d’activité.</span
          >
        </p>
        @if (loaded()) {
          @if (members().length === 0) {
            <p id="former-empty" class="text-gray">Aucun ancien membre.</p>
          } @else {
            <ul class="flex flex-col rounded-card border border-line bg-white px-4">
              @for (m of members(); track m.id) {
                <li
                  class="flex min-h-16 items-center gap-3 border-b border-line-soft py-2.5 last:border-b-0"
                >
                  <span aria-hidden="true"
                    ><ui-avatar
                      [initials]="initials(m.name)"
                      [name]="m.name"
                      [size]="40"
                      tone="neutral"
                  /></span>
                  <a
                    [id]="'former-' + m.id"
                    [routerLink]="['/board/members', m.id]"
                    class="flex min-h-11 min-w-0 grow flex-col justify-center gap-0.5"
                  >
                    <span class="text-[15px] font-semibold wrap-anywhere text-ink">{{
                      m.name
                    }}</span>
                    <span class="text-[13px] wrap-anywhere text-gray">{{ roleAndYears(m) }}</span>
                  </a>
                  <button
                    type="button"
                    [id]="'reactivate-' + m.id"
                    class="min-h-11 shrink-0 rounded-xl border-[1.5px] border-line bg-white px-3.5 text-[14.5px] font-medium text-navy disabled:opacity-60"
                    [disabled]="busy()"
                    (click)="reactivate(m)"
                  >
                    Réactiver<span class="sr-only"> {{ m.name }}</span>
                  </button>
                </li>
              }
            </ul>
          }
        }
      </div>
    </bo-form-page>
  `,
})
export class FormerPage {
  private readonly service = inject(BoardService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly members = signal<BoardMember[]>([]);
  protected readonly loading = signal(true);
  protected readonly loaded = signal(false);
  protected readonly busy = signal(false);
  protected readonly message = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly initials = memberInitials;

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      this.members.set(await this.service.members('FORMER'));
      this.loaded.set(true);
    } catch (e) {
      this.error.set(messageError(e));
    } finally {
      this.loading.set(false);
    }
  }

  protected async reactivate(member: BoardMember): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.message.set(null);
    try {
      await this.service.changeStatus(member.id, 'ACTIVE', member.version);
      this.members.update((all) => all.filter((m) => m.id !== member.id));
      this.message.set(
        `« ${member.name} » est de nouveau actif, en dernière place. Le site est à jour dans la minute.`,
      );
      // La ligne disparaît : le focus revient au titre plutôt qu'en haut du document.
      this.focusAfterRender('former-heading');
    } catch (e) {
      const conflict = conflictOf(e, 'Un autre utilisateur a modifié ce membre.');
      this.error.set(
        conflict
          ? `${conflictMessage(conflict, 'Ce membre')} La liste est à jour : réessayez.`
          : messageError(e),
      );
      if (conflict) {
        await this.load();
      }
      this.focusAfterRender('former-heading');
    } finally {
      this.busy.set(false);
    }
  }

  private focusAfterRender(id: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(`#${id}`)?.focus(), {
      injector: this.injector,
    });
  }

  protected roleAndYears(m: BoardMember): string {
    return [m.role.fr, m.termYears].filter(Boolean).join(' · ');
  }
}
