import { Component, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { Crop } from '../media.models';
import { CropFrame } from './media-crop';
import { MediaCropPage } from './media-crop-page';

@Component({
  imports: [MediaCropPage],
  template: `
    <ui-media-crop-page
      source="/api/admin/media/abc/preview"
      [width]="900"
      [height]="600"
      [frames]="frames"
      breadcrumb="Bureau"
      [preview]="preview"
      (validate)="valid.push($event)"
      (cancel)="canceled = canceled + 1"
    />
    <ng-template #preview><p id="projected">Aperçu</p></ng-template>
  `,
})
class Host {
  readonly page = viewChild(MediaCropPage);
  readonly frames: CropFrame[] = [{ id: 'crop', label: 'Portrait', ratio: '1:1', initial: null }];
  readonly valid: Record<string, Crop | null>[] = [];
  canceled = 0;
}

describe('MediaCropPage (portrait sur ordinateur, SPEC 033)', () => {
  function open() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const button = (name: string) =>
      [...root.querySelectorAll('button')].find(
        (b) => b.textContent!.trim() === name || b.getAttribute('aria-label') === name,
      )!;
    const press = (name: string) => {
      button(name).click();
      fixture.detectChanges();
    };
    return { fixture, root, button, press, host: fixture.componentInstance };
  }

  it('cadre rond, aide et aperçu de l’écran appelant', async () => {
    const { root, button } = open();

    expect(root.querySelector('[data-testid=round-frame]')).not.toBeNull();
    expect(root.querySelector('#projected')).not.toBeNull();
    expect(root.textContent).toContain('Glissez la photo pour bien placer le visage.');
    expect(button('Recentrer').getAttribute('aria-disabled')).toBe('true');
    expect(button('Déplacer vers le haut').getAttribute('aria-disabled')).toBe('true');
    await verifyAccessibility(root);
  });

  it('« Annuler » sans changement sort ; avec un changement, pose la question', () => {
    const { root, press, host } = open();
    press('Annuler');
    expect(host.canceled).toBe(1);

    press('Agrandir');
    press('Annuler');
    expect(root.textContent).toContain('L’abandonner ?');
    press('Continuer');
    expect(host.canceled).toBe(1);
    press('Utiliser ce cadrage');
    expect(host.valid[0]['crop']).not.toBeNull();
  });

  it('remplacée puis fermée, la page rend le défilement au fond', () => {
    const first = TestBed.createComponent(Host);
    first.detectChanges();
    const second = TestBed.createComponent(Host);
    second.detectChanges();

    first.destroy();
    expect(document.body.style.overflow).toBe('hidden');
    second.destroy();
    expect(document.body.style.overflow).toBe('');
  });
});
