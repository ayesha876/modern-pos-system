import { usePermission } from '../hooks/usePermission';

interface Props {
  permission: string;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export default function PermissionGuard({ permission, children, fallback = null }: Props) {
  const { can } = usePermission();
  if (!can(permission)) return <>{fallback}</>;
  return <>{children}</>;
}
