import { TestBed } from '@angular/core/testing';
import { wait } from '../cash/cash.testing';
import { NewsPreview } from './news-preview';

describe('NewsPreview (SPEC 010.2, US1-6)', () => {
  it('s’ouvre avec son titre, son nom accessible et le focus sur « Fermer »', async () => {
    const fixture = TestBed.createComponent(NewsPreview);
    const root = fixture.nativeElement as HTMLElement;
    document.body.appendChild(root);
    fixture.componentRef.setInput('card', {
      isoDate: '2026-08-24',
      date: '24 août 2026',
      title: 'الدخول المدرسي',
      summary: 'ملخص',
      cover: null,
    });
    fixture.componentRef.setInput('language', 'ar');
    fixture.componentRef.setInput('bodyHtml', '<p>نص</p>');
    fixture.componentRef.setInput('share', {
      title: 'الدخول المدرسي',
      description: null,
      url: 'https://example.test/ar/actualites/x',
      image: null,
    });
    const dialog = root.querySelector('dialog')!;
    // jsdom n'a pas showModal : on relève l'état de la boîte au moment où elle s'ouvre.
    let namedWhenShown = false;
    dialog.showModal = () => {
      const id = dialog.getAttribute('aria-labelledby')!;
      namedWhenShown = dialog.querySelector(`#${id}`)?.textContent?.trim() === 'Aperçu';
      dialog.setAttribute('open', '');
    };
    fixture.detectChanges();

    fixture.componentInstance.open();
    await wait(fixture);

    expect(namedWhenShown).toBe(true);
    expect(document.activeElement?.id).toBe('news-preview-close');
    expect(root.querySelector('#share-title')!.getAttribute('lang')).toBe('ar');
    expect(root.querySelector('#share-description')!.getAttribute('lang')).toBe('fr');
    root.remove();
  });
});
