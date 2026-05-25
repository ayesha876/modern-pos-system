import { hasPermission } from '../config/permissions';
import { useAuthStore } from '../store/authStore';

export const usePermission = () => {
  const user = useAuthStore((s) => s.user);
  const can = (permission: string): boolean => hasPermission(user?.role, permission);
  return { can, userRole: user?.role };
};
