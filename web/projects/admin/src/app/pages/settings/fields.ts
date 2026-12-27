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
  /** Libellé et aide de `BO-PC-Parametres`, quand ils diffèrent de ceux du téléphone (SPEC 031, R7). */
  desktop?: Pick<LabelField, 'label' | 'help' | 'optional'>;
}

export const LABELS: Record<string, LabelField> = {
  donation_bankily: {
    half: true,
    desktop: { label: 'Numéro Bankily', help: 'Vide : affiche [NUMÉRO BANKILY]' },
    label: 'Numéro Bankily',
    example: 'ex. 22 22 22 22',
  },
  donation_masrvi: {
    half: true,
    desktop: { label: 'Numéro Masrvi', help: 'Vide : affiche [NUMÉRO MASRVI]' },
    label: 'Numéro Masrvi',
    example: 'ex. 22 22 22 22',
  },
  donation_beneficiary: {
    desktop: {
      label: 'Nom du bénéficiaire',
      help: 'Tel qu’il apparaît dans l’application de paiement.',
    },
    label: 'Nom du bénéficiaire',
  },
  main_phone: {
    desktop: { label: 'Téléphone principal, aussi WhatsApp' },
    label: 'Téléphone principal (WhatsApp)',
    example: 'ex. 22 22 22 22',
    half: true,
  },
  secondary_phone: {
    desktop: { label: 'Second téléphone' },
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
  facebook: {
    half: true,
    desktop: { label: 'Page Facebook' },
    label: 'Facebook',
    example: 'facebook.com/…',
  },
  linkedin: {
    half: true,
    desktop: { label: 'Page LinkedIn' },
    label: 'LinkedIn',
    example: 'linkedin.com/company/…',
  },
  youtube: {
    desktop: {
      label: 'Chaîne YouTube',
      optional: true,
      help: 'Vide : l’icône n’apparaît pas sur le site.',
    },
    label: 'YouTube',
    example: 'youtube.com/@…',
    optional: true,
  },
  registration_receipt: { label: 'Récépissé', half: true },
  creation_date: { label: 'Date de création', half: true },
  headquarters_fr: { label: 'Siège', half: true },
  headquarters_ar: { label: 'المقر', arabic: true, half: true },
  name_fr: { desktop: { label: 'Nom' }, label: 'Nom de l’association (français)', half: true },
  name_ar: {
    desktop: { label: 'الاسم' },
    label: 'Nom de l’association (arabe)',
    arabic: true,
    half: true,
  },
  logo: { desktop: { label: 'Remplacer le logo' }, label: 'Logo' },
};

export const TITLES_GROUPS: Record<SettingGroup, string> = {
  DONATIONS: 'Dons par mobile',
  CONTACT: 'Contact',
  SOCIAL: 'Réseaux et notifications',
  ASSOCIATION: 'Association',
};

/** Titres qui diffèrent sur `BO-Mobile-Parametres`. */
export const MOBILE_TITLES: Partial<Record<SettingGroup, string>> = { SOCIAL: 'Réseaux sociaux' };

/** Champs que la planche du téléphone range dans une autre section que celle de l'API. */
export const MOBILE_PLACEMENT: Record<string, SettingGroup> = {
  messages_recipient_email: 'CONTACT',
  headquarters_fr: 'ASSOCIATION',
  headquarters_ar: 'ASSOCIATION',
};

/** Ordre des sections de la maquette « BO mobile · Paramètres ». */
export const ORDER_GROUPS: SettingGroup[] = ['DONATIONS', 'CONTACT', 'SOCIAL', 'ASSOCIATION'];

/** Ordre de `BO-PC-Parametres` : Dons et Contact, puis Association et Réseaux. */
export const DESKTOP_ORDER_GROUPS: SettingGroup[] = [
  'DONATIONS',
  'CONTACT',
  'ASSOCIATION',
  'SOCIAL',
];
