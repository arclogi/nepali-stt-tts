import React, { Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import Admin from './pages/Admin';
import Contact from './pages/Contact';
import { Layout } from './layouts/Layout';

// Simple Error Boundary
function ErrorFallback() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-white">
      <div className="text-center p-8 bg-red-50 rounded-3xl border border-red-100 max-w-md shadow-2xl">
        <h2 className="text-2xl font-black text-red-600 mb-4 uppercase tracking-tighter italic">Neural Link Failure</h2>
        <p className="text-slate-500 font-medium mb-6">The workspace crashed during initialization. This may be due to browser-level resource constraints.</p>
        <button onClick={() => window.location.reload()} className="px-8 py-3 bg-red-600 text-white rounded-full font-bold uppercase tracking-widest text-xs hover:bg-red-700 transition-all">Re-establish Link</button>
      </div>
    </div>
  );
}

class ErrorBoundary extends React.Component<{children: React.ReactNode}, {hasError: boolean}> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() { return { hasError: true }; }
  componentDidCatch(error: any, info: any) { console.error("Neural Crash:", error, info); }
  render() {
    if (this.state.hasError) return <ErrorFallback />;
    return this.props.children;
  }
}

function App() {
  console.log("Arclogi Lab v1.0.0 initializing...");
  return (
    <ErrorBoundary>
      <Router>
        <Layout>
          <Suspense fallback={<div className="min-h-screen bg-white" />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/login" element={<Login />} />
            </Routes>
          </Suspense>
        </Layout>
      </Router>
    </ErrorBoundary>
  );
}

export default App;
