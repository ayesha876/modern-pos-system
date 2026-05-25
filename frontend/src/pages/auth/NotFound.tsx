import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { getRoleHome } from '../../routes';
import { ArrowLeft, SearchX } from 'lucide-react';

export default function NotFound() {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuthStore();

  const handleGoHome = () => {
    if (isAuthenticated) {
      navigate(getRoleHome(user?.role));
    } else {
      navigate('/login');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
      <div className="text-center max-w-md">
        <div className="flex justify-center mb-6">
          <div className="bg-indigo-100 rounded-full p-6">
            <SearchX className="h-16 w-16 text-indigo-500" />
          </div>
        </div>
        <h1 className="text-7xl font-bold text-gray-200 mb-2">404</h1>
        <h2 className="text-2xl font-semibold text-gray-800 mb-3">Page not found</h2>
        <p className="text-gray-500 mb-8">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center justify-center gap-2 px-5 py-2.5 border rounded-xl text-sm text-gray-700 hover:bg-gray-100 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Go back
          </button>
          <button
            onClick={handleGoHome}
            className="px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-sm hover:bg-indigo-700 transition-colors"
          >
            Go to home
          </button>
        </div>
      </div>
    </div>
  );
}
