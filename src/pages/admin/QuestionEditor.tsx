import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Code,
  Bug,
  Terminal,
  FileQuestion,
  X,
  Save,
  Plus,
  Trash,
  AlertCircle,
  CheckCircle,
  BookOpen,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  Flag,
  MessageSquare
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import rehypeRaw from 'rehype-raw';
import remarkGfm from 'remark-gfm';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../../contexts/AuthContext';
import AdminLayout from '../../components/AdminLayout';

interface TestCase {
  id?: number;
  input: string;
  expected_output: string;
}

interface QuestionData {
  id?: number;
  type: 'complete-code' | 'debug' | 'trace' | 'mcq';
  topic: string;
  question: string;
  solution?: string;
  code?: string;
  test_cases?: TestCase[];
  course_id?: string;
  language?: string;
  description?: string;
  status?: 'not reviewed' | 'verified' | 'flagged';
  comments?: string;
  level?: string;
  modified_by?: string;
  last_modified?: string;
}

interface QuestionEditorProps {
  isNew?: boolean;
}

const QuestionEditor: React.FC<QuestionEditorProps> = ({ 
  isNew = false 
}) => {
  const navigate = useNavigate();
  const { courseId, questionId } = useParams<{ courseId: string, questionId: string }>();
  const { user } = useAuth();
  
  const [formData, setFormData] = useState<QuestionData>({
    type: 'complete-code',
    topic: '',
    question: '',
    solution: '',
    code: '',
    test_cases: [],
    course_id: courseId,
    language: 'python',
    description: '',
    status: 'not reviewed',
    comments: '',
    level: '',
    modified_by: user?.full_name || 'Unknown',
    last_modified: new Date().toISOString()
  });
  
  const [isSaving, setIsSaving] = useState(false);
  const [initialLoad, setInitialLoad] = useState(true);
  const [testCaseError, setTestCaseError] = useState<string | null>(null);
  const [previewMarkdown, setPreviewMarkdown] = useState(false);
  const [previewSolution, setPreviewSolution] = useState(false);
  const [compileResult, setCompileResult] = useState<string | null>(null);
  const [isCompiling, setIsCompiling] = useState(false);
  const [isFlagged, setIsFlagged] = useState(false);
  const [isVerified, setIsVerified] = useState(false);

  useEffect(() => {
    // Check if admin is authenticated
    const adminAuthenticated = localStorage.getItem('adminAuthenticated');
    if (!adminAuthenticated || adminAuthenticated !== 'true') {
      toast.error('Please login as administrator');
      navigate('/admin/login');
      return;
    }
    if (!isNew && questionId) {
      fetchQuestionData(questionId);
    }
    if (initialLoad) {
      setInitialLoad(false);
    }
    
    // Update user information whenever it changes
    if (user?.full_name) {
      setFormData(prev => ({
        ...prev,
        modified_by: user.full_name
      }));
    }
  }, [questionId, courseId, initialLoad, isNew, user]);

  const fetchQuestionData = async (id: string) => {
    try {
      const response = await fetch(`http://localhost:5001/api/admin/question/${id}`);
      if (!response.ok) {
        throw new Error(`Failed to fetch question: ${response.status}`);
      }
      
      const data = await response.json();
      
      const testCases = data.test_cases || [];
      
      const initialTestCases = testCases.length > 0 
        ? testCases 
        : (data.type === 'complete-code' || data.type === 'debug') 
          ? [{ input: '', expected_output: '' }] 
          : [];
      
      // Now use status and comments from database
      
      setFormData({
        ...data,
        course_id: courseId,
        test_cases: initialTestCases,
        language: data.language || 'python',
        question: data.question || '',
        description: data.description || '',
        status: data.status || 'not reviewed',
        comments: data.comments || '',
        level: data.level || '',
        modified_by: data.modified_by || 'Unknown',
        last_modified: data.last_modified || new Date().toISOString()
      });
      
      setIsFlagged(data.status === 'flagged');
      setIsVerified(data.status === 'verified');
      
    } catch (error) {
      console.error('Error fetching question:', error);
      toast.error('Failed to load question details');
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => {
      if (name === 'type') {
        if ((value === 'complete-code' || value === 'debug') && (!prev.test_cases || prev.test_cases.length === 0)) {
          return {
            ...prev,
            [name]: value,
            test_cases: [{ input: '', expected_output: '' }]
          };
        }
      }
      return { ...prev, [name]: value };
    });
  };

  const handleAddTestCase = () => {
    setFormData(prev => ({
      ...prev,
      test_cases: [...(prev.test_cases || []), { input: '', expected_output: '' }]
    }));
    setTestCaseError(null);
  };

  const handleRemoveTestCase = (index: number) => {
    setFormData(prev => {
      const updatedTestCases = (prev.test_cases || []).filter((_, i) => i !== index);
      return { ...prev, test_cases: updatedTestCases };
    });
  };

  const handleTestCaseChange = (index: number, field: string, value: string) => {
    setFormData(prev => {
      const updatedTestCases = [...(prev.test_cases || [])];
      updatedTestCases[index] = { ...updatedTestCases[index], [field]: value };
      return { ...prev, test_cases: updatedTestCases };
    });
    setTestCaseError(null);
  };

  const validateTestCases = () => {
    if (formData.type !== 'complete-code' && formData.type !== 'debug') {
      return true;
    }
    
    if (!formData.test_cases || formData.test_cases.length === 0) {
      setTestCaseError("At least one test case is required for code questions");
      return false;
    }
    
    const emptyTestCase = formData.test_cases.some(
      tc => !tc.input.trim() || !tc.expected_output.trim()
    );
    
    if (emptyTestCase) {
      setTestCaseError("All test cases must have both input and expected output");
      return false;
    }
    
    return true;
  };

  const handleToggleFlag = () => {
    const newStatus = isFlagged ? 'not reviewed' : 'flagged';
    setIsFlagged(!isFlagged);
    setIsVerified(false);
    setFormData(prev => ({
      ...prev,
      status: newStatus
    }));
    
    toast.success(isFlagged 
      ? 'Question unflagged' 
      : 'Question flagged for review');
  };
  
  const handleToggleVerify = () => {
    const newStatus = isVerified ? 'not reviewed' : 'verified';
    setIsVerified(!isVerified);
    setIsFlagged(false);
    setFormData(prev => ({
      ...prev,
      status: newStatus
    }));
    
    toast.success(isVerified 
      ? 'Question verification removed' 
      : 'Question verified');
  };
  
  const handleCompileSolution = async () => {
    if (!formData.solution || !formData.test_cases || formData.test_cases.length === 0) {
      toast.error('Solution and test cases are required for compilation');
      return;
    }
    
    setIsCompiling(true);
    setCompileResult(null);
    
    try {
      const response = await fetch('http://localhost:5001/api/admin/compile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          language: formData.language || 'python',
          solution: formData.solution,
          test_cases: formData.test_cases
        })
      });
      
      if (!response.ok) {
        throw new Error(`Compilation failed: ${response.status}`);
      }
      
      const result = await response.json();
      setCompileResult(result.output);
      
      if (result.success) {
        toast.success('Compilation successful!');
      } else {
        toast.error('Compilation failed with errors');
      }
    } catch (error) {
      console.error('Error compiling solution:', error);
      toast.error('Failed to compile solution');
      setCompileResult('Error: Failed to connect to compilation service');
    } finally {
      setIsCompiling(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    
    try {
      const requiredFields = ['type', 'topic', 'question'];
      const missingFields = requiredFields.filter(field => !formData[field as keyof QuestionData]);
      
      if (missingFields.length > 0) {
        toast.error(`Please fill in all required fields: ${missingFields.join(', ')}`);
        setIsSaving(false);
        return;
      }
      
      if (!validateTestCases()) {
        setIsSaving(false);
        return;
      }
      
      // Add current user and timestamp
      const updatedFormData = {
        ...formData,
        modified_by: user?.full_name || 'Unknown',
        last_modified: new Date().toISOString()
      };
      
      // API endpoint and method based on whether this is a new question
      const endpoint = isNew 
        ? `http://localhost:5001/api/admin/question/create`
        : `http://localhost:5001/api/admin/question/${questionId}/update`;
      
      const method = isNew ? 'POST' : 'PUT';
      
      const response = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updatedFormData)
      });
      
      if (!response.ok) {
        throw new Error(`Failed to ${isNew ? 'create' : 'update'} question: ${response.status}`);
      }
      
      const data = await response.json();
      
      // Display success message
      toast.success(`Question ${isNew ? 'created' : 'updated'} successfully`);
      
      // Navigate back to course questions page
      navigate(`/admin/courses/${courseId}`);
    } catch (error) {
      console.error(`Error ${isNew ? 'creating' : 'updating'} question:`, error);
      toast.error(`Failed to ${isNew ? 'create' : 'update'} question. Please try again.`);
    } finally {
      setIsSaving(false);
    }
  };

  const getTypeIcon = (type: QuestionData['type']) => {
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

  const getTestCaseLabel = (type: QuestionData['type']) => {
    switch(type) {
      case 'debug':
        return 'Test Cases (For Validation)';
      case 'complete-code':
      default:
        return 'Test Cases';
    }
  };

  // Parse MCQ solution format to extract options and correct answer
  const parseMcqSolution = (solution: string) => {
    if (!solution) return { options: [], correctAnswer: '', isValid: false };
    
    try {
      // Strategy 1: "A) option1 | B) option2 | C) option3 | D) option4 answer:C"
      let parts = solution.split(/\s+answer:\s*/i);
      if (parts.length >= 2) {
        const optionsText = parts[0].trim();
        const correctAnswer = parts[1].trim();
        
        // Split options by "|" and clean them up
        const options = optionsText.split('|').map(option => option.trim()).filter(option => option.length > 0);
        
        if (options.length > 0) {
          return { options, correctAnswer, isValid: true };
        }
      }
      
      // Strategy 2: Look for options without explicit "answer:" separator
      const pipeOptions = solution.split('|').map(option => option.trim()).filter(option => option.length > 0);
      if (pipeOptions.length >= 2) {
        // Try to extract answer from the last option or look for patterns
        const lastOption = pipeOptions[pipeOptions.length - 1];
        const answerMatch = lastOption.match(/answer:\s*([A-Z])/i);
        if (answerMatch) {
          const correctAnswer = answerMatch[1].toUpperCase();
          const cleanOptions = pipeOptions.slice(0, -1);
          cleanOptions.push(lastOption.replace(/\s*answer:\s*[A-Z]/i, '').trim());
          return { options: cleanOptions.filter(opt => opt.length > 0), correctAnswer, isValid: true };
        }
        return { options: pipeOptions, correctAnswer: '', isValid: true };
      }
      
      return { options: [], correctAnswer: '', isValid: false };
    } catch (error) {
      console.error('Error parsing MCQ solution:', error);
      return { options: [], correctAnswer: '', isValid: false };
    }
  };

  return (
    <AdminLayout>
      <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-6 mb-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center">
            <button 
              onClick={() => navigate(`/admin/courses/${courseId}`)}
              className="mr-4 p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700"
            >
              <ArrowLeft className="h-5 w-5 text-gray-500 dark:text-gray-400" />
            </button>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">
              {isNew ? 'Create New Question' : 'Edit Question'}
            </h1>
          </div>
          
          <div className="flex items-center space-x-2">
            {!isNew && (
              <>
                <button 
                  onClick={handleToggleFlag}
                  className={`flex items-center px-3 py-2 rounded-md text-sm font-medium ${
                    isFlagged 
                      ? 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-200' 
                      : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
                  }`}
                >
                  <Flag className={`h-4 w-4 mr-1 ${isFlagged ? 'text-red-500' : 'text-gray-500 dark:text-gray-400'}`} />
                  {isFlagged ? 'Flagged' : 'Flag Issue'}
                </button>
                
                <button 
                  onClick={handleToggleVerify}
                  className={`flex items-center px-3 py-2 rounded-md text-sm font-medium ${
                    isVerified 
                      ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-200' 
                      : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
                  }`}
                >
                  <CheckCircle className={`h-4 w-4 mr-1 ${isVerified ? 'text-green-500' : 'text-gray-500 dark:text-gray-400'}`} />
                  {isVerified ? 'Verified' : 'Verify'}
                </button>
              </>
            )}
          </div>
        </div>
        
        {/* Last modified info */}
        {!isNew && formData.modified_by && formData.last_modified && (
          <div className="mb-6 text-sm text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-700/30 rounded-md p-2">
            <p>Last modified by: <span className="font-medium">{formData.modified_by}</span></p>
            <p>Last modified: <span className="font-medium">
              {new Date(formData.last_modified).toLocaleString()}
            </span></p>
          </div>
        )}
        
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          <div className="bg-gray-50 dark:bg-gray-750 p-4 rounded-lg mb-6">
            <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-4">Basic Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="mb-4">
                <label htmlFor="type" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Question Type*
                </label>
                <select
                  id="type"
                  name="type"
                  value={formData.type}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="complete-code">Complete Code</option>
                  <option value="debug">Debug & Correct</option>
                  <option value="trace">Trace & Find Output</option>
                  <option value="mcq">Multiple Choice</option>
                </select>
              </div>
              
              {(formData.type === 'complete-code' || formData.type === 'debug' || formData.type === 'trace') && (
                <div className="mb-4">
                  <label htmlFor="language" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Programming Language
                  </label>
                  <select
                    id="language"
                    name="language"
                    value={formData.language || 'python'}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="python">Python</option>
                    <option value="java">Java</option>
                    <option value="cpp">C++</option>
                    <option value="javascript">JavaScript</option>
                  </select>
                </div>
              )}
            </div>
            
            <div className="mb-4">
              <label htmlFor="topic" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Topic*
              </label>
              <input
                type="text"
                id="topic"
                name="topic"
                value={formData.topic}
                onChange={handleChange}
                placeholder="e.g., Computing with Strings v3, Variables, Functions"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                required
              />
            </div>
            
            <div className="mb-4">
              <label htmlFor="level" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Level
              </label>
              <input
                type="text"
                id="level"
                name="level"
                value={formData.level || ''}
                onChange={handleChange}
                placeholder="e.g., 1, 2, 3"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            
            <div className="mb-4">
              <label htmlFor="description" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Short Description <span className="text-xs text-gray-500">(Used for question listings)</span>
              </label>
              <input
                type="text"
                id="description"
                name="description"
                value={formData.description || ''}
                onChange={handleChange}
                placeholder="Brief description of the question..."
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          <div className="bg-gray-50 dark:bg-gray-750 p-4 rounded-lg mb-6">
            <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-4">Question Content</h3>
            <div className="mb-4">
              <div className="flex justify-between items-center mb-2">
                <label htmlFor="question" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Question Text* <span className="text-xs text-gray-500">(Supports Markdown)</span>
                </label>
                <button
                  type="button"
                  onClick={() => setPreviewMarkdown(!previewMarkdown)}
                  className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 flex items-center"
                >
                  {previewMarkdown ? (
                    <>
                      <ChevronUp className="h-4 w-4 mr-1" />
                      Hide Preview
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-4 w-4 mr-1" />
                      Show Preview
                    </>
                  )}
                </button>
              </div>
              <textarea
                id="question"
                name="question"
                value={formData.question}
                onChange={handleChange}
                rows={4}
                placeholder="Enter the question description here..."
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                required
              />
              
              <AnimatePresence>
                {previewMarkdown && formData.question && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                    className="mt-3 border-t border-gray-200 dark:border-gray-700 pt-3 overflow-hidden"
                  >
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">Preview:</p>
                    <div className="p-4 bg-white dark:bg-gray-800 rounded-lg prose dark:prose-invert prose-sm max-w-none">
                      <ReactMarkdown
                        rehypePlugins={[rehypeSanitize, rehypeRaw]}
                        remarkPlugins={[remarkGfm]}
                      >
                        {formData.question}
                      </ReactMarkdown>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
          
          <div className="bg-gray-50 dark:bg-gray-750 p-4 rounded-lg mb-6">
            <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-4">Solution & Implementation</h3>
            <div className="mb-4">
              <div className="flex justify-between items-center mb-2">
                <label htmlFor="solution" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Solution/Answer <span className="text-xs text-gray-500">(Supports Markdown)</span>
                </label>
                <div className="flex items-center space-x-2">
                  {(formData.type === 'complete-code' || formData.type === 'debug') && (
                    <button
                      type="button"
                      onClick={handleCompileSolution}
                      disabled={isCompiling || !formData.solution}
                      className={`text-sm flex items-center px-3 py-1 rounded ${
                        isCompiling 
                          ? 'bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400' 
                          : 'bg-green-100 text-green-700 hover:bg-green-200 dark:bg-green-900/30 dark:text-green-400'
                      }`}
                    >
                      {isCompiling ? (
                        <RefreshCw className="h-4 w-4 mr-1 animate-spin" />
                      ) : (
                        <Terminal className="h-4 w-4 mr-1" />
                      )}
                      {isCompiling ? 'Compiling...' : 'Test Solution'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPreviewSolution(!previewSolution)}
                    className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 flex items-center"
                  >
                    {previewSolution ? (
                      <>
                        <ChevronUp className="h-4 w-4 mr-1" />
                        Hide Preview
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-4 w-4 mr-1" />
                        Show Preview
                      </>
                    )}
                  </button>
                </div>
              </div>
              <textarea
                id="solution"
                name="solution"
                value={formData.solution || ''}
                onChange={handleChange}
                rows={6}
                placeholder={formData.type === 'mcq' 
                  ? "For MCQ: Enter options and answer like: A) option1 | B) option2 | C) option3 | D) option4 answer:C"
                  : "Enter the solution or expected answer..."
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-blue-500 focus:border-blue-500 font-mono"
              />
              
              {formData.type === 'mcq' && (
                <div className="mt-3 p-3 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg">
                  <h4 className="text-sm font-semibold text-purple-800 dark:text-purple-200 mb-2">MCQ Format Guide:</h4>
                  <p className="text-sm text-purple-700 dark:text-purple-300 mb-2">
                    Use the following format for multiple choice questions:
                  </p>
                  <code className="text-xs bg-purple-100 dark:bg-purple-900/40 px-2 py-1 rounded text-purple-800 dark:text-purple-200">
                    A) First option | B) Second option | C) Third option | D) Fourth option answer:B
                  </code>
                  <ul className="text-xs text-purple-600 dark:text-purple-400 mt-2 space-y-1">
                    <li>• Separate options with " | " (pipe with spaces)</li>
                    <li>• Start each option with letter and closing parenthesis (A), B), etc.)</li>
                    <li>• End with "answer:" followed by the correct letter</li>
                    <li>• The correct answer letter should match one of your options</li>
                  </ul>
                </div>
              )}
              
              <AnimatePresence>
                {previewSolution && formData.solution && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                    className="mt-3 border-t border-gray-200 dark:border-gray-700 pt-3 overflow-hidden"
                  >
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">Preview:</p>
                    {formData.type === 'mcq' ? (
                      // Special MCQ Preview
                      (() => {
                        const { options, correctAnswer, isValid } = parseMcqSolution(formData.solution);
                        
                        return (
                          <div className="p-4 bg-white dark:bg-gray-800 rounded-lg">
                            {isValid && options.length > 0 ? (
                              <div className="bg-gradient-to-br from-purple-50 to-violet-50 dark:from-purple-900/20 dark:to-violet-900/20 border border-purple-200 dark:border-purple-700 rounded-lg p-4">
                                <h4 className="text-sm font-semibold text-purple-800 dark:text-purple-200 mb-3 flex items-center">
                                  <FileQuestion className="h-4 w-4 mr-2" />
                                  Multiple Choice Options
                                </h4>
                                
                                <div className="space-y-2">
                                  {options.map((option, index) => {
                                    const optionMatch = option.match(/^([A-Z])\)\s*(.+)$/);
                                    const optionLetter = optionMatch ? optionMatch[1] : String.fromCharCode(65 + index);
                                    const optionText = optionMatch ? optionMatch[2] : option.replace(/^[A-Z]\)\s*/, '');
                                    const isCorrect = optionLetter === correctAnswer.toUpperCase();
                                    
                                    return (
                                      <div
                                        key={index}
                                        className={`p-3 rounded border flex items-center text-sm ${
                                          isCorrect
                                            ? 'bg-green-50 dark:bg-green-900/20 border-green-300 dark:border-green-700'
                                            : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700'
                                        }`}
                                      >
                                        <div className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs mr-3 ${
                                          isCorrect 
                                            ? 'bg-green-500 text-white'
                                            : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
                                        }`}>
                                          {isCorrect ? '✓' : optionLetter}
                                        </div>
                                        <span className={`${
                                          isCorrect 
                                            ? 'text-green-800 dark:text-green-200 font-medium' 
                                            : 'text-gray-700 dark:text-gray-300'
                                        }`}>
                                          {optionLetter}) {optionText}
                                        </span>
                                        {isCorrect && (
                                          <span className="ml-auto text-xs text-green-600 dark:text-green-400 font-medium">
                                            Correct
                                          </span>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                                
                                {correctAnswer && (
                                  <div className="mt-3 p-2 bg-green-100 dark:bg-green-900/30 border border-green-300 dark:border-green-700 rounded text-xs">
                                    <span className="text-green-700 dark:text-green-300 font-medium">
                                      Correct Answer: {correctAnswer.toUpperCase()}
                                    </span>
                                  </div>
                                )}
                              </div>
                            ) : (
                              // Fallback for invalid MCQ format
                              <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-300 dark:border-yellow-700 rounded p-3">
                                <p className="text-sm text-yellow-700 dark:text-yellow-300 mb-2">
                                  ⚠️ MCQ format not recognized. Expected: "A) option1 | B) option2 | C) option3 | D) option4 answer:C"
                                </p>
                                <div className="bg-white dark:bg-gray-800 border border-yellow-300 dark:border-yellow-600 rounded p-2">
                                  <pre className="text-xs text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                                    {formData.solution}
                                  </pre>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()
                    ) : (
                      // Regular markdown preview for other types
                      <div className="p-4 bg-white dark:bg-gray-800 rounded-lg prose dark:prose-invert prose-sm max-w-none">
                        <ReactMarkdown
                          rehypePlugins={[rehypeSanitize, rehypeRaw]}
                          remarkPlugins={[remarkGfm]}
                        >
                          {formData.solution}
                        </ReactMarkdown>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
              
              <AnimatePresence>
                {compileResult && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.3 }}
                    className="mt-4 border rounded-md overflow-hidden"
                  >
                    <div className="bg-gray-100 dark:bg-gray-700 border-b px-4 py-2 text-sm font-medium">
                      Compilation Results
                    </div>
                    <pre className="p-4 bg-black text-green-400 font-mono text-sm overflow-x-auto max-h-60">
                      {compileResult}
                    </pre>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          
            {(formData.type === 'complete-code' || formData.type === 'debug' || formData.type === 'trace') && (
              <div className="mb-4 mt-6">
                <label htmlFor="code" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  {formData.type === 'debug' ? 'Buggy Code' : formData.type === 'trace' ? 'Code to Trace' : 'Starter Code'}
                </label>
                <div className="relative">
                  <textarea
                    id="code"
                    name="code"
                    value={formData.code || ''}
                    onChange={handleChange}
                    rows={8}
                    placeholder={`Enter ${formData.type === 'debug' ? 'buggy code' : formData.type === 'trace' ? 'code to trace' : 'starter code'}...`}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-blue-500 focus:border-blue-500 font-mono"
                  />
                  <div className="absolute right-2 top-2">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300">
                      {formData.language || 'python'}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
          
          {(formData.type === 'complete-code' || formData.type === 'debug') && (
            <div className="bg-gray-50 dark:bg-gray-750 p-4 rounded-lg mb-6">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300">
                  {getTestCaseLabel(formData.type)}
                </h3>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  type="button"
                  onClick={handleAddTestCase}
                  className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 flex items-center"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Add Test Case
                </motion.button>
              </div>
              
              {testCaseError && (
                <div className="mb-3 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md text-sm text-red-600 dark:text-red-400 flex items-start">
                  <AlertCircle className="h-5 w-5 mr-2 flex-shrink-0 mt-0.5" />
                  <span>{testCaseError}</span>
                </div>
              )}
              
              {formData.test_cases && formData.test_cases.length > 0 ? (
                <div className="space-y-4">
                  {formData.test_cases.map((testCase, index) => (
                    <motion.div 
                      key={index}
                      initial={initialLoad ? {} : { opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3 }}
                      className="p-4 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg relative"
                    >
                      <div className="absolute top-2 right-2">
                        <motion.button
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          type="button"
                          onClick={() => handleRemoveTestCase(index)}
                          className="text-gray-400 hover:text-red-500 dark:text-gray-500 dark:hover:text-red-400 p-1 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700"
                        >
                          <Trash className="h-4 w-4" />
                        </motion.button>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label htmlFor={`input-${index}`} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Input
                          </label>
                          <textarea
                            id={`input-${index}`}
                            value={testCase.input}
                            onChange={(e) => handleTestCaseChange(index, 'input', e.target.value)}
                            rows={3}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
                            placeholder="Input for test case..."
                          />
                        </div>
                        <div>
                          <label htmlFor={`output-${index}`} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Expected Output
                          </label>
                          <textarea
                            id={`output-${index}`}
                            value={testCase.expected_output}
                            onChange={(e) => handleTestCaseChange(index, 'expected_output', e.target.value)}
                            rows={3}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
                            placeholder="Expected output..."
                          />
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 border border-dashed border-gray-300 dark:border-gray-600 rounded-lg">
                  <p className="text-gray-500 dark:text-gray-400 mb-3">No test cases added yet</p>
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    type="button"
                    onClick={handleAddTestCase}
                    className="px-4 py-2 bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 rounded-md hover:bg-blue-200 dark:hover:bg-blue-800/30 inline-flex items-center"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add First Test Case
                  </motion.button>
                </div>
              )}
            </div>
          )}
          
          <div className="bg-gray-50 dark:bg-gray-750 p-4 rounded-lg mb-6">
            <div className="flex items-center mb-4">
              <MessageSquare className="h-4 w-4 mr-2 text-gray-500 dark:text-gray-400" />
              <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300">
                Comments/Notes <span className="text-xs text-gray-500">(Internal use only)</span>
              </h3>
            </div>
            <textarea
              id="comments"
              name="comments"
              value={formData.comments || ''}
              onChange={handleChange}
              rows={4}
              placeholder="Add any comments, notes, or feedback about this question..."
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          
          <div className="mt-8 flex justify-end">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSaving}
              className="flex items-center justify-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 mr-2" />
                  {isNew ? 'Create Question' : 'Save Changes'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </AdminLayout>
  );
};

export default QuestionEditor; 