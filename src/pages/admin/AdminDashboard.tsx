import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Book, Database, Plus, 
  BarChart2, Code, CheckCircle, Terminal, 
  FileQuestion, PieChart, BookOpen,
  ChevronDown, ChevronUp, Tag,
  ListChecks
} from 'lucide-react';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import AdminLayout from '../../components/AdminLayout';
import { useAuth } from '../../contexts/AuthContext';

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
      return (
        <div className="flex items-center justify-center w-8 h-8 bg-gradient-to-br from-green-100 to-green-200 dark:from-green-900/30 dark:to-green-800/30 rounded-lg">
          <Code className="h-4 w-4 text-green-600 dark:text-green-400" />
        </div>
      );
    case 'debug':
      return (
        <div className="flex items-center justify-center w-8 h-8 bg-gradient-to-br from-green-100 to-green-200 dark:from-green-900/30 dark:to-green-800/30 rounded-lg">
          <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
        </div>
      );
    case 'trace':
      return (
        <div className="flex items-center justify-center w-8 h-8 bg-gradient-to-br from-blue-100 to-blue-200 dark:from-blue-900/30 dark:to-blue-800/30 rounded-lg">
          <Terminal className="h-4 w-4 text-blue-600 dark:text-blue-400" />
        </div>
      );
    case 'mcq':
      return (
        <div className="flex items-center justify-center w-8 h-8 bg-gradient-to-br from-purple-100 to-purple-200 dark:from-purple-900/30 dark:to-purple-800/30 rounded-lg shadow-sm">
          <FileQuestion className="h-4 w-4 text-purple-600 dark:text-purple-400" />
        </div>
      );
    default:
      return (
        <div className="flex items-center justify-center w-8 h-8 bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-700 dark:to-gray-600 rounded-lg">
          <FileQuestion className="h-4 w-4 text-gray-500 dark:text-gray-400" />
        </div>
      );
  }
};

// Function to get type name with enhanced styling
const getTypeName = (type: string) => {
  switch(type) {
    case 'complete-code':
      return 'Complete Code';
    case 'debug':
      return 'Debug';
    case 'trace':
      return 'Trace';
    case 'mcq':
      return 'Multiple Choice';
    default:
      return 'Unknown';
  }
};

// Function to get type color scheme
const getTypeColorScheme = (type: string) => {
  switch(type) {
    case 'complete-code':
      return {
        bg: 'bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20',
        border: 'border-green-200 dark:border-green-700',
        text: 'text-green-800 dark:text-green-200',
        icon: 'text-green-600 dark:text-green-400'
      };
    case 'debug':
      return {
        bg: 'bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20',
        border: 'border-green-200 dark:border-green-700',
        text: 'text-green-800 dark:text-green-200',
        icon: 'text-green-600 dark:text-green-400'
      };
    case 'trace':
      return {
        bg: 'bg-gradient-to-r from-blue-50 to-cyan-50 dark:from-blue-900/20 dark:to-cyan-900/20',
        border: 'border-blue-200 dark:border-blue-700',
        text: 'text-blue-800 dark:text-blue-200',
        icon: 'text-blue-600 dark:text-blue-400'
      };
    case 'mcq':
      return {
        bg: 'bg-gradient-to-r from-purple-50 to-violet-50 dark:from-purple-900/20 dark:to-violet-900/20',
        border: 'border-purple-200 dark:border-purple-700',
        text: 'text-purple-800 dark:text-purple-200',
        icon: 'text-purple-600 dark:text-purple-400'
      };
    default:
      return {
        bg: 'bg-gray-100 dark:bg-gray-700',
        border: 'border-gray-200 dark:border-gray-600',
        text: 'text-gray-800 dark:text-gray-200',
        icon: 'text-gray-500 dark:text-gray-400'
      };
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
  const { user } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeCourseId, setActiveCourseId] = useState<string | null>(null);
  const [sampleQuestions, setSampleQuestions] = useState<{[courseId: string]: any[]}>({});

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

  const handleCourseClick = (courseId: string) => {
    navigate(`/admin/courses/${courseId}`);
  };

  // Function to fetch sample MCQ questions for a course
  const fetchSampleMcqQuestions = async (courseId: string) => {
    try {
      const response = await fetch(`http://localhost:5001/api/admin/course-questions?courseId=${encodeURIComponent(courseId)}`);
      if (!response.ok) return;
      
      const data = await response.json();
      if (data.questions && Array.isArray(data.questions)) {
        // Get only MCQ questions, limit to 3 for preview
        const mcqQuestions = data.questions
          .filter((q: any) => q.type === 'mcq')
          .slice(0, 3)
          .map((q: any) => ({
            id: q.id,
            question: q.question,
            type: q.type,
            category: q.category || q.topic,
            difficulty: q.difficulty
          }));
        
        setSampleQuestions(prev => ({
          ...prev,
          [courseId]: mcqQuestions
        }));
      }
    } catch (error) {
      console.error('Error fetching sample questions:', error);
    }
  };

  // Toggle active course for expanded view
  const toggleActiveCourse = (courseId: string) => {
    const newActiveCourse = activeCourseId === courseId ? null : courseId;
    setActiveCourseId(newActiveCourse);
    
    // Fetch sample MCQ questions when expanding a course
    if (newActiveCourse && !sampleQuestions[courseId]) {
      fetchSampleMcqQuestions(courseId);
    }
  };

  // Format a course description
  const formatDescription = (description: string) => {
    return description.length > 100 ? `${description.substring(0, 100)}...` : description;
  };

  // Format MCQ question for clean display
  const formatMcqQuestion = (question: string) => {
    // Remove extra whitespace and newlines, clean up the question
    const cleaned = question
      .replace(/\s+/g, ' ') // Replace multiple spaces with single space
      .replace(/\n+/g, ' ') // Replace newlines with space
      .trim();
    
    // Truncate if too long
    return cleaned.length > 120 ? `${cleaned.substring(0, 120)}...` : cleaned;
  };

  // Extract code snippet from MCQ question if present
  const extractCodeSnippet = (question: string) => {
    // Look for code patterns (def, class, for, if, etc.)
    const codeMatch = question.match(/(def\s+\w+|class\s+\w+|for\s+\w+|if\s+\w+|print\s*\(|return\s+|int\s+\w+|[a-zA-Z_]\w*\s*=\s*)/);
    return codeMatch ? codeMatch[0] : null;
  };

  return (
    <AdminLayout>
      <div className="mb-8">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="flex justify-between items-center mb-4"
        >
          <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-200 flex items-center">
            <BookOpen className="h-5 w-5 mr-2 text-green-500" />
            Courses and Question Banks
          </h2>
          
          {/* Course Analytics */}
          <div className="flex items-center space-x-4">
            <motion.div 
              whileHover={{ y: -5, boxShadow: "0 4px 6px rgba(0, 0, 0, 0.1)" }}
              className="bg-white dark:bg-gray-800 rounded-lg p-3 shadow flex items-center"
            >
              <BarChart2 className="h-5 w-5 text-green-500 mr-2" />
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
            
            {/* MCQ Questions Stats */}
            <motion.div 
              whileHover={{ y: -5, boxShadow: "0 4px 6px rgba(147, 51, 234, 0.1)" }}
              className="bg-gradient-to-br from-purple-50 to-violet-50 dark:from-purple-900/20 dark:to-violet-900/20 border border-purple-200 dark:border-purple-700 rounded-lg p-3 shadow flex items-center"
            >
              <div className="flex items-center justify-center w-8 h-8 bg-gradient-to-br from-purple-100 to-purple-200 dark:from-purple-900/30 dark:to-purple-800/30 rounded-lg mr-2">
                <FileQuestion className="h-5 w-5 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <p className="text-sm text-purple-600 dark:text-purple-400">MCQ Questions</p>
                <p className="text-lg font-semibold text-purple-800 dark:text-purple-200">
                  {courses.reduce((sum, course) => sum + (course.questionTypes?.mcq || 0), 0)}
                </p>
              </div>
            </motion.div>
            
            {/* View All Stats Button */}
            <motion.button
              whileHover={{ y: -5, boxShadow: "0 4px 6px rgba(0, 0, 0, 0.1)" }}
              whileTap={{ scale: 0.95 }}
              onClick={() => navigate('/admin/all-stats')}
              className="bg-blue-600 text-white rounded-lg px-4 py-3 shadow flex items-center hover:bg-blue-700 transition-colors"
            >
              <BarChart2 className="h-5 w-5 mr-2" />
              View All Stats
            </motion.button>
            
            {/* Manage Exams Button */}
            <motion.button
              whileHover={{ y: -5, boxShadow: "0 4px 6px rgba(0, 0, 0, 0.1)" }}
              whileTap={{ scale: 0.95 }}
              onClick={() => navigate('/admin/exams')}
              className="bg-green-600 text-white rounded-lg px-4 py-3 shadow flex items-center hover:bg-green-700 transition-colors"
            >
              <ListChecks className="h-5 w-5 mr-2" />
              Manage Exams
            </motion.button>
          </div>
        </motion.div>
        
        <motion.p 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="text-gray-600 dark:text-gray-400 mb-8"
        >
          Welcome, {user?.full_name || 'Admin'}! Select a course to view and manage its questions, create new courses, or manage exams.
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
                  className={`bg-white dark:bg-gray-800 rounded-xl shadow-md overflow-hidden hover:shadow-lg transition-shadow duration-300 ${
                    course.questionTypes?.mcq ? 'ring-2 ring-purple-100 dark:ring-purple-900/30' : ''
                  }`}
                >
                  {/* Course Header */}
                  <div 
                    className="p-6 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors"
                    onClick={() => toggleActiveCourse(course.id)}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-3">
                      <div className="flex items-center">
                        <Book className="h-8 w-8 text-green-500 mr-3" />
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
                        
                        {course.questionTypes?.mcq && course.questionTypes.mcq > 0 && (
                          <span className="bg-gradient-to-r from-purple-100 to-violet-100 text-purple-800 dark:from-purple-900/30 dark:to-violet-900/30 dark:text-purple-200 text-xs px-2 py-1 rounded-full flex items-center shadow-sm">
                            <FileQuestion className="h-3 w-3 mr-1" />
                            {course.questionTypes.mcq} MCQ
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
                    
                    {/* Enhanced Question Type Breakdown */}
                    {course.questionTypes && Object.keys(course.questionTypes).length > 0 && (
                      <div className="mt-4 space-y-3">
                        <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">Question Types:</h4>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {Object.entries(course.questionTypes)
                            .sort(([,a], [,b]) => b - a) // Sort by count descending
                            .map(([type, count]) => {
                              const colorScheme = getTypeColorScheme(type);
                              const typeName = getTypeName(type);
                              
                              return (
                                <motion.div
                                  key={type}
                                  initial={{ opacity: 0, scale: 0.9 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  transition={{ duration: 0.2 }}
                                  className={`${colorScheme.bg} ${colorScheme.border} border rounded-xl p-3 text-center shadow-sm hover:shadow-md transition-shadow duration-200`}
                                >
                                  <div className="flex flex-col items-center space-y-2">
                            {getTypeIcon(type)}
                                    <div>
                                      <div className="text-lg font-bold text-gray-900 dark:text-white">{count}</div>
                                      <div className={`text-xs font-medium ${colorScheme.text}`}>
                                        {typeName}
                                      </div>
                                    </div>
                                  </div>
                                  {type === 'mcq' && count > 0 && (
                                    <div className="mt-2 text-xs text-purple-600 dark:text-purple-400 font-medium">
                                      Multiple Choice Questions
                                    </div>
                                  )}
                                </motion.div>
                              );
                            })}
                          </div>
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
                        <div className="px-6 py-4 space-y-4">
                          {/* MCQ Question Preview Section */}
                          {course.questionTypes?.mcq && course.questionTypes.mcq > 0 && sampleQuestions[course.id] && sampleQuestions[course.id].length > 0 && (
                            <div className="mb-4">
                              <div className="flex items-center mb-3">
                                <div className="flex items-center justify-center w-6 h-6 bg-gradient-to-br from-purple-100 to-purple-200 dark:from-purple-900/30 dark:to-purple-800/30 rounded-lg mr-2">
                                  <FileQuestion className="h-3 w-3 text-purple-600 dark:text-purple-400" />
                                </div>
                                <h4 className="text-sm font-semibold text-purple-800 dark:text-purple-200">
                                  Sample MCQ Questions ({sampleQuestions[course.id].length} of {course.questionTypes.mcq})
                                </h4>
                              </div>
                              <div className="space-y-2">
                                {sampleQuestions[course.id].map((question, idx) => (
                                  <motion.div
                                    key={question.id}
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: idx * 0.1 }}
                                    className="bg-gradient-to-r from-purple-50 to-violet-50 dark:from-purple-900/10 dark:to-violet-900/10 border border-purple-200 dark:border-purple-700 rounded-lg p-3 hover:shadow-sm transition-shadow"
                                  >
                                    <div className="flex items-start justify-between">
                                      <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-1">
                                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800 dark:bg-purple-900/20 dark:text-purple-300">
                                            #{idx + 1}
                                          </span>
                                          {question.category && (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300">
                                              {question.category}
                                            </span>
                                          )}
                                          {question.difficulty && (
                                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                                              question.difficulty === 'easy' ? 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-300' :
                                              question.difficulty === 'medium' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-300' :
                                              'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-300'
                                            }`}>
                                              {question.difficulty}
                                            </span>
                                          )}
                                        </div>
                                        <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                                          {formatMcqQuestion(question.question)}
                                        </p>
                                        {extractCodeSnippet(question.question) && (
                                          <div className="mt-2 inline-flex items-center px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-xs font-mono text-gray-600 dark:text-gray-400">
                                            <Code className="h-3 w-3 mr-1" />
                                            Contains Code
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </motion.div>
                                ))}
                              </div>
                              {course.questionTypes.mcq > 3 && (
                                <div className="text-center mt-2">
                                  <button
                                    onClick={() => handleCourseClick(course.id)}
                                    className="text-sm text-purple-600 dark:text-purple-400 hover:text-purple-800 dark:hover:text-purple-200 font-medium"
                                  >
                                    View all {course.questionTypes.mcq} MCQ questions →
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                          
                          {/* Action Buttons */}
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
                              onClick={() => navigate(`/admin/courses/${course.id}?view=stats`)}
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
    </AdminLayout>
  );
};

export default AdminDashboard; 