import React from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AnimatePresence } from 'framer-motion';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import Home from './pages/Home';
import Courses from './pages/Courses';
import CourseDetails from './pages/CourseDetails';
import Dashboard from './pages/Dashboard';
import About from './pages/About';
import Contact from './pages/Contact';
import FAQ from './pages/FAQ';
import Blog from './pages/Blog';
import Certificates from './pages/Certificates';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import Profile from './pages/Profile';
import Settings from './pages/Settings';
import Wishlist from './pages/Wishlist';
import HelpCenter from './pages/HelpCenter';
import ExamTest from './pages/ExamTest';
import ChatBot from './components/ChatBot';
import { ThemeProvider } from './contexts/ThemeContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import AdminLogin from './pages/admin/AdminLogin';
import AdminDashboard from './pages/admin/AdminDashboard';
import CourseQuestions from './pages/admin/CourseQuestions';
import QuestionEditor from './pages/admin/QuestionEditor';
import QuestionReview from './pages/admin/QuestionReview';
import UserProfile from './pages/admin/UserProfile';
import AllStatsView from './pages/admin/AllStatsView';
import { ExamList, ExamDetail } from './pages/admin/exams';

// Placeholder components for statistics and edit course
const CourseStatistics = () => <div style={{padding:40}}><h2>Course Statistics (Placeholder)</h2></div>;
const EditCourse = () => <div style={{padding:40}}><h2>Edit Course (Placeholder)</h2></div>;
const ExamStart = () => <div style={{padding:40}}><h2>Start Exam (Placeholder)</h2></div>;

// Scroll to top component
const ScrollToTop = () => {
  const { pathname } = useLocation();
  
  React.useEffect(() => {
    const mainContent = document.querySelector('main');
    if (mainContent) {
      mainContent.scrollTo(0, 0);
    }
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
};

// Protected Route component
const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
};

// Admin Route component
const AdminRoute = ({ children }: { children: React.ReactElement }) => {
  const isAdmin = localStorage.getItem('adminAuthenticated') === 'true';
  return isAdmin ? children : <Navigate to="/admin/login" replace />;
};

// Main App component with Router wrapper moved outside
function App() {
  return (
    <ThemeProvider>
      <Router>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </Router>
    </ThemeProvider>
  );
}

// Separate component for app content that needs router context
function AppContent() {
  // This hook can now safely use useLocation since it's inside Router context
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');
  
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-white dark:from-gray-900 dark:to-gray-800 transition-colors duration-200">
      <ScrollToTop />
      {!isAdminRoute && <Navbar />}
      <main className="flex-grow">
        <AnimatePresence mode="wait">
          <Routes>
            {/* Main application routes */}
            <Route path="/" element={<Home />} />
            <Route path="/courses" element={<Courses />} />
            <Route path="/courses/:id" element={<CourseDetails />} />
            <Route path="/dashboard" element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            } />
            <Route path="/profile" element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            } />
            <Route path="/settings" element={
              <ProtectedRoute>
                <Settings />
              </ProtectedRoute>
            } />
            <Route path="/wishlist" element={
              <ProtectedRoute>
                <Wishlist />
              </ProtectedRoute>
            } />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/faq" element={<FAQ />} />
            <Route path="/blog" element={<Blog />} />
            <Route path="/certificates" element={<Certificates />} />
            <Route path="/help" element={<HelpCenter />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/exam-test" element={<ExamTest />} />
            
            {/* Admin routes */}
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin/dashboard" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
            <Route path="/admin/profile" element={<AdminRoute><UserProfile /></AdminRoute>} />
            <Route path="/admin" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
            <Route path="/admin/all-stats" element={<AdminRoute><AllStatsView /></AdminRoute>} />
            
            {/* Admin Exam Routes */}
            <Route path="/admin/exams" element={<AdminRoute><ExamList /></AdminRoute>} />
            <Route path="/admin/exams/:examId" element={<AdminRoute><ExamDetail /></AdminRoute>} />
            <Route path="/admin/exams/:examId/edit" element={<AdminRoute><ExamDetail /></AdminRoute>} />
            <Route path="/admin/exams/:examId/start" element={<AdminRoute><ExamStart /></AdminRoute>} />
            
            <Route path="/admin/courses/:courseId" element={<AdminRoute><CourseQuestions /></AdminRoute>} />
            <Route path="/admin/courses/:courseId/statistics" element={<AdminRoute><CourseStatistics /></AdminRoute>} />
            <Route path="/admin/courses/:courseId/edit" element={<AdminRoute><EditCourse /></AdminRoute>} />
            
            {/* Consistent course paths with "courses" (plural) */}
            <Route path="/admin/courses/:courseId/question/review/:questionId" element={<AdminRoute><QuestionReview /></AdminRoute>} />
            <Route path="/admin/courses/:courseId/question/edit/:questionId" element={<AdminRoute><QuestionEditor isNew={false} /></AdminRoute>} />
            <Route path="/admin/courses/:courseId/question/new" element={<AdminRoute><QuestionEditor isNew={true} /></AdminRoute>} />
            
            {/* Keep old paths for backward compatibility */}
            <Route path="/admin/course/:courseId/question/review/:questionId" element={<AdminRoute><QuestionReview /></AdminRoute>} />
            <Route path="/admin/course/:courseId/question/edit/:questionId" element={<AdminRoute><QuestionEditor isNew={false} /></AdminRoute>} />
            <Route path="/admin/course/:courseId/question/new" element={<AdminRoute><QuestionEditor isNew={true} /></AdminRoute>} />
            
            <Route path="/admin/*" element={<Navigate to="/admin/login" replace />} />
          </Routes>
        </AnimatePresence>
      </main>
      {!isAdminRoute && <Footer />}
      {!isAdminRoute && <ChatBot />}
      <Toaster position="bottom-right" />
    </div>
  );
}

export default App;