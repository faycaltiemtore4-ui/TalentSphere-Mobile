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

  if (rule.module && !GLOBAL_ROLES.includes(user.role) && !modules.includes(rule.module)) {
    return false;
  }
  return true;
}

export const ACCESS = {
  // Onglets
  entreprises: { permission: 'gerer_entreprises', niveau: 1 },
  pointeuses: {
    anyOf: [
      { permission: 'voir_pointeuses', niveau: 1 },
      { permission: 'gerer_pointeuses', niveau: 1 },
    ],
  },
  pointages: {
    permission: 'voir_pointages',
    niveau: 1,
    roles: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.RH, ROLES.TECHNICIEN],
  },

  // Actions
  creerEntreprise: { permission: 'creer_entreprise', niveau: 2 },
  genererBios: { permission: 'generer_bios', niveau: 2 },
  gererModules: { permission: 'gerer_modules', niveau: 2 },

  // Entrées du menu "Plus"
  menuModules: { permission: 'gerer_modules', niveau: 2 },
  menuUtilisateurs: { permission: 'gerer_utilisateurs', niveau: 1 },
  menuEmployes: { permission: 'gerer_employes', niveau: 1 },
  menuRapports: { permission: 'voir_pointages', niveau: 1 },
  menuNotifications: null,
};
