import React, { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import AdminNavbar from './AdminNavbar';
import { motion } from 'framer-motion';

interface AdminLayoutProps {
  children: ReactNode;
}

const AdminLayout: React.FC<AdminLayoutProps> = ({ children }) => {
  const location = useLocation();
  
  // Determine title based on the current route
  const getTitle = () => {
    const path = location.pathname;
    
    if (path.includes('/admin/dashboard')) return 'Admin Dashboard';
    if (path.includes('/admin/courses')) {
      if (path.includes('/new')) return 'Create New Course';
      if (path.includes('/edit')) return 'Edit Course';
      if (path.includes('/statistics')) return 'Course Statistics';
      if (path.match(/\/admin\/courses\/[^/]+\/question\/new/)) return 'Add New Question';
      if (path.match(/\/admin\/courses\/[^/]+\/question\/[^/]+\/edit/)) return 'Edit Question';
      if (path.match(/\/admin\/courses\/[^/]+\/question\/[^/]+/)) return 'Question Details';
      return 'Course Management';
    }
    if (path.includes('/admin/profile')) return 'User Profile';
    if (path.includes('/admin/settings')) return 'Account Settings';
    
    return 'Admin Panel';
  };

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900">
      <AdminNavbar title={getTitle()} />
      <motion.main 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6"
      >
        {children}
      </motion.main>
      <footer className="mt-auto bg-white dark:bg-gray-800 shadow-inner py-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-center text-sm text-gray-500 dark:text-gray-400">
            &copy; {new Date().getFullYear()} Qualification Exam System | Admin Panel
          </p>
        </div>
      </footer>
    </div>
  );
};

export default AdminLayout; 