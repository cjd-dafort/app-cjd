// Catalogue des règles du garde-fou (ordre = ordre des messages).
import secrets from './secrets.mjs';
import clubData from './club-data.mjs';
import flywayMigration from './flyway-migration.mjs';
import rtl from './rtl.mjs';
import hexColor from './hex-color.mjs';
import i18nKeys from './i18n-keys.mjs';
import ssrGlobals from './ssr-globals.mjs';

export const RULES = [secrets, clubData, flywayMigration, rtl, hexColor, i18nKeys, ssrGlobals];
