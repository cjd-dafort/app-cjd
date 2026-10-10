import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { BoPublishBar } from './bo-publish-bar';

@Component({
  imports: [BoPublishBar],
  template: `<form id="f" (submit)="saved = saved + 1; $event.preventDefault()"></form>
    <bo-publish-bar
      label="Actions"
      formId="f"
      [busy]="busy()"
      (preview)="previews = previews + 1"
      (publish)="publishes = publishes + 1"
    />`,
})
class Host {
  busy = signal(false);
  previews = 0;
  publishes = 0;
  saved = 0;
}

describe('BoPublishBar', () => {
  it('émet aperçu et publication ; « Enregistrer » soumet le formulaire désigné', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    (root.querySelector('#button-preview') as HTMLButtonElement).click();
    (root.querySelector('#button-publish') as HTMLButtonElement).click();

    expect(fixture.componentInstance.previews).toBe(1);
    expect(fixture.componentInstance.publishes).toBe(1);
    expect(root.querySelector('#button-save')?.getAttribute('form')).toBe('f');
    expect(root.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe('Actions');
    await verifyAccessibility(root);
  });

  it('signale un traitement en cours par aria-disabled, sans retirer le focus', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.busy.set(true);
    fixture.detectChanges();

    const publish = (fixture.nativeElement as HTMLElement).querySelector(
      '#button-publish',
    ) as HTMLButtonElement;
    expect(publish.getAttribute('aria-disabled')).toBe('true');
    expect(publish.disabled).toBe(false);
  });
});
