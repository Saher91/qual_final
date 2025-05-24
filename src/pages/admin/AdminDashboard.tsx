import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Book, LogOut, Database, Plus, 
  BarChart2, Code, Bug, Terminal, 
  FileQuestion, PieChart, BookOpen,
  ChevronDown, ChevronUp, Tag
} from 'lucide-react';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';

interface Course {
  id: string;
  title: string;
  description: string;
  questionCount?: number;
  topicCount?: number;
  topics?: string[];
  questionTypes?: {
    [key: string]: number;
  };
}

// Function to get type icon
const getTypeIcon = (type: string) => {
  switch(type) {
    case 'complete-code':
      return <Code className="h-5 w-5 text-blue-500" />;
    case 'debug':
      return <Bug className="h-5 w-5 text-red-500" />;
    case 'trace':
      return <Terminal className="h-5 w-5 text-green-500" />;
    case 'mcq':
      return <FileQuestion className="h-5 w-5 text-purple-500" />;
    default:
      return <FileQuestion className="h-5 w-5 text-gray-500" />;
  }
};

// Fade in variants for staggered animations
const fadeInUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 }
};

// Container variant for staggered children
const stagger = {
  visible: {
    transition: {
      staggerChildren: 0.1
    }
  }
};

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeCourseId, setActiveCourseId] = useState<string | null>(null);

  // Check if admin is authenticated and fetch courses
  useEffect(() => {
    const adminAuthenticated = localStorage.getItem('adminAuthenticated');
    if (!adminAuthenticated || adminAuthenticated !== 'true') {
      toast.error('Please login as administrator');
      navigate('/admin/login');
      return;
    }
    fetchCourses();
  }, [navigate]);

  // Function to fetch courses from API
  const fetchCourses = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('http://localhost:5001/api/admin/courses');
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      console.log('Fetched courses:', data);
      
      if (data.courses && Array.isArray(data.courses) && data.courses.length > 0) {
        // Check if courses have all the needed data
        const enhancedCourses = await Promise.all(data.courses.map(async (course: Course) => {
          try {
            // Fetch additional course details including question types
            const detailsResponse = await fetch(`http://localhost:5001/api/admin/course-questions?courseId=${encodeURIComponent(course.id)}`);
            
            if (!detailsResponse.ok) {
              return course; // Return the course as is if can't get details
            }
            
            const detailsData = await detailsResponse.json();
            
            // Calculate counts by type and topics
            const questionTypes: Course['questionTypes'] = {};
            const topics = new Set<string>();
            
            if (detailsData.questions && Array.isArray(detailsData.questions)) {
              detailsData.questions.forEach((q: any) => {
                if (q.type) {
                  const qType = q.type as keyof Course['questionTypes'];
                  questionTypes[qType] = (questionTypes[qType] || 0) + 1;
                }
                if (q.category) {
                  topics.add(q.category);
                }
              });
            }
            
            return {
              ...course,
              questionCount: detailsData.questions?.length || 0,
              topicCount: topics.size,
              questionTypes,
              topics: Array.from(topics)
            };
          } catch (error) {
            console.error(`Error fetching details for course ${course.id}:`, error);
            return course;
          }
        }));
        
        setCourses(enhancedCourses);
      } else {
        // Use default course if data is empty
        toast.error('No courses found. Using default data.');
        setCourses([
          {
            id: 'CSCI 102',
            title: 'CSCI 102',
            description: 'Introduction to Programming',
            questionCount: 0,
            topics: []
          }
        ]);
      }
    } catch (error) {
      console.error('Error fetching courses:', error);
      // Use default data
      toast.error('Failed to fetch courses from backend. Using default data.');
      setCourses([
        {
          id: 'CSCI 102',
          title: 'CSCI 102',
          description: 'Introduction to Programming',
          questionCount: 0,
          topics: []
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('adminAuthenticated');
    toast.success('Logged out successfully');
    navigate('/admin/login');
  };

  const handleCourseClick = (courseId: string) => {
    navigate(`/admin/courses/${courseId}`);
  };

  // Toggle active course for expanded view
  const toggleActiveCourse = (courseId: string) => {
    setActiveCourseId(prevId => prevId === courseId ? null : courseId);
  };

  // Format a course description
  const formatDescription = (description: string) => {
    return description.length > 100 ? `${description.substring(0, 100)}...` : description;
  };

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900">
      {/* Admin Header */}
      <motion.header 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="bg-white dark:bg-gray-800 shadow"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center">
            <Database className="h-6 w-6 mr-2 text-blue-500" />
            Admin Dashboard
          </h1>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleLogout}
            className="flex items-center px-4 py-2 text-sm font-medium text-red-600 bg-white dark:bg-gray-800 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700"
          >
            <LogOut className="h-5 w-5 mr-1" />
            Logout
          </motion.button>
        </div>
      </motion.header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="flex justify-between items-center mb-4"
          >
            <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-200 flex items-center">
              <BookOpen className="h-5 w-5 mr-2 text-blue-500" />
              Courses and Question Banks
            </h2>
            
            {/* Course Analytics */}
            <div className="flex items-center space-x-4">
              <motion.div 
                whileHover={{ y: -5, boxShadow: "0 4px 6px rgba(0, 0, 0, 0.1)" }}
                className="bg-white dark:bg-gray-800 rounded-lg p-3 shadow flex items-center"
              >
                <BarChart2 className="h-5 w-5 text-blue-500 mr-2" />
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Total Courses</p>
                  <p className="text-lg font-semibold text-gray-800 dark:text-gray-200">{courses.length}</p>
                </div>
              </motion.div>
              
              <motion.div 
                whileHover={{ y: -5, boxShadow: "0 4px 6px rgba(0, 0, 0, 0.1)" }}
                className="bg-white dark:bg-gray-800 rounded-lg p-3 shadow flex items-center"
              >
                <PieChart className="h-5 w-5 text-green-500 mr-2" />
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Total Questions</p>
                  <p className="text-lg font-semibold text-gray-800 dark:text-gray-200">
                    {courses.reduce((sum, course) => sum + (course.questionCount || 0), 0)}
                  </p>
                </div>
              </motion.div>
            </div>
          </motion.div>
          
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="text-gray-600 dark:text-gray-400 mb-8"
          >
            Select a course to view and manage its questions, or create a new course.
          </motion.p>

          {isLoading ? (
            <div className="flex justify-center items-center h-64">
              <motion.div 
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                className="h-12 w-12 border-b-2 border-blue-500 rounded-full"
              />
            </div>
          ) : (
            <motion.div 
              initial="hidden"
              animate="visible"
              variants={stagger}
              className="grid grid-cols-1 gap-6"
            >
              {courses.length > 0 ? (
                courses.map((course, index) => (
                  <motion.div
                    key={course.id}
                    variants={fadeInUp}
                    transition={{ duration: 0.5 }}
                    className="bg-white dark:bg-gray-800 rounded-xl shadow-md overflow-hidden hover:shadow-lg transition-shadow duration-300"
                  >
                    {/* Course Header */}
                    <div 
                      className="p-6 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors"
                      onClick={() => toggleActiveCourse(course.id)}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-3">
                        <div className="flex items-center">
                          <Book className="h-8 w-8 text-blue-500 mr-3" />
                          <div>
                            <h3 className="text-xl font-semibold text-gray-900 dark:text-white">{course.title}</h3>
                            <p className="text-gray-600 dark:text-gray-400 mt-1">{formatDescription(course.description)}</p>
                          </div>
                        </div>
                        
                        <div className="flex flex-wrap gap-2 mt-3 sm:mt-0">
                          <span className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 text-xs px-2 py-1 rounded-full flex items-center">
                            <Database className="h-3 w-3 mr-1" />
                            {course.questionCount || 0} Questions
                          </span>
                          
                          {course.topicCount && course.topicCount > 0 && (
                            <span className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 text-xs px-2 py-1 rounded-full">
                              {course.topicCount} Topics
                            </span>
                          )}
                        </div>
                      </div>
                      
                      {/* Topics List - Show when course is active */}
                      <AnimatePresence>
                        {activeCourseId === course.id && course.topics && course.topics.length > 0 && (
                          <motion.div 
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.3 }}
                            className="overflow-hidden px-6 pt-4 pb-2 border-t border-gray-200 dark:border-gray-700"
                          >
                            <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Topics:</h4>
                            <div className="flex flex-wrap gap-2">
                              {course.topics.map((topic, idx) => (
                                <motion.span 
                                  key={idx} 
                                  initial={{ opacity: 0, scale: 0.8 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  transition={{ delay: idx * 0.05 }}
                                  className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200"
                                >
                                  {topic}
                                </motion.span>
                              ))}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                      
                      {/* Question Type Breakdown */}
                      {course.questionTypes && Object.keys(course.questionTypes).length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-3">
                          {Object.entries(course.questionTypes).map(([type, count]) => (
                            <div key={type} className="flex items-center bg-gray-100 dark:bg-gray-700 rounded-full px-3 py-1">
                              {getTypeIcon(type)}
                              <span className="ml-1 text-xs font-medium text-gray-700 dark:text-gray-300">{count}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    
                    {/* Expanded View with Buttons */}
                    <AnimatePresence>
                      {activeCourseId === course.id && (
                        <motion.div 
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.3 }}
                          className="overflow-hidden bg-gray-50 dark:bg-gray-750 border-t border-gray-200 dark:border-gray-700"
                        >
                          <div className="px-6 py-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                              <motion.button
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                                onClick={() => handleCourseClick(course.id)}
                                className="flex items-center justify-center py-2 px-4 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                              >
                                <Database className="h-4 w-4 mr-2" />
                                View Question Bank
                              </motion.button>
                              
                              <motion.button
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                                onClick={() => navigate(`/admin/courses/${course.id}/statistics`)}
                                className="flex items-center justify-center py-2 px-4 bg-purple-600 text-white rounded-md hover:bg-purple-700 transition-colors"
                              >
                                <BarChart2 className="h-4 w-4 mr-2" />
                                View Statistics
                              </motion.button>
                              
                              <motion.button
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                                onClick={() => navigate(`/admin/courses/${course.id}/edit`)}
                                className="flex items-center justify-center py-2 px-4 bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-white rounded-md hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
                              >
                                <Book className="h-4 w-4 mr-2" />
                                Edit Course
                              </motion.button>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                ))
              ) : (
                <motion.div
                  variants={fadeInUp}
                  className="col-span-3 text-center py-12 bg-white dark:bg-gray-800 rounded-xl shadow"
                >
                  <p className="text-gray-500 dark:text-gray-400 mb-4">No courses found in the database.</p>
                  <p className="text-sm text-gray-400 dark:text-gray-500">Please add a course to get started.</p>
                </motion.div>
              )}

              {/* "Add New Course" Card */}
              <motion.div
                variants={fadeInUp}
                onClick={() => navigate('/admin/courses/new')}
                className="bg-gray-50 dark:bg-gray-800/50 rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 overflow-hidden cursor-pointer transform transition duration-300 hover:scale-105 hover:border-blue-500 dark:hover:border-blue-500 flex items-center justify-center p-6"
              >
                <div className="text-center">
                  <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-blue-100 dark:bg-blue-900 mb-4">
                    <Plus className="h-6 w-6 text-blue-600 dark:text-blue-300" />
                  </div>
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white">Add New Course</h3>
                  <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                    Create a new course to add questions to the question bank
                  </p>
                </div>
              </motion.div>
            </motion.div>
          )}
        </div>
      </main>
    </div>
  );
};

export default AdminDashboard; 