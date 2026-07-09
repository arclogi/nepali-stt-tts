import React, { Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}
import { ShieldAlert } from 'lucide-react';
import { NeuralGrid } from './components/VisualElements';
import axios from 'axios';
import { API_BASE_URL } from './utils/config';
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import Admin from './pages/Admin';
import Profile from './pages/Profile';
import Contact from './pages/Contact';
import Signup from './pages/Signup';
import AuthCallback from './pages/AuthCallback';
import ApiDocs from './pages/ApiDocs';
import Pricing from './pages/Pricing';
import Tokens from './pages/Tokens';
import Checkout from './pages/Checkout';
import Privacy from './pages/Privacy';
import Terms from './pages/Terms';
import { Layout } from './layouts/Layout';

// Authorization Guard
const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const token = localStorage.getItem('arclogi_token');
  const location = useLocation();
  if (!token) {
    // Forward the original path (+ query + hash) so /login can bounce
    // the user back after auth. Used by the Pricing → /checkout flow
    // among others.
    const here = `${location.pathname}${location.search}${location.hash}`;
    const target = here && here !== '/login'
      ? `/login?redirect=${encodeURIComponent(here)}`
      : '/login';
    return <Navigate to={target} replace />;
  }
  return <>{children}</>;
};

// Simple Error Boundary
function ErrorFallback() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-[#161616] relative overflow-hidden">
      <NeuralGrid />
      <div className="relative z-10 text-center bg-white/5 backdrop-blur-2xl p-12 rounded-[3rem] border border-white/10 shadow-2xl max-w-md mx-4">
        <ShieldAlert className="h-20 w-20 text-[#da1e28] mx-auto mb-6 animate-pulse" />
        <h2 className="text-3xl font-semibold text-white tracking-normal mb-4 uppercase">System Initialization Fault</h2>
        <p className="text-[#6f6f6f] font-semibold uppercase tracking-widest text-[10px] mb-8 leading-relaxed">
          The workspace encountered an unexpected error during initialization. This may be a transient fault.
        </p>
        <button
          onClick={() => window.location.reload()}
          className="w-full py-4 bg-white text-[#161616] rounded-2xl font-semibold uppercase tracking-widest text-xs hover:bg-[#e0e0e0] transition-all"
        >
          Retry Connection
        </button>
      </div>
    </div>
  );
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() { return { hasError: true }; }
  componentDidCatch(error: Error, info: React.ErrorInfo) { console.error("Neural Crash:", error, info); }
  render() {
    if (this.state.hasError) return <ErrorFallback />;
    return this.props.children;
  }
}

function App() {
  console.log("Gunj Core V1.0.0 initializing...");

  useEffect(() => {
    const sendHeartbeat = async () => {
      const token = localStorage.getItem('arclogi_token');
      if (token) {
        try {
          await axios.post(`${API_BASE_URL}/auth/heartbeat`, {}, {
            headers: { Authorization: `Bearer ${token}` }
          });
        } catch (err) {
          if (axios.isAxiosError(err) && err.response?.status === 401) {
            localStorage.removeItem('arclogi_token');
            window.location.replace('/login');
          }
        }
      }
    };

    sendHeartbeat();
    const interval = setInterval(sendHeartbeat, 30000); // 30s sync
    return () => clearInterval(interval);
  }, []);

  return (
    <ErrorBoundary>
      <Router>
        <ScrollToTop />
        <Layout>
          <Suspense fallback={<div className="min-h-screen bg-white" />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route 
                path="/admin" 
                element={
                  <ProtectedRoute>
                    <Admin />
                  </ProtectedRoute>
                } 
              />
              <Route 
                path="/profile" 
                element={
                  <ProtectedRoute>
                    <Profile />
                  </ProtectedRoute>
                } 
              />
              <Route path="/contact" element={<Contact />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/auth/callback" element={<AuthCallback />} />
              <Route path="/api-docs" element={<ApiDocs />} />
              <Route path="/pricing" element={<Pricing />} />
              <Route
                path="/tokens"
                element={
                  <ProtectedRoute>
                    <Tokens />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/checkout"
                element={
                  <ProtectedRoute>
                    <Checkout />
                  </ProtectedRoute>
                }
              />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/terms" element={<Terms />} />
            </Routes>
          </Suspense>
        </Layout>
      </Router>
    </ErrorBoundary>
  );
}

export default App;
