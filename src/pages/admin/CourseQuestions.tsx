import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Database, Search, Filter,
  Code, Bug, Terminal, FileQuestion,
  ChevronDown, ChevronUp, Edit, Trash,
  Plus, BarChart as BarChartIcon, FileText, AlertTriangle,
  CheckCircle, XCircle, Bookmark, ChevronRight,
  Code2, List, Copy, Eye, X, Tag, FolderOpen,
  RefreshCw, Play, Loader2, Flag, Clock,
  Wrench // <-- Add Wrench icon for debug
} from 'lucide-react';
import toast from 'react-hot-toast';
import ConfirmDialog from './ConfirmDialog'; // Assume this component exists
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import rehypeRaw from 'rehype-raw';
import remarkGfm from 'remark-gfm';
import { motion, AnimatePresence } from 'framer-motion';
import QuestionDetailView from './QuestionDetailView';

// Import Recharts for visualization
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, AreaChart, Area
} from 'recharts';

import AdminLayout from '../../components/AdminLayout';

interface Question {
  id: number;
  type: 'complete-code' | 'debug' | 'trace' | 'mcq';
  topic?: string; // Keeping topic for compatibility, prefer category
  category?: string;
  question: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  solution?: string;
  code?: string;
  test_cases?: { input: string; expected_output: string }[];
  created_at?: string; // Added for potential time-based stats
  updated_at?: string; // Added for potential time-based stats
  status?: 'not reviewed' | 'verified' | 'flagged';
  comments?: string;
  language?: string; // Added for language-specific execution
  level?: string; // Re-added Level field for filter
  Level?: string; // Also support capitalized version for database compatibility
  time?: number; // Added for time-based stats
  last_edit?: string; // Who last edited/reviewed the question
}

// Get status badge color
const getStatusColor = (status?: string) => {
  switch (status) {
    case 'verified':
      return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 border-green-200 dark:border-green-800/50';
    case 'flagged':
      return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400 border-red-200 dark:border-red-800/50';
    case 'not reviewed':
    default:
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400 border-yellow-200 dark:border-yellow-800/50';
  }
};

// Get status text
const getStatusText = (status?: string) => {
  switch (status) {
    case 'verified':
      return 'Verified';
    case 'flagged':
      return 'Flagged';
    case 'not reviewed':
    default:
      return 'Not Reviewed';
  }
};

// Function to get type icon
const getTypeIcon = (type: Question['type'], className?: string) => {
  const defaultClassName = "h-5 w-5";
  switch(type) {
    case 'complete-code':
      return <Code className={`${defaultClassName} text-blue-500 ${className || ''}`} />;
    case 'debug':
      // Use Wrench icon and green color for debug
      return <Wrench className={`${defaultClassName} text-green-500 ${className || ''}`} />;
    case 'trace':
      return <Terminal className={`${defaultClassName} text-green-500 ${className || ''}`} />;
    case 'mcq':
      return <FileQuestion className={`${defaultClassName} text-purple-500 ${className || ''}`} />;
    default:
      return <FileQuestion className={`${defaultClassName} text-gray-500 ${className || ''}`} />;
  }
};

// Function to get user-friendly type name
const getTypeName = (type: Question['type']) => {
  switch(type) {
    case 'complete-code':
      return 'Complete Code';
    case 'debug':
      return 'Debug'; // Shorten to just 'Debug' for clarity
    case 'trace':
      return 'Trace & Find Output';
    case 'mcq':
      return 'Multiple Choice';
    default:
      return 'Unknown Type';
  }
};

// Calmer color palette with more professional tones and gradients
const COLOR_PALETTE = {
  primary: '#4682b4', // Steel Blue
  secondary: '#5f9ea0', // Cadet Blue
  accent: '#6a8caf', // muted blue
  success: '#7ca682', // Green
  warning: '#edc580', // Muted Gold
  danger: '#dbb4ad', // Soft Rose
  info: '#c6e2e9', // Light Cyan
  purple: '#ba92c8', // Lavender
  orange: '#ffcba4' // Pastel Orange
};

const GRADIENT_COLORS = [
  COLOR_PALETTE.primary, COLOR_PALETTE.success, COLOR_PALETTE.purple,
  COLOR_PALETTE.warning, COLOR_PALETTE.info, COLOR_PALETTE.danger,
  COLOR_PALETTE.accent, COLOR_PALETTE.secondary, COLOR_PALETTE.orange
];


// Define gradient defs for Recharts
const renderColorfulLegendText = (value: string, entry: any) => {
  return <span style={{ color: entry.color || '#4b5563' }}>{value}</span>;
};

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="p-3 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md shadow-lg text-sm">
        <p className="font-bold mb-1 text-gray-900 dark:text-white">{label}</p>
        {payload.map((entry: any, index: number) => (
          <p key={`item-${index}`} style={{ color: entry.color || entry.fill }} className="flex items-center">
            <span className="inline-block w-3 h-3 mr-2 rounded-full" style={{ backgroundColor: entry.color || entry.fill }}></span>
            {entry.name}: <span className="ml-1 font-semibold">{entry.value}</span>
          </p>
        ))}
      </div>
    );
  }
  return null;
};

const CourseQuestions = () => {
  const navigate = useNavigate();
  const { courseId } = useParams<{ courseId: string }>();
  const [isLoading, setIsLoading] = useState(true);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [filteredQuestions, setFilteredQuestions] = useState<Question[]>([]);
  const [searchTerm, setSearchTerm] = useState('');

  // Filter states
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [selectedTypes, setSelectedTypes] = useState<Question['type'][]>([]);
  const [selectedDifficulties, setSelectedDifficulties] = useState<string[]>([]);
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]); // Add state for status filter
  const [selectedLevels, setSelectedLevels] = useState<string[]>([]); // Re-added level state

  // UI states
  const [expandedQuestionId, setExpandedQuestionId] = useState<number | null>(null);
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'topic' | 'stats'>(() => {
    // Get initial view mode from URL parameters
    const urlParams = new URLSearchParams(window.location.search);
    const view = urlParams.get('view');
    return (view === 'stats' || view === 'topic') ? view : 'list';
  });

  // Delete confirmation
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [questionToDelete, setQuestionToDelete] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Detail view
  const [showQuestionDetail, setShowQuestionDetail] = useState(false);
  const [selectedQuestion, setSelectedQuestion] = useState<Question | null>(null);

  // Run status state
  const [runResults, setRunResults] = useState<Record<number, 'not-run' | 'passed' | 'failed' | 'partially-failed'>>(() => {
    if (typeof window !== 'undefined' && courseId) {
      const stored = localStorage.getItem(`runResults_${courseId}`);
      if (stored) {
        try {
          return JSON.parse(stored);
        } catch {}
      }
    }
    return {};
  });
  const [runLoading, setRunLoading] = useState(false);
  const [runFilter, setRunFilter] = useState<'all' | 'passed' | 'failed' | 'partially-failed'>('all');

  // Fallback data for development
  const fallbackQuestions: Question[] = useMemo(() => [
      {
        id: 1,
        type: 'complete-code',
        category: 'Functions',
        question: 'Write a Python function `calculate_area(width, height)` that returns the area of a rectangle. Use Markdown for code blocks.',
        difficulty: 'easy',
        code: 'def calculate_area(width, height):\n  # Write your code here\n  pass',
        solution: '```python\ndef calculate_area(width, height):\n  return width * height\n```',
        test_cases: [
          { input: '2, 3', expected_output: '6' },
          { input: '5, 10', expected_output: '50' }
        ],
        created_at: '2023-01-15T10:00:00Z'
      },
      {
        id: 2,
        type: 'debug',
        category: 'Loops',
        question: 'The following JavaScript function is intended to calculate the sum of numbers from 1 to n, but it contains an infinite loop. Find and fix the bug.',
        difficulty: 'medium',
        code: 'function sumUpTo(n) {\n  let sum = 0;\n  let i = 1;\n  while (i < n) { // Infinite loop condition\n    sum += i;\n  }\n  return sum;\n}',
        solution: '```javascript\nfunction sumUpTo(n) {\n  let sum = 0;\n  let i = 1;\n  while (i <= n) { // Corrected condition\n    sum += i;\n    i++; // Added increment\n  }\n  return sum;\n}\n```',
        test_cases: [
          { input: '3', expected_output: '6' }, // 1 + 2 + 3
          { input: '10', expected_output: '55' } // 1 + ... + 10
        ],
        created_at: '2023-02-20T14:30:00Z'
      },
      {
        id: 3,
        type: 'trace',
        category: 'Variables',
        question: 'Trace the following C++ code and determine the final value of `result`. Provide your step-by-step reasoning in the solution.',
        difficulty: 'hard',
        code: '#include <iostream>\n\nint main() {\n  int a = 10;\n  int b = 5;\n  int result = a++ + ++b - --a + b--;\n  std::cout << result << std::endl;\n  return 0;\n}',
        solution: 'Let\'s trace the expression `a++ + ++b - --a + b--`:\n\n1.  `a` is 10, `b` is 5.\n2.  `a++`: uses current `a` (10), then increments `a` to 11. Expression is `10 + ++b - --a + b--`.\n3.  `++b`: increments `b` to 6, then uses new `b` (6). Expression is `10 + 6 - --a + b--`.\n4.  `--a`: decrements `a` to 10, then uses new `a` (10). Expression is `10 + 6 - 10 + b--`.\n5.  `b--`: uses current `b` (6), then decrements `b` to 5. Expression is `10 + 6 - 10 + 6`.\n6.  Calculate the final value: `10 + 6 - 10 + 6 = 12`.\n\nFinal value of `result` is 12. `a` is 10, `b` is 5.',
        test_cases: [
          { input: '', expected_output: '12' }
        ],
         created_at: '2023-03-10T09:15:00Z'
      },
       {
        id: 4,
        type: 'mcq',
        category: 'Data Types',
        question: 'Which of the following is NOT a primitive data type in JavaScript?',
        difficulty: 'easy',
        solution: 'd) Array. Primitive data types include String, Number, Boolean, Null, Undefined, Symbol, and BigInt. Array is an object type.',
        // MCQ options would ideally be a structured field, adding it for future-proofing
        // options: ['String', 'Boolean', 'Number', 'Array']
         created_at: '2023-04-01T11:00:00Z'
      }
    ], []);

  // --- Data Fetching ---
  const fetchQuestions = useCallback(async () => {
    setIsLoading(true);
    try {
      const endpoint = `http://localhost:5001/api/admin/course-questions?courseId=${courseId}`;
      const response = await fetch(endpoint);
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }
      const data = await response.json();
      if (data.questions && Array.isArray(data.questions)) {
        // Map database data to frontend model
        const mappedQuestions = data.questions.map((q: any) => {
          // Ensure level field is properly mapped
          return {
            ...q,
            level: q.level || q.Level || null, // Handle different case variations from DB
            Level: q.level || q.Level || null  // For backward compatibility
          };
        });
        setQuestions(mappedQuestions);
        setFilteredQuestions(mappedQuestions);
        toast.success(`Loaded ${mappedQuestions.length} questions`);
      } else {
        setQuestions([]);
        setFilteredQuestions([]);
        toast.error('Failed to load questions: Invalid data format');
      }
    } catch (error) {
      console.error('Error fetching questions:', error);
      toast.error('Failed to load questions. Please try again.');
      if (process.env.NODE_ENV === 'development') {
        setQuestions(fallbackQuestions);
        setFilteredQuestions(fallbackQuestions);
      } else {
        setQuestions([]);
        setFilteredQuestions([]);
      }
    } finally {
      setIsLoading(false);
    }
  }, [courseId, fallbackQuestions]);
  
  // --- Effects ---

  // Check admin authentication on mount
  useEffect(() => {
    const adminAuthenticated = localStorage.getItem('adminAuthenticated');
    if (!adminAuthenticated || adminAuthenticated !== 'true') {
      toast.error('Please login as administrator');
      navigate('/admin/login');
      return;
    }
    // Fetch questions from the API
    fetchQuestions();
  }, [fetchQuestions, navigate]);
  
  // Apply all filters and search to questions
  const applyFilters = useCallback(() => {
    if (!questions.length) return;

    let filtered = [...questions];

    // Apply topic filter if selected
    if (selectedTopics.length > 0) {
      filtered = filtered.filter(q => q.category && selectedTopics.includes(q.category));
    }

    // Apply type filter if selected
    if (selectedTypes.length > 0) {
      filtered = filtered.filter(q => selectedTypes.includes(q.type));
    }

    // Apply difficulty filter if selected
    if (selectedDifficulties.length > 0) {
      filtered = filtered.filter(q => q.difficulty && selectedDifficulties.includes(q.difficulty.toLowerCase()));
    }

    // Apply status filter if selected
    if (selectedStatuses.length > 0) {
      filtered = filtered.filter(q => q.status && selectedStatuses.includes(q.status));
    }
    
    // Apply level filter if selected
    if (selectedLevels.length > 0) {
      filtered = filtered.filter(q => {
        const level = q.level || q.Level;
        return level && selectedLevels.includes(level);
      });
    }

    // Apply search term if present
    if (searchTerm.trim()) {
      const search = searchTerm.toLowerCase();
      filtered = filtered.filter(q => 
        (q.question && q.question.toLowerCase().includes(search)) ||
        (q.category && q.category.toLowerCase().includes(search)) ||
        (q.topic && q.topic.toLowerCase().includes(search)) ||
        (q.code && q.code.toLowerCase().includes(search))
      );
    }

    // Apply run status filter if applicable
    if (runFilter !== 'all') {
      filtered = filtered.filter(q => runResults[q.id] === runFilter);
    }

    setFilteredQuestions(filtered);
  }, [questions, searchTerm, selectedTopics, selectedTypes, selectedDifficulties, selectedStatuses, selectedLevels, runFilter, runResults]);

  // Apply filters whenever filter conditions change
  useEffect(() => {
    applyFilters();
  }, [applyFilters]);

  // --- Add useEffect to load runResults from localStorage on mount or courseId change ---
  useEffect(() => {
    if (!courseId) return;
    const stored = localStorage.getItem(`runResults_${courseId}`);
    if (stored) {
      try {
        setRunResults(JSON.parse(stored));
      } catch {}
    }
  }, [courseId]);

  // --- Add useEffect to save runResults to localStorage when they change ---
  useEffect(() => {
    if (!courseId) return;
    localStorage.setItem(`runResults_${courseId}`, JSON.stringify(runResults));
  }, [runResults, courseId]);

  // --- Handlers ---

  // Toggle filter panel
  const toggleFilterPanel = () => {
    setShowFilterPanel(prev => !prev);
  };

  // Toggle topic selection
  const toggleTopic = (topic: string) => {
    try {
      setSelectedTopics(prev => {
        const newTopics = prev.includes(topic)
          ? prev.filter(t => t !== topic)
          : [...prev, topic];
        console.log(`Topic ${topic} toggled, new topics:`, newTopics);
        return newTopics;
      });
    } catch (error) {
      console.error("Error toggling topic:", error);
    }
  };

  // Toggle type selection
  const toggleType = (type: Question['type']) => {
    try {
      setSelectedTypes(prev => {
        const newTypes = prev.includes(type)
          ? prev.filter(t => t !== type)
          : [...prev, type];
        console.log(`Type ${type} toggled, new types:`, newTypes);
        return newTypes;
      });
    } catch (error) {
      console.error("Error toggling type:", error);
    }
  };

  // Toggle difficulty selection
  const toggleDifficulty = (difficulty: string) => {
    try {
      setSelectedDifficulties(prev => {
        const newDifficulties = prev.includes(difficulty)
          ? prev.filter(d => d !== difficulty)
          : [...prev, difficulty];
        console.log(`Difficulty ${difficulty} toggled, new difficulties:`, newDifficulties);
        return newDifficulties;
      });
    } catch (error) {
      console.error("Error toggling difficulty:", error);
    }
  };

  // Toggle status selection
  const toggleStatus = (status: string) => {
    try {
      setSelectedStatuses(prev => {
        const newStatuses = prev.includes(status)
          ? prev.filter(s => s !== status)
          : [...prev, status];
        console.log(`Status ${status} toggled, new statuses:`, newStatuses);
        return newStatuses;
      });
    } catch (error) {
      console.error("Error toggling status:", error);
    }
  };

  // Toggle question expand/collapse in List view
  const toggleQuestion = (id: number) => {
    setExpandedQuestionId(prev => prev === id ? null : id);
  };

  // Reset all filters and search
  const resetFilters = () => {
    setSelectedTopics([]);
    setSelectedTypes([]);
    setSelectedDifficulties([]);
    setSelectedStatuses([]); // Reset status filter
    setSelectedLevels([]); // Reset level filter
    setSearchTerm('');
    setExpandedQuestionId(null); // Collapse any expanded question
  };

  // Handle search input
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
  };

  // Open edit modal with question data
  const handleEditQuestion = (question: Question) => {
    // Navigate to edit page with the question ID
    navigate(`/admin/courses/${courseId}/question/edit/${question.id}`);
  };

  // Open confirmation dialog for delete
  const handleDeleteQuestion = (questionId: number) => {
    setQuestionToDelete(questionId);
    setShowDeleteConfirm(true);
  };

  // Handle delete confirmation
  const confirmDelete = async () => {
    if (!questionToDelete) return;

    setIsDeleting(true);
    try {
      // Assuming API endpoint for deletion is /api/admin/question/:id
      const response = await fetch(`http://localhost:5001/api/admin/question/${questionToDelete}`, {
        method: 'DELETE'
      });

      if (!response.ok) {
         let errorMsg = `HTTP error! status: ${response.status}`;
         let errorDetails = '';
         try {
              const errorJson = await response.json();
              errorDetails = errorJson.message || JSON.stringify(errorJson);
         } catch (e) {
             try {
                 const errorText = await response.text();
                 errorDetails = errorText.substring(0, 200) + (errorText.length > 200 ? '...' : '');
             } catch (e) {
                 errorDetails = 'Could not read response body.';
             }
         }
         throw new Error(`${errorMsg}. Details: ${errorDetails}`);
      }

      toast.success('Question deleted successfully');
      setExpandedQuestionId(null); // Collapse if the deleted item was expanded
      fetchQuestions(); // Refresh questions list
    } catch (error: any) {
      console.error('Error deleting question:', error);
      toast.error(`Failed to delete question: ${error.message}`);
    } finally {
      setIsDeleting(false);
      setShowDeleteConfirm(false);
      setQuestionToDelete(null);
    }
  };

  // Create new question
  const handleCreateQuestion = () => {
    // Navigate to create question page
    navigate(`/admin/courses/${courseId}/question/new`);
  };

  // View a question's details in a modal
  const handleViewQuestion = (question: Question) => {
    setSelectedQuestion(question);
    setShowQuestionDetail(true);
  };

  // --- Memoized Data for Filters and Stats ---

  // Get unique topics (categories) from all questions
  const allTopics = useMemo(() => {
     const topics = Array.from(new Set(questions.map(q => q.category || q.topic).filter(Boolean))) as string[];
     return topics.sort();
  }, [questions]);

  // Get unique question types from all questions
  const allTypes = useMemo(() => {
    const types = Array.from(new Set(questions.map(q => q.type).filter(Boolean))) as Question['type'][];
    // Ensure standard order
    const orderedTypes: Question['type'][] = ['complete-code', 'debug', 'trace', 'mcq'];
    return orderedTypes.filter(type => types.includes(type));
  }, [questions]);

  // Get unique difficulties from all questions
  const allDifficulties = useMemo(() => {
     const difficulties = Array.from(new Set(questions.map(q => q.difficulty?.toLowerCase()).filter(Boolean))) as string[];
     // Ensure standard order
     const orderedDifficulties = ['easy', 'medium', 'hard'];
     return orderedDifficulties.filter(d => difficulties.includes(d));
  }, [questions]);

  // Get unique levels from all questions
  const allLevels = useMemo(() => {
    const levels = Array.from(new Set(
      questions.map(q => q.level || q.Level).filter(Boolean)
    )) as string[];
    return levels.sort();
  }, [questions]);

  // --- Render Functions for Views ---

  // Render the main UI content based on view mode
  const renderUI = () => {
    // Use the safe version of filteredQuestions - ALWAYS ensure this is a valid array
    const safeFilteredQuestions = Array.isArray(filteredQuestions) ? filteredQuestions : [];

    // Always log current state to help debug issues
    console.log('Render state:', { 
      isLoading, 
      questionsCount: questions.length, 
      filteredCount: safeFilteredQuestions.length, 
      filters: {
        topics: selectedTopics,
        types: selectedTypes,
        difficulties: selectedDifficulties,
        statuses: selectedStatuses,
        levels: selectedLevels
      }
    });

    // Loading state
    if (isLoading) {
      return (
        <div className="flex justify-center items-center py-20">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
            className="h-12 w-12 border-4 border-blue-500 border-t-transparent rounded-full"
          />
          <p className="ml-4 text-gray-600 dark:text-gray-300 text-lg">Loading questions...</p>
        </div>
      );
    }

    // No questions at all
    if (!questions || questions.length === 0) {
       return (
        <div className="text-center py-16">
          <FolderOpen className="h-16 w-16 text-gray-400 mx-auto mb-6" />
          <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">No Questions Yet</h3>
          <p className="text-gray-500 dark:text-gray-400 text-lg mb-6">
            It looks like there are no questions added for this course ({courseId}).
          </p>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleCreateQuestion}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 shadow-md transition-all duration-300 flex items-center font-medium mx-auto"
          >
            <Plus className="h-5 w-5 mr-2" strokeWidth={2.5} />
            Add First Question
          </motion.button>
        </div>
      );
    }

    // No questions matching filters
    if (safeFilteredQuestions.length === 0) {
      return (
        <div className="text-center py-16">
          <AlertTriangle className="h-16 w-16 text-yellow-500 mx-auto mb-6" />
          <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">No Matching Questions</h3>
          <p className="text-gray-500 dark:text-gray-400 text-lg mb-6">
            Your current filters returned no results.
          </p>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={resetFilters}
            className="px-6 py-3 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 shadow-md transition-all duration-300 flex items-center font-medium mx-auto dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
          >
            <X className="h-5 w-5 mr-2" />
            Clear Filters
          </motion.button>
        </div>
      );
    }

    if (viewMode === 'stats') {
      return (
        <div className="p-6 space-y-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="bg-white dark:bg-gray-800 shadow-md rounded-lg p-6"
          >
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-6 flex items-center">
              <BarChartIcon className="h-6 w-6 mr-2 text-blue-500" />
              Overall Question Statistics (Based on filtered results)
            </h3>
            <QuestionDistributionSummary questions={safeFilteredQuestions} />
          </motion.div>

          <motion.div
             initial={{ opacity: 0, y: 20 }}
             animate={{ opacity: 1, y: 0 }}
             transition={{ duration: 0.5, delay: 0.2 }}
            className="bg-white dark:bg-gray-800 shadow-md rounded-lg p-6"
          >
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-6 flex items-center">
              <Code2 className="h-6 w-6 mr-2 text-green-500" />
              Question Type Distribution
            </h3>
            <TypeDistributionChart questions={safeFilteredQuestions} />
          </motion.div>

          <motion.div
             initial={{ opacity: 0, y: 20 }}
             animate={{ opacity: 1, y: 0 }}
             transition={{ duration: 0.5, delay: 0.3 }}
            className="bg-white dark:bg-gray-800 shadow-md rounded-lg p-6"
          >
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-6 flex items-center">
              <Tag className="h-6 w-6 mr-2 text-purple-500" />
              Topic Distribution
            </h3>
            <TopicDistributionChart questions={safeFilteredQuestions} />
          </motion.div>

          <motion.div
             initial={{ opacity: 0, y: 20 }}
             animate={{ opacity: 1, y: 0 }}
             transition={{ duration: 0.5, delay: 0.4 }}
            className="bg-white dark:bg-gray-800 shadow-md rounded-lg p-6"
          >
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-6 flex items-center">
              <ChevronRight className="h-6 w-6 mr-2 text-orange-500" />
              Difficulty Breakdown by Type
            </h3>
            <DifficultyByTypeChart questions={safeFilteredQuestions} />
          </motion.div>

          <motion.div
             initial={{ opacity: 0, y: 20 }}
             animate={{ opacity: 1, y: 0 }}
             transition={{ duration: 0.5, delay: 0.5 }}
            className="bg-white dark:bg-gray-800 shadow-md rounded-lg p-6"
          >
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-6 flex items-center">
              <Tag className="h-6 w-6 mr-2 text-blue-500" />
              Level Distribution by Type
            </h3>
            <LevelByTypeChart questions={safeFilteredQuestions} />
          </motion.div>

           {/* Add more stats charts as needed */}
        </div>
      );
    }

    if (viewMode === 'topic') {
      // Group questions by topic (category)
      const groupedByTopic = safeFilteredQuestions.reduce((groups, question) => {
        const topic = question.category || question.topic || 'Uncategorized';
        if (!groups[topic]) {
          groups[topic] = [];
        }
        groups[topic].push(question);
        return groups;
      }, {} as Record<string, Question[]>);

      const sortedTopics = Object.entries(groupedByTopic).sort(([a], [b]) => a.localeCompare(b));

      return (
        <div className="p-6">
          <motion.div
             initial="hidden"
              animate="visible"
              variants={{
                hidden: { opacity: 0 },
                visible: {
                  opacity: 1,
                  transition: {
                    staggerChildren: 0.1
                  }
                }
              }}
              className="space-y-8"
          >
            {sortedTopics.map(([topic, questions]) => (
              <motion.div
                key={topic}
                className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow"
                variants={{
                    hidden: { opacity: 0, y: 30 },
                    visible: { opacity: 1, y: 0 }
                }}
              >
                <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center">
                    <Tag className="h-5 w-5 mr-2 text-blue-500" />
                    {topic} <span className="ml-2 text-sm font-normal text-gray-500 dark:text-gray-400">({questions.length} questions)</span>
                  </h2>
                </div>
                <div className="p-4">
                  <ul className="divide-y divide-gray-200 dark:divide-gray-700">
                    <AnimatePresence initial={false}> {/* Disable initial animation on mount */}
                      {questions.map(question => (
                         <motion.li
                              key={question.id}
                              className="py-3 flex items-start justify-between relative"
                              initial={{ opacity: 0, x: -20 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0, x: 20 }}
                              transition={{ duration: 0.2 }}
                          >
                            {/* Status indicator on left side */}
                            <div 
                              className={`absolute left-0 top-0 bottom-0 w-2.5 ${question.status === 'verified' ? 'bg-green-500' : question.status === 'flagged' ? 'bg-red-500' : 'bg-yellow-500'} flex items-center justify-center text-xs font-bold text-white`}
                              title={getStatusText(question.status)}
                              data-tooltip-id="status-tooltip"
                              data-tooltip-content={getStatusText(question.status)}
                            >
                              <span className="writing-vertical-rl transform rotate-180">{getStatusText(question.status)}</span>
                            </div>
                            <div className="flex items-start space-x-4 ml-4">
                              <div className="flex-shrink-0 mt-1">
                                {getTypeIcon(question.type, 'h-4 w-4')}
                              </div>
                              <div className="flex-1">
                                <p className="text-sm font-medium text-gray-900 dark:text-white flex items-center">
                                  {getTypeName(question.type)}
                                </p>
                                <p className="text-gray-600 dark:text-gray-300 mt-1 text-sm leading-relaxed">
                                  {question.question?.substring(0, 150)}{question.question && question.question.length > 150 ? '...' : ''}
                                </p>
                              </div>
                            </div>
                            <div className="flex-shrink-0 flex space-x-2 items-center">
                              <button
                                onClick={() => handleViewQuestion(question)}
                                className="p-1 text-blue-500 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition-colors"
                                title="View details"
                              >
                                <Eye className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => navigate(`/admin/courses/${courseId}/question/review/${question.id}`)}
                                className="p-1 text-green-500 hover:text-green-700 dark:text-green-400 dark:hover:text-green-300 transition-colors"
                                title="Review question"
                              >
                                <FileText className="h-4 w-4" />
                              </button>
                            </div>
                          </motion.li>
                      ))}
                    </AnimatePresence>
                  </ul>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      );
    }

    // Default to List View
    return (
      <div className="p-6">
        {/* The new, modern, animated search/filter/run-all UI is now handled in the main <main> block above. Remove the old block here. */}
        {/* (No duplicate search/filter/run-all UI here) */}
        <motion.div
          key="question-list"
          initial="hidden"
          animate="visible"
          variants={{
            hidden: { opacity: 0 },
            visible: {
              opacity: 1,
              transition: {
                delayChildren: 0.05,
                staggerChildren: 0.04
              }
            }
          }}
          className="space-y-5"
        >
          <AnimatePresence mode="wait">
            {runFilteredQuestions.map(question => (
              <motion.div
                key={question.id}
                variants={{
                  hidden: { opacity: 0, y: 10 },
                  visible: { opacity: 1, y: 0 },
                  exit: { opacity: 0, height: 0, transition: { duration: 0.2 } }
                }}
                transition={{ duration: 0.3, type: "spring", stiffness: 100, damping: 15 }}
                className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden shadow-sm hover:shadow-md transition-all duration-200 bg-white dark:bg-gray-800 relative"
              >
                {/* Slim colored bar for review status (left) */}
                <div className={`absolute left-0 top-0 bottom-0 w-1.5 rounded-r ${question.status === 'verified' ? 'bg-green-500' : question.status === 'flagged' ? 'bg-red-500' : 'bg-yellow-400'}`}></div>
                {/* Question Header */}
                <div
                  className="flex justify-between items-center p-5 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-750 pl-7"
                  onClick={() => toggleQuestion(question.id)}
                >
                  <div className="flex items-start space-x-4">
                    <div className="flex-shrink-0 mt-1">
                      <div className="p-2 rounded-md bg-gray-100 dark:bg-gray-700">
                        {getTypeIcon(question.type)}
                      </div>
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-900 dark:text-white flex items-center gap-2">
                        {getTypeName(question.type)}
                        {/* Review status badge (pill, icon+text, subtle) */}
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium shadow-sm border ml-2
                          ${question.status === 'verified' ? 'bg-green-50 text-green-700 border-green-200' :
                            question.status === 'flagged' ? 'bg-red-50 text-red-700 border-red-200' :
                            'bg-yellow-50 text-yellow-700 border-yellow-200'}`}
                          >
                          {question.status === 'verified' && <CheckCircle className="h-3.5 w-3.5 mr-0.5 text-green-500" />}
                          {question.status === 'flagged' && <Flag className="h-3.5 w-3.5 mr-0.5 text-red-500" />}
                          {(!question.status || question.status === 'not reviewed') && <Clock className="h-3.5 w-3.5 mr-0.5 text-yellow-500" />}
                          {getStatusText(question.status)}
                        </span>
                        
                        {/* Level badge */}
                        {(question.level || question.Level) && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium shadow-sm border ml-2
                            bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/20 dark:text-blue-300 dark:border-blue-800/50">
                            <BarChartIcon className="h-3.5 w-3.5 mr-0.5 text-blue-500" />
                            {question.level || question.Level}
                          </span>
                        )}
                        
                        {/* Time badge */}
                        {typeof question.time === 'number' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium shadow-sm border ml-2
                            bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-900/20 dark:text-purple-300 dark:border-purple-800/50">
                            <Clock className="h-3.5 w-3.5 mr-0.5 text-purple-500" />
                            {question.time} min
                          </span>
                        )}
                      </p>
                      <p className="text-gray-600 dark:text-gray-300 mt-1 text-sm leading-relaxed">
                        {question.question?.substring(0, 150)}{question.question && question.question.length > 150 ? '...' : ''}
                      </p>
                    </div>
                  </div>
                  {/* Run status badge (right) */}
                  <div className="flex items-center pl-4">
                    {getRunStatusBadge(runResults[question.id] || 'not-run')}
                    <motion.div
                      animate={{ rotate: expandedQuestionId === question.id ? 180 : 0 }}
                      transition={{ type: "spring", stiffness: 200, damping: 10 }}
                    >
                      <ChevronDown className="h-5 w-5 text-gray-400 dark:text-gray-500 ml-2" />
                    </motion.div>
                  </div>
                </div>

                {/* Expanded Question Details */}
                <AnimatePresence>
                  {expandedQuestionId === question.id && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ type: "spring", stiffness: 300, damping: 30 }}
                      className="overflow-hidden border-t border-gray-200 dark:border-gray-700"
                    >
                      <div className="px-5 py-4 space-y-4">
                        <div className="bg-gray-50 dark:bg-gray-700/50 p-4 rounded-md">
                           <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">Question:</p>
                          <div className="text-gray-700 dark:text-gray-300 prose dark:prose-invert prose-sm max-w-none">
                            <ReactMarkdown
                              rehypePlugins={[rehypeSanitize, rehypeRaw]}
                              remarkPlugins={[remarkGfm]}
                            >
                              {question.question}
                            </ReactMarkdown>
                          </div>
                        </div>

                        {/* Code snippet preview */}
                        {question.code && (
                          <div className="">
                            <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">
                              {question.type === 'debug' ? 'Buggy Code' : question.type === 'trace' ? 'Code to Trace' : 'Starter Code'}:
                            </p>
                            <div className="relative">
                              <pre className="p-3 bg-gray-100 dark:bg-gray-700 rounded border border-gray-200 dark:border-gray-600 overflow-x-auto text-sm text-gray-900 dark:text-white font-mono max-h-40">{question.code}</pre>
                              <div className="absolute top-2 right-2">
                                <motion.button
                                  whileHover={{ scale: 1.1 }}
                                  whileTap={{ scale: 0.9 }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    navigator.clipboard.writeText(question.code || '');
                                    toast.success('Code copied to clipboard');
                                  }}
                                  className="p-1 bg-gray-200 dark:bg-gray-600 rounded-md hover:bg-gray-300 dark:hover:bg-gray-500 transition-colors"
                                  title="Copy code"
                                >
                                  <Copy className="h-3.5 w-3.5 text-gray-700 dark:text-gray-300" />
                                </motion.button>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Test cases summary */}
                        {question.test_cases && question.test_cases.length > 0 && (
                          <div className="">
                            <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">Test Cases ({question.test_cases.length}):</p>
                            <div className="flex flex-wrap gap-2">
                              {question.test_cases.map((testCase, idx) => (
                                <div key={idx} className="inline-flex items-center px-2 py-1 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 text-xs rounded-md border border-blue-100 dark:border-blue-800/50 max-w-[250px] truncate">
                                  <span className="font-medium mr-1">#{idx + 1}:</span>
                                  Input: <span className="font-mono mr-1">{testCase.input.length > 10 ? testCase.input.substring(0, 10) + '...' : testCase.input}</span> → Output: <span className="font-mono">{testCase.expected_output.length > 10 ? testCase.expected_output.substring(0, 10) + '...' : testCase.expected_output}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Last edit information */}
                        {question.last_edit && (
                          <div className="mt-3">
                            <p className="text-sm text-gray-500 dark:text-gray-400">
                              <span className="font-medium">Last reviewer:</span> {question.last_edit}
                            </p>
                          </div>
                        )}

                        <div className="flex justify-end space-x-2 mt-4">
                          <motion.button
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/admin/courses/${courseId}/question/review/${question.id}`);
                            }}
                            className="flex items-center px-3 py-1.5 text-green-600 bg-green-50 dark:bg-green-900/20 dark:text-green-400 rounded-md hover:bg-green-100 dark:hover:bg-green-900/40 transition-colors text-sm"
                          >
                            <FileText className="h-4 w-4 mr-1" />
                            Review
                          </motion.button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      </div>
    );
  };

  // Add function to handle status change from QuestionDetailView
  const handleStatusChange = (updatedQuestion: Question) => {
    setQuestions(prev => 
      prev.map(q => q.id === updatedQuestion.id ? updatedQuestion : q)
    );
    setFilteredQuestions(prev => 
      prev.map(q => q.id === updatedQuestion.id ? updatedQuestion : q)
    );
    
    // Update the status on the server
    updateQuestionStatus(updatedQuestion);
  };

  // Function to update question status on the server
  const updateQuestionStatus = async (question: Question) => {
    try {
      const response = await fetch(`http://localhost:5001/api/admin/question/${question.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          status: question.status
        })
      });
      
      if (!response.ok) {
        throw new Error(`Failed to update question status: ${response.status}`);
      }
      
      toast.success(`Question status updated to ${question.status}`);
    } catch (error) {
      console.error('Error updating question status:', error);
      toast.error('Failed to update question status');
    }
  };

  // --- Run All Logic ---
  const handleRunAll = async () => {
    setRunLoading(true);
    const results: Record<number, 'passed' | 'failed' | 'partially-failed' | 'not-run'> = {};
    for (const q of filteredQuestions) {
      if (q.type !== 'complete-code' && q.type !== 'debug') {
        // Skip non-code questions
        continue;
      }
      if (!q.solution || !q.test_cases || q.test_cases.length === 0) {
        results[q.id] = 'failed';
        continue;
      }
      try {
        const response = await fetch('http://localhost:5001/api/execute-code', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'submit',
            questionId: q.id,
            code: q.solution,
            language: q.language || 'python',
            test_cases: q.test_cases
          })
        });
        if (!response.ok) throw new Error('Failed');
        const data = await response.json();
        const testResults = data.testResults || [];
        const passedCount = testResults.filter((t: any) => t.passed).length;
        if (passedCount === 4) results[q.id] = 'passed';
        else if (passedCount === 0) results[q.id] = 'failed';
        else results[q.id] = 'partially-failed';
      } catch {
        results[q.id] = 'failed';
      }
    }
    setRunResults(results);
    if (typeof window !== 'undefined' && courseId) {
      localStorage.setItem(`runResults_${courseId}`, JSON.stringify(results));
    }
    setRunLoading(false);
    toast.success('Run All complete!');
  };

  // --- Run Status Filtered Questions ---
  const runFilteredQuestions = useMemo(() => {
    if (runFilter === 'all') return filteredQuestions;
    return filteredQuestions.filter(q => runResults[q.id] === runFilter);
  }, [filteredQuestions, runResults, runFilter]);

  // --- Run Status Badge ---
  const getRunStatusBadge = (status: 'not-run' | 'passed' | 'failed' | 'partially-failed' | undefined) => {
    if (status === 'passed') return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-green-100 text-green-700"><CheckCircle className="h-4 w-4 mr-1 text-green-500" />Passed</span>;
    if (status === 'failed') return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-red-100 text-red-700"><XCircle className="h-4 w-4 mr-1 text-red-500" />Failed</span>;
    if (status === 'partially-failed') return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-yellow-100 text-yellow-700"><AlertTriangle className="h-4 w-4 mr-1 text-yellow-500" />Partial</span>;
    return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-gray-100 text-gray-500">Not Run</span>;
  };

  // Toggle level selection
  const toggleLevel = (level: string) => {
    try {
      setSelectedLevels(prev => {
        const newLevels = prev.includes(level)
          ? prev.filter(l => l !== level)
          : [...prev, level];
        console.log(`Level ${level} toggled, new levels:`, newLevels);
        return newLevels;
      });
    } catch (error) {
      console.error("Error toggling level:", error);
    }
  };

  return (
    <>
      {/* Header (outside AdminLayout for consistent top bar) */}
      <div className="bg-white dark:bg-gray-800 shadow z-10 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col md:flex-row justify-between items-center">
          <div className="flex items-center mb-4 md:mb-0">
            <button
              onClick={() => navigate('/admin/dashboard')}
              className="mr-4 p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              title="Back to Dashboard"
            >
              <ArrowLeft className="h-5 w-5 text-gray-600 dark:text-gray-300" />
            </button>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center">
              <Database className="h-7 w-7 mr-3 text-green-500" />
              {courseId} Question Bank
            </h1>
          </div>
          {/* View mode toggles */}
          <div className="flex space-x-2 rounded-md bg-gray-100 dark:bg-gray-700 p-1 text-sm">
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => setViewMode('list')}
              className={`px-3 py-1.5 rounded-md font-medium flex items-center transition-colors ${
                viewMode === 'list'
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
              }`}
            >
              <List className="h-4 w-4 mr-1" />
              List
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => setViewMode('topic')}
              className={`px-3 py-1.5 rounded-md font-medium flex items-center transition-colors ${
                viewMode === 'topic'
                   ? 'bg-blue-600 text-white shadow'
                  : 'text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
              }`}
            >
              <Bookmark className="h-4 w-4 mr-1" />
              Topics
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => setViewMode('stats')}
              className={`px-3 py-1.5 rounded-md font-medium flex items-center transition-colors ${
                viewMode === 'stats'
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
              }`}
            >
              <BarChartIcon className="h-4 w-4 mr-1" />
              Stats
            </motion.button>
          </div>
        </div>
              </div>
      {/* Main content inside AdminLayout for profile bar */}
      <AdminLayout>
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Search and Filter Bar */}
          {/* Only show search/filters if there are questions to filter */}
          {viewMode !== 'stats' && questions.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="bg-white dark:bg-gray-800 rounded-xl shadow-md p-4 mb-6"
            >
              <div className="flex flex-col md:flex-row gap-4">
                {/* Search Input */}
                <div className="relative flex-grow">
                  <Search className="absolute left-3 top-3 h-5 w-5 text-gray-400 dark:text-gray-500" />
                  <input
                    type="text"
                    placeholder="Search questions by text, topic, or code..."
                    value={searchTerm}
                    onChange={handleSearchChange}
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* Filter Toggle Button */}
                {(allTopics.length > 0 || allTypes.length > 0 || allDifficulties.length > 0) && (
                    <button
                      onClick={toggleFilterPanel}
                      className="flex items-center justify-center px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors"
                    >
                      <Filter className="h-5 w-5 mr-2" />
                      Filters {showFilterPanel ? <ChevronUp className="h-4 w-4 ml-1" /> : <ChevronDown className="h-4 w-4 ml-1" />}
                    </button>
                )}

                {/* Reset Button */}
                {(searchTerm || selectedTopics.length > 0 || selectedTypes.length > 0 || selectedDifficulties.length > 0) && (
                   <motion.button
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 10 }}
                      transition={{ duration: 0.2 }}
                      onClick={resetFilters}
                      className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors"
                    >
                      Reset
                    </motion.button>
                )}
              </div>

              {/* Filter Panel with Animation */}
              <AnimatePresence>
                {showFilterPanel && (
                  <motion.div
                    key="filter-panel"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.3 }}
                    className="overflow-hidden"
                    onAnimationStart={() => {
                      console.log('Filter panel animation started');
                    }}
                    onAnimationComplete={() => {
                      console.log('Filter panel animation completed');
                    }}
                  >
                    <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-6 p-4 border-t border-gray-200 dark:border-gray-700">
                      {/* Topic Filters */}
                      {allTopics.length > 0 && (
                         <div>
                          <h3 className="font-medium text-gray-900 dark:text-white mb-2 flex items-center"><Tag className="h-4 w-4 mr-2 text-purple-500" /> Filter by Topic</h3>
                          <div className="space-y-2 max-h-40 overflow-y-auto custom-scrollbar pr-2">
                            {allTopics.map(topic => (
                              <motion.div
                                key={topic}
                                className="flex items-center"
                                initial={{ opacity: 0, x: -5 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ duration: 0.2 }}
                              >
                                <input
                                  type="checkbox"
                                  id={`topic-${topic}`}
                                  checked={selectedTopics.includes(topic)}
                                  onChange={() => toggleTopic(topic)}
                                  className="h-4 w-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                                />
                                <label
                                  htmlFor={`topic-${topic}`}
                                  className="ml-2 text-sm text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer truncate flex-1"
                                  title={topic}
                                >
                                  {topic}
                                </label>
                              </motion.div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Type Filters */}
                      {allTypes.length > 0 && (
                         <div>
                          <h3 className="font-medium text-gray-900 dark:text-white mb-2 flex items-center"><Code2 className="h-4 w-4 mr-2 text-green-500" /> Question Types</h3>
                          <div className="space-y-2">
                            {allTypes.map(type => (
                              <motion.div
                                key={type}
                                className="flex items-center"
                                initial={{ opacity: 0, x: -5 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ duration: 0.2 }}
                              >
                                <input
                                  type="checkbox"
                                  id={`type-${type}`}
                                  checked={selectedTypes.includes(type)}
                                  onChange={() => toggleType(type)}
                                  className="h-4 w-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                                />
                                <label htmlFor={`type-${type}`} className="ml-2 flex items-center text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                                  {getTypeIcon(type, 'h-4 w-4 mr-1')}
                                  <span className="ml-1">{getTypeName(type)}</span>
                                </label>
                              </motion.div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Difficulty Filters */}
                      {allDifficulties.length > 0 && (
                         <div>
                          <h3 className="font-medium text-gray-900 dark:text-white mb-2 flex items-center"><BarChartIcon className="h-4 w-4 mr-2 text-orange-500" /> Difficulty</h3>
                          <div className="space-y-2">
                            {['easy', 'medium', 'hard'].filter(d => allDifficulties.includes(d)).map(difficulty => (
                              <motion.div
                                key={difficulty}
                                className="flex items-center"
                                initial={{ opacity: 0, x: 5 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ duration: 0.2 }}
                              >
                                <input
                                  type="checkbox"
                                  id={`difficulty-${difficulty}`}
                                  checked={selectedDifficulties.includes(difficulty)}
                                  onChange={() => toggleDifficulty(difficulty)}
                                  className="h-4 w-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                                />
                                <label htmlFor={`difficulty-${difficulty}`} className="ml-2 flex items-center text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                                  <span className="capitalize">{difficulty}</span>
                                </label>
                              </motion.div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Status Filters */}
                      <div>
                        <h3 className="font-medium text-gray-900 dark:text-white mb-2 flex items-center"><CheckCircle className="h-4 w-4 mr-2 text-green-500" /> Status</h3>
                        <div className="space-y-2">
                          {['not reviewed', 'verified', 'flagged'].map(status => (
                            <motion.div
                              key={status}
                              className="flex items-center"
                              initial={{ opacity: 0, x: 5 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ duration: 0.2 }}
                            >
                              <input
                                type="checkbox"
                                id={`status-${status}`}
                                checked={selectedStatuses.includes(status)}
                                onChange={() => toggleStatus(status)}
                                className="h-4 w-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                              />
                              <label htmlFor={`status-${status}`} className="ml-2 flex items-center text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                                <span className="capitalize">{getStatusText(status)}</span>
                              </label>
                            </motion.div>
                          ))}
                        </div>
                      </div>

                      {/* Level Filters */}
                      {allLevels.length > 0 && (
                        <div>
                          <h3 className="font-medium text-gray-900 dark:text-white mb-2 flex items-center"><BarChartIcon className="h-4 w-4 mr-2 text-blue-500" /> Level</h3>
                          <div className="space-y-2 max-h-40 overflow-y-auto custom-scrollbar pr-2">
                            {allLevels.map(level => (
                              <motion.div
                                key={level}
                                className="flex items-center"
                                initial={{ opacity: 0, x: 5 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ duration: 0.2 }}
                              >
                                <input
                                  type="checkbox"
                                  id={`level-${level}`}
                                  checked={selectedLevels.includes(level)}
                                  onChange={() => toggleLevel(level)}
                                  className="h-4 w-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                                />
                                <label
                                  htmlFor={`level-${level}`}
                                  className="ml-2 text-sm text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer truncate flex-1"
                                  title={level}
                                >
                                  {level}
                                </label>
                              </motion.div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}

          {/* Question Count Summary Bar (visible only in List/Topic view if questions exist) */}
          {viewMode !== 'stats' && questions.length > 0 && (
               <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.3 }}
                  className="bg-white dark:bg-gray-800 rounded-xl shadow-md p-4 mb-6"
                >
                  <div className="flex flex-wrap justify-between items-center">
                    <h2 className="text-xl font-semibold text-gray-900 dark:text-white flex-shrink-0 mr-4">
                      Questions ({filteredQuestions.length} of {questions.length})
                    </h2>

                    {/* Type breakdown */}
                    <div className="flex flex-wrap gap-3 mt-2 sm:mt-0">
                      {allTypes.map(type => {
                          const count = filteredQuestions.filter(q => q.type === type).length;
                          if (count === 0) return null; // Only show types that are present in filtered results
                          return (
                              <motion.div
                                  key={type}
                                  initial={{ opacity: 0, scale: 0.9 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  transition={{ duration: 0.2 }}
                                  className="flex items-center px-3 py-1 bg-gray-100 dark:bg-gray-700 rounded-full text-sm font-medium text-gray-700 dark:text-gray-300"
                              >
                                  {getTypeIcon(type, 'h-4 w-4 mr-1')}
                                  {count}
                              </motion.div>
                          );
                       })}
                    </div>
                  </div>
                </motion.div>
          )}

          {/* Add New Question Button (visible only in List/Topic view) */}
           {viewMode !== 'stats' && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: questions.length > 0 ? 0.4 : 0.3 }} // Adjust delay if no questions yet
                className={`flex justify-end mb-6 ${questions.length === 0 ? 'mt-6' : ''}`} // Add margin if no questions yet
              >
                <motion.button
                  whileHover={{
                    scale: 1.05,
                    boxShadow: "0 10px 15px -3px rgba(59, 130, 246, 0.3), 0 4px 6px -2px rgba(59, 130, 246, 0.15)"
                  }}
                  whileTap={{ scale: 0.95 }}
                  onClick={handleCreateQuestion}
                  className="px-6 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-lg hover:from-blue-600 hover:to-blue-700 shadow-lg transition-all duration-300 flex items-center font-medium text-base"
                >
                  <Plus className="h-5 w-5 mr-2" strokeWidth={2.5} />
                  Add New Question
                </motion.button>
              </motion.div>
           )}

          {viewMode !== 'stats' && (
            <div className="flex flex-wrap gap-2 justify-end mb-4">
              <button
                onClick={handleRunAll}
                disabled={runLoading || filteredQuestions.length === 0}
                className="flex items-center px-5 py-2 bg-gradient-to-r from-green-500 to-green-600 text-white rounded-lg shadow hover:from-green-600 hover:to-green-700 font-medium disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {runLoading ? <Loader2 className="h-5 w-5 mr-2 animate-spin" /> : <Play className="h-5 w-5 mr-2" />}
                {runLoading ? 'Running...' : 'Run All'}
              </button>
              {/* Run Status Filter Buttons */}
              <div className="flex items-center gap-1 ml-4">
                <button onClick={() => setRunFilter('all')} className={`px-3 py-1 rounded ${runFilter==='all'?'bg-blue-500 text-white':'bg-gray-200 text-gray-700'}`}>All</button>
                <button onClick={() => setRunFilter('passed')} className={`px-3 py-1 rounded ${runFilter==='passed'?'bg-green-500 text-white':'bg-gray-200 text-gray-700'}`}>Passed</button>
                <button onClick={() => setRunFilter('failed')} className={`px-3 py-1 rounded ${runFilter==='failed'?'bg-red-500 text-white':'bg-gray-200 text-gray-700'}`}>Failed</button>
                <button onClick={() => setRunFilter('partially-failed')} className={`px-3 py-1 rounded ${runFilter==='partially-failed'?'bg-yellow-500 text-white':'bg-gray-200 text-gray-700'}`}>Partial</button>
              </div>
            </div>
          )}

          {/* Question List, Topic View, or Stats View Container */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: viewMode === 'stats' ? 0.1 : (questions.length > 0 ? 0.5 : 0.4) }} // Adjust delay based on view and if initial questions exist
            className={`bg-white dark:bg-gray-800 rounded-xl shadow-md overflow-hidden ${viewMode !== 'stats' ? 'p-0 md:p-0' : 'p-0'}`} // Padding handled by renderUI
          >
          {renderUI()}
          </motion.div>
      </main>
      </AdminLayout>
    </>
  );
};

// --- Stats Components ---

// Question Distribution Summary
const QuestionDistributionSummary = ({ questions }: { questions: Question[] }) => {
  const totalQuestions = questions.length;

  const typeStats: Record<string, number> = {};
  questions.forEach(q => {
    if (!typeStats[q.type]) typeStats[q.type] = 0;
    typeStats[q.type]++;
  });

  const difficultyStats: Record<string, number> = { easy: 0, medium: 0, hard: 0 };
  questions.forEach(q => {
    const difficulty = (q.difficulty || 'medium').toLowerCase();
    if (difficultyStats[difficulty] !== undefined) {
      difficultyStats[difficulty]++;
    }
  });

   const uniqueTopics = new Set<string>();
  questions.forEach(q => {
    if (q.category || q.topic) {
      uniqueTopics.add(q.category || q.topic || 'Uncategorized');
    } else {
        uniqueTopics.add('Uncategorized');
    }
  });


  const statsCards = [
    { title: 'Total Questions', value: totalQuestions, icon: <FileText className="h-6 w-6 text-blue-500" />, color: COLOR_PALETTE.primary },
    { title: 'Unique Topics', value: uniqueTopics.size, icon: <Tag className="h-6 w-6 text-purple-500" />, color: COLOR_PALETTE.purple },
    { title: 'Code Questions', value: (typeStats['complete-code'] || 0) + (typeStats['debug'] || 0), icon: <Code className="h-6 w-6 text-green-500" />, color: COLOR_PALETTE.success },
    { title: 'Multiple Choice', value: typeStats['mcq'] || 0, icon: <FileQuestion className="h-6 w-6 text-orange-500" />, color: COLOR_PALETTE.orange },
    { title: 'Trace Questions', value: typeStats['trace'] || 0, icon: <Terminal className="h-6 w-6 text-cyan-500" />, color: COLOR_PALETTE.info },
    { title: 'Easy Questions', value: difficultyStats.easy, icon: <CheckCircle className="h-6 w-6 text-emerald-500" />, color: COLOR_PALETTE.success },
    { title: 'Medium Questions', value: difficultyStats.medium, icon: <AlertTriangle className="h-6 w-6 text-amber-500" />, color: COLOR_PALETTE.warning },
    { title: 'Hard Questions', value: difficultyStats.hard, icon: <XCircle className="h-6 w-6 text-red-500" />, color: COLOR_PALETTE.danger },
  ];

  return (
     <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
       {statsCards.map((card, index) => (
         <motion.div
           key={card.title}
           initial={{ opacity: 0, y: 20 }}
           animate={{ opacity: 1, y: 0 }}
           transition={{ duration: 0.3, delay: index * 0.05 }}
           className="relative p-4 rounded-lg border border-gray-200 dark:border-gray-700 shadow-sm flex items-center space-x-4"
           style={{ backgroundColor: `${card.color}15` }} // Use a slightly transparent color background
         >
           <div className={`p-2 rounded-md`} style={{ backgroundColor: `${card.color}40` }}> {/* Icon background with more opacity */}
              {React.cloneElement(card.icon, { className: `${card.icon.props.className} h-6 w-6` })}
           </div>
           <div>
             <p className="text-sm font-medium text-gray-600 dark:text-gray-400">{card.title}</p>
             <p className="text-xl font-bold text-gray-900 dark:text-white">{card.value}</p>
           </div>
         </motion.div>
       ))}
     </div>
   );
};


// Question Type Distribution Chart
const TypeDistributionChart = ({ questions }: { questions: Question[] }) => {
  const typeCounts: Record<string, number> = {};
  questions.forEach(q => {
    const typeName = getTypeName(q.type);
    if (!typeCounts[typeName]) {
      typeCounts[typeName] = 0;
    }
    typeCounts[typeName]++;
  });

  const data = Object.entries(typeCounts).map(([type, count], index) => ({
    type,
    count,
    value: count
  })).sort((a, b) => b.count - a.count);

  if (data.length === 0) {
    return <div className="text-center py-10 text-gray-500 dark:text-gray-400">No data available for Type Distribution.</div>;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
             <defs>
               {GRADIENT_COLORS.map((color, index) => (
                 <linearGradient key={`gradPie-${index}`} id={`colorPie-${index}`} x1="0" y1="0" x2="0" y2="1">
                   <stop offset="0%" stopColor={color} stopOpacity={0.9}/>
                   <stop offset="100%" stopColor={color} stopOpacity={0.5}/>
                 </linearGradient>
               ))}
             </defs>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              outerRadius={80}
               innerRadius={40}
              dataKey="value"
              nameKey="type"
              label={({ type, percent }) => `${type}: ${data.find(item => item.type === type)?.count || 0} (${(percent * 100).toFixed(1)}%)`}
              labelLine={false} // Use label directly, hide line
              animationBegin={0}
              animationDuration={1000}
              animationEasing="ease-out"
              stroke="#fff" // White stroke between slices
              strokeWidth={1}
            >
              {data.map((entry, index) => (
                <Cell key={`cell-pie-${index}`} fill={`url(#colorPie-${index % GRADIENT_COLORS.length})`} />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
            <Legend
              verticalAlign="bottom"
              layout="horizontal"
              formatter={renderColorfulLegendText}
              wrapperStyle={{ padding: '10px 0 0 0' }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      {/* Bar Chart for Type Count */}
       <div className="h-64 w-full">
           <ResponsiveContainer width="100%" height="100%">
               <BarChart
                   data={data}
                   margin={{ top: 20, right: 30, left: 5, bottom: 5 }}
               >
                   <defs>
                       {GRADIENT_COLORS.map((color, index) => (
                           <linearGradient key={`gradBarType-${index}`} id={`colorBarType-${index}`} x1="0" y1="0" x2="0" y2="1">
                               <stop offset="5%" stopColor={color} stopOpacity={0.8}/>
                               <stop offset="95%" stopColor={color} stopOpacity={0.4}/>
                           </linearGradient>
                       ))}
                   </defs>
                   <CartesianGrid strokeDasharray="3 3" opacity={0.5} vertical={false} />
                   <XAxis dataKey="type" tick={{ fontSize: 12 }} />
                   <YAxis allowDecimals={false} label={{ value: 'Count', angle: -90, position: 'insideLeft' }}/>
                   <Tooltip content={<CustomTooltip />} />
                   <Bar dataKey="count" name="Count" radius={[4, 4, 0, 0]}>
                       {data.map((entry, index) => (
                           <Cell key={`cell-bartype-${index}`} fill={`url(#colorBarType-${index % GRADIENT_COLORS.length})`} />
                       ))}
                   </Bar>
               </BarChart>
           </ResponsiveContainer>
       </div>
    </div>
  );
};

// Topic Distribution Chart
const TopicDistributionChart = ({ questions }: { questions: Question[] }) => {
  const topicCounts: Record<string, number> = {};
  questions.forEach(q => {
    const topic = q.category || q.topic || 'Uncategorized';
    if (!topicCounts[topic]) {
      topicCounts[topic] = 0;
    }
    topicCounts[topic]++;
  });

  const data = Object.entries(topicCounts).map(([topic, count], index) => ({
    topic,
    count
  })).sort((a, b) => b.count - a.count);

  if (data.length === 0) {
    return <div className="text-center py-10 text-gray-500 dark:text-gray-400">No data available for Topic Distribution.</div>;
  }

  return (
    <div className="h-80 w-full"> {/* Increased height for better readability with angled labels */}
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 20, right: 30, left: 20, bottom: 90 }} // Increased bottom margin for angled labels
        >
          <defs>
             {GRADIENT_COLORS.map((color, index) => (
               <linearGradient key={`gradTopic-${index}`} id={`colorTopic-${index}`} x1="0" y1="0" x2="0" y2="1">
                 <stop offset="5%" stopColor={color} stopOpacity={0.8}/>
                 <stop offset="95%" stopColor={color} stopOpacity={0.4}/>
               </linearGradient>
             ))}
           </defs>
          <CartesianGrid strokeDasharray="3 3" opacity={0.5} vertical={false} />
          <XAxis
            dataKey="topic"
            angle={-45} // Angle labels
            textAnchor="end" // Align text to the end of the tick
            height={90} // Provide space for labels
            interval={0} // Show all ticks
            tick={{ fontSize: 12 }}
             minTickGap={-5} // Allow slight overlap if needed
          />
          <YAxis
            label={{ value: 'Question Count', angle: -90, position: 'insideLeft', style: { textAnchor: 'middle' } }}
            tickFormatter={(value: number) => `${value}`}
             allowDecimals={false}
          />
          <Tooltip content={<CustomTooltip />} />
          <Legend
             verticalAlign="top"
             wrapperStyle={{ paddingBottom: 10 }}
             formatter={renderColorfulLegendText}
          />
          <Bar
            dataKey="count"
            name="Questions by Topic"
            radius={[4, 4, 0, 0]}
          >
            {data.map((entry, index) => (
              <Cell key={`cell-topic-${index}`} fill={`url(#colorTopic-${index % GRADIENT_COLORS.length})`} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

// New component for Difficulty Breakdown by Type (Stacked Bar Chart)
const DifficultyByTypeChart = ({ questions }: { questions: Question[] }) => {
   const typeDifficultyCounts: Record<string, Record<string, number>> = {};
   const types: string[] = [];
   const difficulties = ['easy', 'medium', 'hard'];

   questions.forEach(q => {
      const typeName = getTypeName(q.type);
      const difficulty = q.difficulty?.toLowerCase() || 'medium'; // Default to medium

      if (!typeDifficultyCounts[typeName]) {
         typeDifficultyCounts[typeName] = { easy: 0, medium: 0, hard: 0 };
         types.push(typeName);
      }
      if (typeDifficultyCounts[typeName][difficulty] !== undefined) {
         typeDifficultyCounts[typeName][difficulty]++;
      }
   });

   const data = types.map(type => ({
      type,
      ...typeDifficultyCounts[type]
   })).sort((a, b) => getTypeName(a.type as Question['type']).localeCompare(getTypeName(b.type as Question['type']))); // Sort by type name

   if (data.length === 0) {
      return <div className="text-center py-10 text-gray-500 dark:text-gray-400">No data available for Difficulty Breakdown by Type.</div>;
   }

   const difficultyColors: Record<string, string> = {
     easy: COLOR_PALETTE.success,   // Calm Green
     medium: COLOR_PALETTE.warning, // Muted Gold
     hard: COLOR_PALETTE.danger    // Soft Rose
   };


   return (
       <div className="h-64 w-full">
           <ResponsiveContainer width="100%" height="100%">
               <BarChart
                   data={data}
                   margin={{ top: 20, right: 30, left: 5, bottom: 5 }}
                   barGap={0} // No gap between stacked bars
                   barCategoryGap={10} // Gap between categories (types)
               >
                  <defs>
                       {Object.entries(difficultyColors).map(([key, color]) => (
                           <linearGradient key={`gradDiff-${key}`} id={`colorDiff-${key}`} x1="0" y1="0" x2="0" y2="1">
                               <stop offset="5%" stopColor={color} stopOpacity={0.8}/>
                               <stop offset="95%" stopColor={color} stopOpacity={0.4}/>
                           </linearGradient>
                       ))}
                   </defs>
                   <CartesianGrid strokeDasharray="3 3" opacity={0.5} vertical={false} />
                   <XAxis dataKey="type" tick={{ fontSize: 12 }} />
                   <YAxis allowDecimals={false} label={{ value: 'Count', angle: -90, position: 'insideLeft' }}/>
                   <Tooltip content={<CustomTooltip />} />
                   <Legend
                      verticalAlign="top"
                      wrapperStyle={{ paddingBottom: 10 }}
                      formatter={renderColorfulLegendText}
                   />
                   {difficulties.map(difficulty => (
                       <Bar
                           key={difficulty}
                           dataKey={difficulty}
                           stackId="a" // Stack bars by using the same stackId
                           name={`${difficulty.charAt(0).toUpperCase() + difficulty.slice(1)}`}
                           fill={`url(#colorDiff-${difficulty})`} // Use gradient fill
                           radius={[4, 4, 0, 0]} // Apply radius to the top of each segment
                       />
                   ))}
               </BarChart>
           </ResponsiveContainer>
       </div>
   );
};

// Level by Type Chart
const LevelByTypeChart = ({ questions }: { questions: Question[] }) => {
  // Get levels from questions that have level data
  const questionsWithLevel = questions.filter(q => q.level || q.Level);
  
  // If not enough data, show a message
  if (questionsWithLevel.length === 0) {
    return <div className="text-center py-10 text-gray-500 dark:text-gray-400">No level data available for comparison.</div>;
  }

  // Group by type and count levels
  const typeGroups = {} as Record<string, Record<string, number>>;
  
  questionsWithLevel.forEach(q => {
    const type = getTypeName(q.type);
    const level = q.level || q.Level || 'Unknown';
    
    if (!typeGroups[type]) {
      typeGroups[type] = {};
    }
    
    if (!typeGroups[type][level]) {
      typeGroups[type][level] = 0;
    }
    
    typeGroups[type][level]++;
  });

  // Create data for stacked bar chart
  const allLevels = Array.from(new Set(questionsWithLevel.map(q => q.level || q.Level))).filter(Boolean) as string[];
  
  const data = Object.entries(typeGroups).map(([type, levels]) => {
    const result: Record<string, any> = { type };
    allLevels.forEach(level => {
      result[level] = levels[level] || 0;
    });
    return result;
  });

  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
        >
          <CartesianGrid strokeDasharray="3 3" opacity={0.5} vertical={false} />
          <XAxis dataKey="type" />
          <YAxis label={{ value: 'Question Count', angle: -90, position: 'insideLeft' }} allowDecimals={false} />
          <Tooltip content={<CustomTooltip />} />
          <Legend formatter={renderColorfulLegendText} />
          
          {allLevels.map((level, index) => (
            <Bar 
              key={`level-${level}`} 
              dataKey={level} 
              name={`Level: ${level}`} 
              stackId="a" 
              fill={`url(#colorLevel-${index % GRADIENT_COLORS.length})`}
            />
          ))}
          
          <defs>
            {GRADIENT_COLORS.map((color, index) => (
              <linearGradient key={`gradLevel-${index}`} id={`colorLevel-${index}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={color} stopOpacity={0.8}/>
                <stop offset="95%" stopColor={color} stopOpacity={0.4}/>
              </linearGradient>
            ))}
          </defs>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export default CourseQuestions;