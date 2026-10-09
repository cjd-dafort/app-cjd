import { GroupeParametre } from './parametres.models';

/** Texte d'un champ à l'écran (le backoffice est en français seulement, spec technique §9.2). */
export interface LibelleChamp {
  libelle: string;
  /** Aide sous le champ. */
  aide?: string;
  /** Exemple de format affiché dans le champ vide. */
  exemple?: string;
  /** Champ saisi en arabe : écrit de droite à gauche. */
  arabe?: boolean;
  facultatif?: boolean;
}

export const LIBELLES: Record<string, LibelleChamp> = {
  don_bankily: { libelle: 'Numéro Bankily', exemple: 'ex. 22 22 22 22' },
  don_masrvi: { libelle: 'Numéro Masrvi', exemple: 'ex. 22 22 22 22' },
  don_beneficiaire: { libelle: 'Nom du bénéficiaire' },
  tel_principal: { libelle: 'Téléphone principal (WhatsApp)', exemple: 'ex. 22 22 22 22' },
  tel_secondaire: { libelle: 'Second téléphone', exemple: 'ex. 22 22 22 22', facultatif: true },
  email_public: { libelle: 'E-mail public' },
  email_destinataire_messages: {
    libelle: 'Recevoir les messages du formulaire sur',
    aide: 'Une copie de chaque message est envoyée à cette adresse. Les messages restent toujours consultables dans le backoffice.',
  },
  facebook: { libelle: 'Facebook', exemple: 'facebook.com/…' },
  linkedin: { libelle: 'LinkedIn', exemple: 'linkedin.com/company/…' },
  youtube: { libelle: 'YouTube', exemple: 'youtube.com/@…', facultatif: true },
  recepisse: { libelle: 'Récépissé' },
  date_creation: { libelle: 'Date de création' },
  siege_fr: { libelle: 'Siège' },
  siege_ar: { libelle: 'المقر', arabe: true },
  nom_fr: { libelle: 'Nom de l’association (français)' },
  nom_ar: { libelle: 'Nom de l’association (arabe)', arabe: true },
  logo: { libelle: 'Logo' },
};

export const TITRES_GROUPES: Record<GroupeParametre, string> = {
  DONS: 'Dons par mobile',
  CONTACT: 'Contact',
  RESEAUX: 'Réseaux et notifications',
  ASSOCIATION: 'Association',
};

/** Ordre des sections de la maquette « BO mobile · Paramètres ». */
export const ORDRE_GROUPES: GroupeParametre[] = ['DONS', 'CONTACT', 'RESEAUX', 'ASSOCIATION'];
