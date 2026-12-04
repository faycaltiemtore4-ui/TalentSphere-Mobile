// config/access.js : TOUTES les règles d'accès de l'application au même endroit.
// Un écran, un onglet ou un bouton se décrit par une règle :
//   { roles: [...], permission: 'code', niveau: 1|2, module: 'code', anyOf: [règle, règle] }
// Tous les champs présents doivent être satisfaits (anyOf : une seule règle suffit).
// ⚠️ Cela ne fait que masquer l'interface : le vrai contrôle reste dans le backend.
import { ROLES } from './roles';

const GLOBAL_ROLES = [ROLES.SUPERADMIN, ROLES.TECHNICIEN];

export function isAllowed(rule, ctx) {
  if (!rule) return true;
  const { user, permissions = {}, modules = [] } = ctx;
  if (!user) return false;

  if (Array.isArray(rule.anyOf)) return rule.anyOf.some((r) => isAllowed(r, ctx));

  if (rule.roles && !rule.roles.includes(user.role)) return false;

  if (rule.permission) {
    const niveau = permissions[rule.permission] ?? 0;
    if (user.role !== ROLES.SUPERADMIN && niveau < (rule.niveau ?? 1)) return false;
  }

  // Le module décide de l'USAGE ; superadmin et technicien (rôles globaux) y échappent
  if (rule.module && !GLOBAL_ROLES.includes(user.role) && !modules.includes(rule.module)) {
    return false;
  }
  return true;
}

export const ACCESS = {
  // Onglets
  entreprises: { permission: 'gerer_entreprises', niveau: 1 },
  pointeuses: { permission: 'voir_pointeuses', niveau: 1 },
  pointages: {
    permission: 'voir_pointages',
    niveau: 1,
    roles: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.RH, ROLES.TECHNICIEN], // l'employé : plus tard
  },

  // Actions
  creerEntreprise: { permission: 'creer_entreprise', niveau: 2 },
  genererBios: { permission: 'generer_bios', niveau: 2 },
  gererModules: { permission: 'gerer_modules', niveau: 2 },

  // Entrées du menu "Plus"
  menuModules: { permission: 'gerer_modules', niveau: 2 },
};
