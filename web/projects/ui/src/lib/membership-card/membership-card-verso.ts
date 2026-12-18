import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { UiCardClub, UiCardHolder } from './membership-card.models';

/** Verso de la carte (planche `Carte-Membre`) : attestation FR / AR, vérification, récépissé, contact. */
@Component({
  selector: 'ui-membership-card-verso',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './membership-card-verso.css',
  template: `
    <div class="frame">
      <div class="card verso" role="img" [attr.aria-label]="label()">
        <span class="head">
          <span class="head-start">
            <span class="logo l2">
              @if (club().logoUrl; as logo) {
                <img [src]="logo" alt="" />
              }
            </span>
            <span class="head-fr">C.J.D · Soutien scolaire</span>
          </span>
          <span class="head-ar" lang="ar">{{ club().nameAr }}</span>
        </span>
        <p class="att-fr">
          Cette carte atteste que son titulaire est membre du {{ club().nameFr }} pour l’exercice
          {{ holder().fiscalYearLabel }}. Elle est strictement personnelle.
        </p>
        <p class="att-ar" lang="ar" dir="rtl">
          تشهد هذه البطاقة بأن حاملها عضو في {{ club().nameAr }} للسنة
          <span dir="ltr">{{ holder().fiscalYearLabel }}</span
          >. وهي بطاقة شخصية.
        </p>
        <span class="verify">
          <span class="v-title"
            >Vérifier cette carte · <span lang="ar">التحقق من البطاقة</span></span
          >
          <span class="v-text"
            >Scannez le QR code au recto, ou ouvrez <strong>{{ club().domain }}/verifier</strong> et
            saisissez :</span
          >
          <span class="v-code">{{ holder().code ?? '····-····-····' }}</span>
        </span>
        <span class="foot">
          <span>Récépissé {{ club().receipt }}<br />Carte trouvée ? {{ club().phone }}</span>
          <span lang="ar" dir="rtl">إذا وجدت هذه البطاقة<br />يرجى الاتصال بالنادي</span>
        </span>
        <span class="band" aria-hidden="true"></span>
      </div>
    </div>
  `,
})
export class UiMembershipCardVerso {
  readonly holder = input.required<UiCardHolder>();
  readonly club = input.required<UiCardClub>();
  readonly label = input.required<string>();
}
