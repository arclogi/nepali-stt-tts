import React, { Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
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
import Privacy from './pages/Privacy';
import Terms from './pages/Terms';
import { Layout } from './layouts/Layout';

// Authorization Guard
const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const token = localStorage.getItem('arclogi_token');
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
};

// Simple Error Boundary
function ErrorFallback() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-white">
      <div className="text-center p-8 bg-red-50 rounded-3xl border border-red-100 max-w-md shadow-2xl">
        <h2 className="text-2xl font-black text-red-600 mb-4 uppercase tracking-tighter italic">System Initialization Fault</h2>
        <p className="text-slate-500 font-medium mb-6">The workspace encountered an unexpected hardware or resource error during initialization.</p>
        <button onClick={() => window.location.reload()} className="px-8 py-3 bg-red-600 text-white rounded-full font-bold uppercase tracking-widest text-xs hover:bg-red-700 transition-all">Retry Connection</button>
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
        } catch {
          console.error("Heartbeat sync failure");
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
