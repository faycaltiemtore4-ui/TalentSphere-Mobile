import { useAuth } from "./useAuth";
import { ROLES } from "../config/roles";

// useModule('biometrie') → true / false
export function useModule(moduleCode) {
  const { modules, user } = useAuth();
  if (user?.role === ROLES.SUPERADMIN) return true;
  return modules.includes(moduleCode);
}
