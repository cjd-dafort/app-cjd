import { UndoToast, restoreFocus } from '../../shared/undo-toast';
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
    restoreFocus();
  });
}

/** Message d'un refus, avec « Annuler » pendant 8 secondes (SPEC 013.8). */
export function offerRejectionUndo(
  toast: UndoToast,
  service: CashService,
  message: string,
  item: BulkItem,
): void {
  toast.show(message, async () => {
    try {
      await service.undoRejection(item.id, item.version);
      toast.show('Refus annulé.');
    } catch (error) {
      toast.fail(cashError(error));
    }
    service.undone.update((n) => n + 1);
    service.changed();
    restoreFocus();
  });
}
