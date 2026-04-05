import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

export default function AuthCallback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    const token = searchParams.get('token');
    const role = searchParams.get('role');
    if (token) {
      localStorage.setItem('arclogi_token', token);
      if (role) localStorage.setItem('arclogi_role', role);
      navigate('/dashboard');
    } else {
      navigate('/login?error=oauth_failed');
    }
  }, [searchParams, navigate]);

  return (
    <div className="flex items-center justify-center min-h-screen bg-arclogi-background">
      <div className="text-center">
        <h2 className="text-2xl font-black text-arclogi-primary mb-4 uppercase tracking-tighter italic">Workspace Connection Established</h2>
        <p className="text-slate-500 font-medium">Preparing your workspace...</p>
      </div>
    </div>
  );
}
