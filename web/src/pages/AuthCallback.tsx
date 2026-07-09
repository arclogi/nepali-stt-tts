import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

const ADMIN_ROLES = ['super_admin', 'researcher', 'model_trainer', 'staff'];
const landingPathForRole = (role: string | null) =>
  role && ADMIN_ROLES.includes(role) ? '/admin' : '/dashboard';

export default function AuthCallback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    const token = searchParams.get('token');
    const role = searchParams.get('role');
    if (token) {
      localStorage.setItem('arclogi_token', token);
      if (role) localStorage.setItem('arclogi_role', role);
      navigate(landingPathForRole(role), { replace: true });
    } else {
      navigate('/login?error=oauth_failed', { replace: true });
    }
  }, [searchParams, navigate]);

  return (
    <div className="flex items-center justify-center min-h-screen bg-white">
      <div className="text-center">
        <h2 className="text-2xl font-semibold text-arclogi-primary mb-4 uppercase tracking-normal">
          Workspace Connection Established
        </h2>
        <p className="text-[#525252] font-medium">Preparing your workspace...</p>
      </div>
    </div>
  );
}
