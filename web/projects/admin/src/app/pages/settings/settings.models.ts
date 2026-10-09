/** Types alignés sur specs/002-parametres-site/contracts/parametres-api.yaml. */
export type SettingGroup = 'DONATIONS' | 'CONTACT' | 'ASSOCIATION' | 'SOCIAL';
export type SettingType = 'PHONE' | 'EMAIL' | 'URL' | 'TEXT' | 'DATE' | 'IMAGE';

export interface AdminSetting {
  key: string;
  type: SettingType;
  required: boolean;
  sensitive: boolean;
  value: string | null;
  display: string | null;
  placeholder: string;
  toComplete: boolean;
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface AdminGroup {
  group: SettingGroup;
  settings: AdminSetting[];
}

export interface AdminSettings {
  groups: AdminGroup[];
  fieldsToComplete: number;
}

export interface Warning {
  field: string;
  message: string;
}

export interface SaveResult {
  settings: AdminSetting[];
  fieldsToComplete: number;
  warnings: Warning[];
}

/** Valeurs à enregistrer, par clé ; une chaîne vide vide le paramètre. */
export type ValueBatch = Record<string, string>;
