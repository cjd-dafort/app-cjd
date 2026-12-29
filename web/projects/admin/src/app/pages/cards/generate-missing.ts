import { MemberSummary, currentFiscalYear } from '../dues/dues.models';
import { Card, cardState } from './cards.models';
import { CardsService } from './cards.service';

/**
 * Génère une à une (FR-003 : chacune au journal) les cartes des membres choisis qui peuvent en avoir une et n'en ont
 * pas pour l'exercice : à jour ou exemptés (SPEC 021, FR-002).
 */
export async function generateMissing(
  cards: CardsService,
  members: readonly MemberSummary[],
): Promise<{ done: number; failed: string[] }> {
  const { cards: existing } = await cards.list(currentFiscalYear());
  const of = (id: string): Card[] => existing.filter((c) => c.memberId === id);
  let done = 0;
  const failed: string[] = [];
  for (const member of members) {
    if (member.anonymized || cardState(of(member.id), member.dueStatus) !== 'TO_GENERATE') {
      continue;
    }
    try {
      await cards.generate(member.id);
      done++;
    } catch {
      failed.push(member.name);
    }
  }
  return { done, failed };
}
