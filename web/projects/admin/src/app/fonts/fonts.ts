import { Component, ViewEncapsulation } from '@angular/core';

/** Porte les `@font-face` du backoffice : créé par {@link loadFonts}, il n'affiche rien. */
@Component({
  selector: 'bo-fonts',
  template: '',
  styleUrl: './fonts.css',
  encapsulation: ViewEncapsulation.None,
})
export class Fonts {}
