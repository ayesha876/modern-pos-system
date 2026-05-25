import { Navigate } from 'react-router-dom';
import { usePermission } from '../hooks/usePermission';

interface Props {
  permission: string;
  children: React.ReactNode;
}

export default function ProtectedRoute({ permission, children }: Props) {
  const { can } = usePermission();
  if (!can(permission)) return <Navigate to="/unauthorized" replace />;
  return <>{children}</>;
}
