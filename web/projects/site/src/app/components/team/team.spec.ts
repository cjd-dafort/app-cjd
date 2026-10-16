import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTransloco, TranslocoService } from '@jsverse/transloco';
import { verifyAccessibility } from '../../testing/axe';
import { DictionaryLoader } from '../../transloco-loader';
import { TeamAudience, TeamMember, TeamPartner } from '../../team/team.models';
import { Audiences } from './audiences';
import { Partners } from './partners';
import { Team } from './team';

async function wait(fixture: ComponentFixture<unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

async function create<T>(component: Type<T>, input: string, value: unknown, language = 'fr') {
  const transloco = TestBed.inject(TranslocoService);
  transloco.setActiveLang(language);
  await new Promise<void>((resolve) => transloco.load(language).subscribe(() => resolve()));
  const fixture = TestBed.createComponent(component);
  fixture.componentRef.setInput(input, value);
  fixture.detectChanges();
  await wait(fixture);
  return fixture.nativeElement as HTMLElement;
}

const IMAGE = {
  src: '/media/p.jpg',
  srcsetWebp: '',
  srcsetJpeg: '',
  width: 400,
  height: 400,
  alt: '',
  missingAlt: true,
};

beforeEach(() => {
  TestBed.configureTestingModule({
    providers: [
      provideTransloco({
        config: { availableLangs: ['fr', 'ar'], defaultLang: 'fr', reRenderOnLangChange: true },
        loader: DictionaryLoader,
      }),
    ],
  });
});

describe('Team (« L’équipe »)', () => {
  const members: TeamMember[] = [
    { id: 'a', name: 'Cissé Yamodou', role: 'Président', portrait: IMAGE },
    { id: 'b', name: 'Salou Camara', role: null, portrait: null },
  ];

  it('affiche portrait ou initiales sur fond bleu, nom et fonction (US1.5)', async () => {
    const root = await create(Team, 'members', members);

    expect(root.querySelector('#team-title')!.textContent).toContain("L'équipe");
    const items = root.querySelectorAll('li');
    expect(items[0].querySelector('img')!.getAttribute('alt')).toBe('Cissé Yamodou');
    expect(items[0].textContent).toContain('Président');
    expect(items[1].querySelector('img')).toBeNull();
    expect(items[1].querySelector('[aria-hidden="true"]')!.textContent!.trim()).toBe('SC');
    expect(items[1].querySelector('[aria-hidden="true"]')!.className).toContain('bg-blue');
  });

  it('n’affiche pas une fonction vide (jamais de repli sur l’autre langue)', async () => {
    const root = await create(Team, 'members', members, 'ar');

    expect(root.querySelectorAll('li')[1].querySelectorAll('p').length).toBe(1);
    expect(root.querySelector('#team-title')!.textContent).toContain('الفريق');
  });

  it('sans membre : un repère', async () => {
    const root = await create(Team, 'members', []);
    expect(root.querySelector('#team-placeholder')!.textContent).toContain('[À CONFIRMER]');
  });

  it('est accessible', async () => {
    await verifyAccessibility(await create(Team, 'members', members));
  });
});

describe('Partners (« Ils nous accompagnent »)', () => {
  const partners: TeamPartner[] = [
    { id: 'a', name: 'AJDD', logo: IMAGE, link: null },
    { id: 'b', name: 'UDDS', logo: IMAGE, link: 'https://udds.example.org' },
  ];

  it('rend cliquable seulement un logo avec lien, dans un nouvel onglet (US2.2, US2.3)', async () => {
    const root = await create(Partners, 'partners', partners);

    const links = root.querySelectorAll('a');
    expect(links.length).toBe(1);
    expect(links[0].getAttribute('href')).toBe('https://udds.example.org');
    expect(links[0].getAttribute('target')).toBe('_blank');
    expect(links[0].getAttribute('rel')).toBe('noopener noreferrer');
    expect(links[0].textContent).toContain('nouvel onglet');
    expect(root.querySelectorAll('li')[0].querySelector('img')!.getAttribute('alt')).toBe('AJDD');
  });

  it('sans partenaire : un repère', async () => {
    const root = await create(Partners, 'partners', []);
    expect(root.querySelector('#partners-placeholder')!.textContent).toContain('[À CONFIRMER]');
  });

  it('est accessible', async () => {
    await verifyAccessibility(await create(Partners, 'partners', partners));
  });
});

describe('Audiences (« Devenir partenaire »)', () => {
  const audiences: TeamAudience[] = [
    { key: 'PUBLIC', title: 'Grand public', text: 'Un don finance les cours.' },
    { key: 'NGO', title: null, text: null },
    { key: 'COMPANY', title: 'Entreprises', text: null },
    { key: 'INSTITUTION', title: null, text: 'Nous travaillons avec la commission.' },
  ];

  it('une carte par public, un champ vide n’est pas affiché ni remplacé (US3.1, US3.4)', async () => {
    const root = await create(Audiences, 'audiences', audiences, 'ar');

    const cards = root.querySelectorAll('li');
    expect(cards.length).toBe(4);
    expect(cards[0].querySelector('h3')!.textContent).toContain('Grand public');
    expect(cards[1].querySelector('h3')).toBeNull();
    expect(cards[1].querySelector('.audience-placeholder')!.textContent).toContain('بانتظار');
    expect(cards[2].querySelector('p')).toBeNull();
    expect(cards[3].querySelector('h3')).toBeNull();
  });

  it('sans public : un repère', async () => {
    const root = await create(Audiences, 'audiences', []);
    expect(root.querySelector('#audiences-placeholder')!.textContent).toContain('[À CONFIRMER]');
  });

  it('est accessible', async () => {
    await verifyAccessibility(await create(Audiences, 'audiences', audiences));
  });
});
