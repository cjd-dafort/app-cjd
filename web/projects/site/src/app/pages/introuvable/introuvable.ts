import { Component, inject, RESPONSE_INIT } from '@angular/core';

@Component({
  selector: 'cjd-introuvable',
  template: `
    <main class="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 class="text-3xl font-extrabold text-nuit">Page introuvable</h1>
      <p class="mt-2" lang="ar" dir="rtl">الصفحة غير موجودة</p>
      <p class="mt-6">
        <a href="/fr" class="text-bleu underline">Accueil</a> ·
        <a href="/ar" class="text-bleu underline">الرئيسية</a>
      </p>
    </main>
  `,
})
export class Introuvable {
  constructor() {
    // Côté serveur : vrai code HTTP 404 (référencement).
    const reponse = inject(RESPONSE_INIT, { optional: true });
    if (reponse) reponse.status = 404;
  }
}
