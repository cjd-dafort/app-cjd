import { ContactType, SiteLanguage } from './messages.models';

/** Ce qu'il faut d'un message pour y répondre. */
export interface Replyable {
  name: string;
  contact: string;
  contactType: ContactType;
  language: SiteLanguage;
}

/** Formule d'accueil dans la langue du message (R-11) ; l'éditeur la relit et l'envoie lui-même. */
export function greeting(message: Replyable, association: string): string {
  return message.language === 'AR'
    ? `مرحبا ${message.name}، شكرا على رسالتك إلى ${association}.`
    : `Bonjour ${message.name}, merci pour votre message envoyé à ${association}.`;
}

/** WhatsApp, si le contact est un téléphone (numéro international sans « + ») ; sinon `null`. */
export function whatsappLink(message: Replyable, association: string): string | null {
  if (message.contactType !== 'PHONE') {
    return null;
  }
  const number = message.contact.replace(/\D/g, '');
  return `https://wa.me/${number}?text=${encodeURIComponent(greeting(message, association))}`;
}

/** Application e-mail, si le contact est une adresse ; sinon `null`. */
export function mailtoLink(message: Replyable, association: string): string | null {
  if (message.contactType !== 'EMAIL') {
    return null;
  }
  const subject =
    message.language === 'AR' ? `رسالتك إلى ${association}` : `Votre message à ${association}`;
  return (
    `mailto:${message.contact.replace(/[%?&,;]/g, encodeURIComponent)}?subject=${encodeURIComponent(subject)}` +
    `&body=${encodeURIComponent(greeting(message, association))}`
  );
}

/** Appel téléphonique, si le contact est un téléphone ; sinon `null`. */
export function callLink(message: Replyable): string | null {
  return message.contactType === 'PHONE' ? `tel:${message.contact}` : null;
}
