import { Location } from '@angular/common';
import { Directive, inject, input } from '@angular/core';

/**
 * Lien vers une section (SPEC 027, FR-014) : `<a cjdAnchor="contact">` donne `/ar#contact` sur la page arabe. Un simple
 * `href="#contact"` se résout par rapport à `<base href="/">` : il mène à « / », que le serveur redirige vers la langue du
 * navigateur, donc parfois vers l'autre langue. L'adresse complète est dans le HTML du serveur et marche sans JavaScript.
 */
@Directive({ selector: 'a[cjdAnchor]', host: { '[attr.href]': 'href()' } })
export class AnchorLink {
  private readonly location = inject(Location);

  /** Identifiant de la section, sans « # ». */
  readonly cjdAnchor = input.required<string>();
  /** Page qui contient la section (`/fr`) ; vide : la page affichée, avec ses paramètres (aperçu). */
  readonly anchorPage = input('');

  protected href(): string {
    return `${this.anchorPage() || this.location.path()}#${this.cjdAnchor()}`;
  }
}
