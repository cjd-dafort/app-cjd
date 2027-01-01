import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { UiMembershipCardVerso } from './membership-card-verso';
import type { UiCardClub, UiCardHolder } from './membership-card.models';

export type { UiCardClub, UiCardHolder } from './membership-card.models';

/**
 * Aperçu de la carte de membre, recto ou verso, d'après la planche `Carte-Membre` (10 unités = 1 mm, carte de 856 ×
 * 540 unités). La carte prend toute la largeur de son conteneur ; ses dimensions suivent en unités de conteneur. Le
 * fichier imprimé est produit par l'API : cet aperçu ne sert qu'à l'écran.
 */
@Component({
  selector: 'ui-membership-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiMembershipCardVerso],
  styleUrl: './membership-card.css',
  template: `
    <div class="frame">
      @if (face() === 'recto') {
        <div class="card recto" role="img" [attr.aria-label]="label()">
          <span class="disc" aria-hidden="true"></span>
          <span class="logo l1">
            @if (club().logoUrl; as logo) {
              <img [src]="logo" alt="" />
            }
          </span>
          <span class="club-fr">{{ club().nameFr }}</span>
          <span class="club-ar" lang="ar">{{ club().nameAr }}</span>
          <span class="kind"
            ><span class="kind-fr">CARTE DE MEMBRE</span
            ><span class="kind-ar" lang="ar">بطاقة عضو</span></span
          >
          <span class="photo">
            @if (holder().photoUrl; as photo) {
              <img
                [src]="photo"
                alt=""
                [class.placed]="holder().photoStyle"
                [style]="holder().photoStyle ?? {}"
              />
            } @else {
              <span class="initials">{{ holder().initials }}</span>
            }
          </span>
          <span class="name">{{ holder().name }}</span>
          <span class="fields">
            <span
              ><span class="flabel">Catégorie · <span lang="ar">الفئة</span></span
              ><span class="fvalue">{{ holder().categoryLabel || '—' }}</span></span
            >
            <span
              ><span class="flabel">N° de membre · <span lang="ar">رقم العضوية</span></span
              ><span class="fvalue">{{ holder().memberNumber }}</span></span
            >
            <span
              ><span class="flabel">Valable jusqu’au · <span lang="ar">صالحة حتى</span></span
              ><span class="fvalue">{{ holder().validUntil }}</span></span
            >
          </span>
          @if (holder().qr; as qr) {
            <span class="qr">
              <svg
                [attr.viewBox]="'0 0 ' + qr.size + ' ' + qr.size"
                shape-rendering="crispEdges"
                aria-hidden="true"
              >
                <path fill="currentColor" [attr.d]="qr.path" />
              </svg>
            </span>
          } @else {
            <span class="qr pending">QR à venir</span>
          }
          <span class="code">{{ holder().code ?? '····-····-····' }}</span>
          <span class="scan">Scannez pour vérifier<br /><span lang="ar">امسح للتحقق</span></span>
          <span class="band" aria-hidden="true"></span>
        </div>
      } @else {
        <ui-membership-card-verso [holder]="holder()" [club]="club()" [label]="label()" />
      }
    </div>
  `,
})
export class UiMembershipCard {
  readonly face = input<'recto' | 'verso'>('recto');
  readonly holder = input.required<UiCardHolder>();
  readonly club = input.required<UiCardClub>();

  protected readonly label = computed(() => {
    const h = this.holder();
    return this.face() === 'recto'
      ? `Recto de la carte de membre de ${h.name}, ${h.memberNumber}, valable jusqu’au ${h.validUntil}`
      : `Verso de la carte de membre : attestation` +
          (h.code ? `, vérification par le code ${h.code}` : '');
  });
}
