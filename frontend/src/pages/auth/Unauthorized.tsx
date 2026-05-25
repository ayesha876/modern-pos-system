import { useNavigate } from 'react-router-dom';
import { ShieldOff } from 'lucide-react';
import { usePermission } from '../../hooks/usePermission';
import { getRoleHome } from '../../routes';

export default function Unauthorized() {
  const navigate = useNavigate();
  const { userRole } = usePermission();

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="text-center max-w-md">
        <div className="flex justify-center mb-4">
          <div className="h-20 w-20 rounded-full bg-red-100 flex items-center justify-center">
            <ShieldOff className="h-10 w-10 text-red-500" />
          </div>
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h1>
        <p className="text-gray-500 mb-6">
          You do not have permission to access this page.
          Contact your administrator if you believe this is a mistake.
        </p>
        <button
          onClick={() => navigate(getRoleHome(userRole))}
          className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700"
        >
          Go to Dashboard
        </button>
      </div>
    </div>
  );
}
