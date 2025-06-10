import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import AdminLogin from '../pages/admin/AdminLogin';
import AdminDashboard from '../pages/admin/AdminDashboard';
import CourseQuestions from '../pages/admin/CourseQuestions';
import QuestionEditor from '../pages/admin/QuestionEditor';
import QuestionReview from '../pages/admin/QuestionReview';
import AllStatsView from '../pages/admin/AllStatsView';
import ExamManagement from '../pages/admin/ExamManagement';
import ExamDetail from '../pages/admin/exams/ExamDetail';

// A simple auth check component for admin routes
const AdminRoute = ({ children }: { children: React.ReactElement }) => {
  const isAdmin = localStorage.getItem('adminAuthenticated') === 'true';
  return isAdmin ? children : <Navigate to="/admin/login" replace />;
};

// Add placeholder components for statistics and edit course
const CourseStatistics = () => <div style={{padding:40}}><h2>Course Statistics (Placeholder)</h2></div>;
const EditCourse = () => <div style={{padding:40}}><h2>Edit Course (Placeholder)</h2></div>;
const ExamStart = () => <div style={{padding:40}}><h2>Start Exam (Placeholder)</h2></div>;

const AdminRoutes = () => {
  return (
    <Routes>
      <Route path="/login" element={<AdminLogin />} />
      <Route 
        path="/dashboard" 
        element={
          <AdminRoute>
            <AdminDashboard />
          </AdminRoute>
        } 
      />
      <Route 
        path="/course/:courseId/questions" 
        element={
          <AdminRoute>
            <CourseQuestions />
          </AdminRoute>
        } 
      />
      <Route 
        path="/course/:courseId/question/new" 
        element={
          <AdminRoute>
            <QuestionEditor isNew={true} />
          </AdminRoute>
        } 
      />
      <Route 
        path="/course/:courseId/question/edit/:questionId" 
        element={
          <AdminRoute>
            <QuestionEditor isNew={false} />
          </AdminRoute>
        } 
      />
      <Route 
        path="/course/:courseId/question/review/:questionId" 
        element={
          <AdminRoute>
            <QuestionReview />
          </AdminRoute>
        } 
      />
      {/* Stats view */}
      <Route 
        path="/all-stats" 
        element={
          <AdminRoute>
            <AllStatsView />
          </AdminRoute>
        } 
      />
      {/* Add statistics and edit course routes */}
      <Route 
        path="/courses/:courseId/statistics" 
        element={
          <AdminRoute>
            <CourseStatistics />
          </AdminRoute>
        } 
      />
      <Route 
        path="/courses/:courseId/edit" 
        element={
          <AdminRoute>
            <EditCourse />
          </AdminRoute>
        } 
      />
      {/* Exam routes */}
      <Route 
        path="/exams" 
        element={
          <AdminRoute>
            <ExamManagement />
          </AdminRoute>
        } 
      />
      <Route 
        path="/exams/:examId" 
        element={
          <AdminRoute>
            <ExamDetail />
          </AdminRoute>
        } 
      />
      <Route 
        path="/exams/:examId/edit" 
        element={
          <AdminRoute>
            <ExamDetail />
          </AdminRoute>
        } 
      />
      <Route 
        path="/exams/:examId/start" 
        element={
          <AdminRoute>
            <ExamStart />
          </AdminRoute>
        } 
      />
      <Route 
        path="/exams/:examId/generate-test" 
        element={
          <AdminRoute>
            <ExamDetail />
          </AdminRoute>
        } 
      />
      {/* Default route - redirect to login if not found or not logged in */}
      <Route path="/" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/admin/login" replace />} />
    </Routes>
  );
};

export default AdminRoutes; 