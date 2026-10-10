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
  /** À partir de 1024 px, le champ se place à côté du suivant (paires de la maquette desktop : FR/AR, téléphones). */
  half?: boolean;
}

export const LABELS: Record<string, LabelField> = {
  donation_bankily: { label: 'Numéro Bankily', example: 'ex. 22 22 22 22' },
  donation_masrvi: { label: 'Numéro Masrvi', example: 'ex. 22 22 22 22' },
  donation_beneficiary: { label: 'Nom du bénéficiaire' },
  main_phone: { label: 'Téléphone principal (WhatsApp)', example: 'ex. 22 22 22 22', half: true },
  secondary_phone: {
    label: 'Second téléphone',
    example: 'ex. 22 22 22 22',
    optional: true,
    half: true,
  },
  email_public: { label: 'E-mail public' },
  messages_recipient_email: {
    label: 'Recevoir les messages du formulaire sur',
    help: 'Une copie de chaque message est envoyée à cette adresse. Les messages restent toujours consultables dans le backoffice.',
  },
  facebook: { label: 'Facebook', example: 'facebook.com/…' },
  linkedin: { label: 'LinkedIn', example: 'linkedin.com/company/…' },
  youtube: { label: 'YouTube', example: 'youtube.com/@…', optional: true },
  registration_receipt: { label: 'Récépissé', half: true },
  creation_date: { label: 'Date de création', half: true },
  headquarters_fr: { label: 'Siège', half: true },
  headquarters_ar: { label: 'المقر', arabic: true, half: true },
  name_fr: { label: 'Nom de l’association (français)', half: true },
  name_ar: { label: 'Nom de l’association (arabe)', arabic: true, half: true },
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
