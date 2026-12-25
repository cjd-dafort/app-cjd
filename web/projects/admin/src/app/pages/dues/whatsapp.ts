import { DueMessage } from './dues.models';
import { DuesService } from './dues.service';

export const NO_PHONE = 'Ce membre n’a pas de numéro de téléphone.';

/** Le navigateur a refusé la fenêtre de WhatsApp. */
export class PopupBlockedError extends Error {}

/**
 * Ouvre WhatsApp sur un message prêt, sans rien envoyer. La fenêtre s'ouvre dans le geste de la personne
 * (sinon le navigateur la bloque), son adresse est posée à la réponse. Rend `false` si le membre n'a pas de téléphone.
 * Avec `popupRequired`, une fenêtre bloquée lève `PopupBlockedError` avant tout appel à `read`.
 */
export async function openWhatsapp(
  doc: Document,
  read: () => Promise<Pick<DueMessage, 'whatsappUrl'>>,
  popupRequired = false,
): Promise<boolean> {
  const view = doc.defaultView;
  const popup = view?.open('', '_blank') ?? null;
  if (popup) {
    popup.opener = null;
  } else if (popupRequired) {
    throw new PopupBlockedError();
  }
  try {
    const { whatsappUrl } = await read();
    if (!whatsappUrl) {
      popup?.close();
      return false;
    }
    if (popup) {
      popup.location.href = whatsappUrl;
    } else {
      view?.open(whatsappUrl, '_blank', 'noopener');
    }
    return true;
  } catch (error) {
    popup?.close();
    throw error;
  }
}

/**
 * Envoi d'un reçu (US2-8) : au téléphone, partage natif du PDF avec le message ; sinon WhatsApp s'ouvre sur le message,
 * le PDF se joint à la main. Rend `false` si le membre n'a pas de téléphone.
 */
export async function sendReceipt(
  doc: Document,
  service: DuesService,
  payment: { id: string; receiptNumber: string },
): Promise<boolean> {
  const nav = doc.defaultView?.navigator;
  const name = `recu-${payment.receiptNumber}.pdf`;
  const type = 'application/pdf';
  if (!nav?.canShare?.({ files: [new File([], name, { type })] })) {
    return openWhatsapp(doc, () => service.receiptMessage(payment.id));
  }
  const [message, pdf] = await Promise.all([
    service.receiptMessage(payment.id),
    service.receipt(payment.id),
  ]);
  try {
    await nav.share({ files: [new File([pdf], name, { type })], text: message.text });
  } catch (error) {
    // Partage refermé par la personne : rien à signaler.
    if ((error as DOMException)?.name !== 'AbortError') {
      throw error;
    }
  }
  return true;
}
