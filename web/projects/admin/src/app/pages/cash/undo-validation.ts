import { UndoToast } from '../../shared/undo-toast';
import { BulkItem } from './cash.models';
import { CashService, cashError } from './cash.service';

/**
 * Message d'une validation, avec « Annuler » (SPEC 011.3, US3) : une dépense, ou toutes celles d'une validation
 * groupée. L'annulation peut partir après un changement d'écran : elle ne dépend que des services.
 */
export function offerUndo(
  toast: UndoToast,
  service: CashService,
  message: string,
  items: BulkItem[],
): void {
  toast.show(message, async () => {
    try {
      if (items.length === 1) {
        await service.undoValidation(items[0].id, items[0].version);
      } else {
        await service.undoValidations(items);
      }
      toast.show('Validation annulée.');
    } catch (error) {
      // Rien n'est présenté comme annulé ; les écrans relisent l'état réel.
      toast.fail(cashError(error));
    }
    service.undone.update((n) => n + 1);
    service.changed();
    // Le bouton « Annuler » a disparu : le focus ne doit pas tomber sur la page (US4).
    setTimeout(() => {
      if (document.activeElement === document.body) {
        (
          document.getElementById('decision-status') ??
          document.querySelector<HTMLElement>('ui-data-list > section, main')
        )?.focus();
      }
    });
  });
}
