import { SettingGroup } from './settings.models';

/** Texte d'un champ à l'écran (le backoffice est en français seulement, spec technique §9.2). */
export interface LabelField {
  label: string;
  /** Aide sous le champ. */
  help?: string;
  /** Exemple de format affiché dans le champ vide. */
  example?: string;
  /** Champ saisi en arabe : écrit de droite à gauche. */
  arabic?: boolean;
  optional?: boolean;
}

export const LABELS: Record<string, LabelField> = {
  donation_bankily: { label: 'Numéro Bankily', example: 'ex. 22 22 22 22' },
  donation_masrvi: { label: 'Numéro Masrvi', example: 'ex. 22 22 22 22' },
  donation_beneficiary: { label: 'Nom du bénéficiaire' },
  main_phone: { label: 'Téléphone principal (WhatsApp)', example: 'ex. 22 22 22 22' },
  secondary_phone: { label: 'Second téléphone', example: 'ex. 22 22 22 22', optional: true },
  email_public: { label: 'E-mail public' },
  messages_recipient_email: {
    label: 'Recevoir les messages du formulaire sur',
    help: 'Une copie de chaque message est envoyée à cette adresse. Les messages restent toujours consultables dans le backoffice.',
  },
  facebook: { label: 'Facebook', example: 'facebook.com/…' },
  linkedin: { label: 'LinkedIn', example: 'linkedin.com/company/…' },
  youtube: { label: 'YouTube', example: 'youtube.com/@…', optional: true },
  registration_receipt: { label: 'Récépissé' },
  creation_date: { label: 'Date de création' },
  headquarters_fr: { label: 'Siège' },
  headquarters_ar: { label: 'المقر', arabic: true },
  name_fr: { label: 'Nom de l’association (français)' },
  name_ar: { label: 'Nom de l’association (arabe)', arabic: true },
  logo: { label: 'Logo' },
};

export const TITLES_GROUPS: Record<SettingGroup, string> = {
  DONATIONS: 'Dons par mobile',
  CONTACT: 'Contact',
  SOCIAL: 'Réseaux et notifications',
  ASSOCIATION: 'Association',
};

/** Ordre des sections de la maquette « BO mobile · Paramètres ». */
export const ORDER_GROUPS: SettingGroup[] = ['DONATIONS', 'CONTACT', 'SOCIAL', 'ASSOCIATION'];
