import { ComponentFixture, TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../../testing/axe';
import {
  ActivityFilters,
  INITIAL_FILTER,
  SEARCH_DELAY_MS,
  isInitial,
  isReversed,
  toQuery,
} from './activity-filters';
import { CHOICES, NOW } from './activity.testing';

describe('ActivityFilters (SPEC 011.1, FR-015 à FR-019)', () => {
  let fixture: ComponentFixture<ActivityFilters>;
  let root: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(ActivityFilters);
    fixture.componentRef.setInput('filter', INITIAL_FILTER);
    fixture.componentRef.setInput('choices', CHOICES);
    fixture.detectChanges();
    root = fixture.nativeElement as HTMLElement;
  });
  afterEach(() => vi.useRealTimers());

  const field = <T extends HTMLElement>(name: string) =>
    root.querySelector(`[aria-label="${name}"]`) as T;
  const filter = () => fixture.componentInstance.filter();

  function choose(name: string, value: string): void {
    const select = field<HTMLSelectElement>(name);
    select.value = value;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }
  function type(value: string): HTMLInputElement {
    const input = field<HTMLInputElement>('Rechercher');
    input.value = value;
    input.dispatchEvent(new Event('input'));
    return input;
  }
  const resetButton = () =>
    [...root.querySelectorAll('button')].find((b) => b.textContent!.includes('Réinitialiser'));

  it('choix proposés ; 30 derniers jours à l’ouverture, sans « Réinitialiser »', () => {
    const labels = (name: string) =>
      [...field(name).querySelectorAll('option')].map((o) => o.textContent!.trim());
    expect(labels('Personne')).toEqual([
      'Toutes les personnes',
      'Fatoumata N.',
      'Activités automatiques',
    ]);
    expect(labels('Domaine')).toEqual(['Tous les domaines', 'Contenu', 'Caisse']);
    expect(labels('Période')).toEqual([
      '7 derniers jours',
      '30 derniers jours',
      '3 derniers mois',
      '12 derniers mois',
      'Tout le journal',
      'Période personnalisée',
    ]);
    expect(field<HTMLSelectElement>('Période').value).toBe('DAYS_30');
    expect(resetButton()).toBeUndefined();
  });

  it('les filtres se cumulent ; « Réinitialiser » rend l’état d’ouverture', () => {
    choose('Personne', 'u2');
    choose('Domaine', 'CASH');
    choose('Période', 'ALL');
    expect(filter()).toEqual({ ...INITIAL_FILTER, person: 'u2', domain: 'CASH', period: 'ALL' });
    resetButton()!.click();
    fixture.detectChanges();
    expect(filter()).toEqual(INITIAL_FILTER);
    expect(field<HTMLSelectElement>('Période').value).toBe('DAYS_30');
    expect(resetButton()).toBeUndefined();
  });

  it('recherche après une courte attente, une seule fois ; tout de suite à la sortie du champ', () => {
    vi.useFakeTimers();
    type('85');
    vi.advanceTimersByTime(SEARCH_DELAY_MS - 1);
    type('8500');
    vi.advanceTimersByTime(SEARCH_DELAY_MS - 1);
    expect(filter().search).toBe('');
    vi.advanceTimersByTime(1);
    expect(filter().search).toBe('8500');
    type('carte').dispatchEvent(new Event('change'));
    expect(filter().search).toBe('carte');
  });

  it('l’espace en fin de saisie reste dans le champ, mais n’est pas cherchée', () => {
    vi.useFakeTimers();
    const input = type('Dialla ');
    vi.advanceTimersByTime(SEARCH_DELAY_MS);
    fixture.detectChanges();
    expect(input.value).toBe('Dialla ');
    expect(toQuery(filter()).q).toBe('Dialla');
    expect(isInitial({ ...INITIAL_FILTER, search: '  ' })).toBe(true);
  });

  it('« Réinitialiser » rend le focus au premier filtre', () => {
    choose('Domaine', 'CASH');
    const focus = vi.spyOn(field('Personne'), 'focus');
    resetButton()!.click();
    expect(focus).toHaveBeenCalledOnce();
  });

  it('période personnalisée : part des jours affichés, champs « Du » et « Au »', () => {
    expect(root.querySelector('input[type=date]')).toBeNull();
    expect(root.querySelector('[role=alert]')!.matches(':empty')).toBe(true);
    choose('Période', 'CUSTOM');
    expect(filter().from < filter().to).toBe(true);
    const [from, to] = root.querySelectorAll<HTMLInputElement>('input[type=date]');
    expect(from.closest('label')!.textContent).toContain('Du');
    expect(to.closest('label')!.textContent).toContain('Au');
    from.value = '2999-01-01';
    from.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(root.querySelector('[role=alert]')!.textContent!.trim()).toBe(
      'La date de début est après la date de fin.',
    );
    expect(root.querySelector('input[type=date]')!.getAttribute('aria-invalid')).toBe('true');
    choose('Période', 'DAYS_7');
    expect(filter()).toEqual({ ...INITIAL_FILTER, period: 'DAYS_7' });
  });

  it('conversion pour l’API', () => {
    expect(toQuery(INITIAL_FILTER, NOW)).toEqual({
      from: '2026-11-15',
      to: '2026-12-14',
      userId: '',
      automatic: false,
      domain: '',
      q: '',
    });
    const automatic = toQuery({ ...INITIAL_FILTER, person: 'AUTOMATIC', period: 'ALL' }, NOW);
    expect(automatic).toMatchObject({ userId: '', automatic: true, from: '', to: '' });
    expect(isInitial({ ...INITIAL_FILTER, search: 'x' })).toBe(false);
    const custom = { ...INITIAL_FILTER, period: 'CUSTOM' as const, from: '2026-12-02' };
    expect(isReversed({ ...custom, to: '2026-12-01' })).toBe(true);
    expect(isReversed({ ...custom, to: '2026-12-02' })).toBe(false);
    expect(isReversed(custom)).toBe(false);
  });

  it('accessibilité (axe-core), période inversée comprise', async () => {
    await verifyAccessibility(root);
    fixture.componentRef.setInput('filter', {
      ...INITIAL_FILTER,
      period: 'CUSTOM',
      from: '2026-12-02',
      to: '2026-12-01',
    });
    fixture.detectChanges();
    await verifyAccessibility(root);
  });
});
