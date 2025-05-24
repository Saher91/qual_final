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
}

interface QuestionEditorProps {
  isNew?: boolean;
}

const QuestionEditor: React.FC<QuestionEditorProps> = ({ 
  isNew = false 
}) => {
  const navigate = useNavigate();
  const { courseId, questionId } = useParams<{ courseId: string, questionId: string }>();
  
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
    comments: ''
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
  }, [questionId, courseId, initialLoad, isNew]);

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
        comments: data.comments || ''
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
      
      const url = isNew 
        ? 'http://localhost:5001/api/admin/question'
        : `http://localhost:5001/api/admin/question/${formData.id}`;
        
      const method = isNew ? 'POST' : 'PUT';
      
      // Include status and comments since database now has these columns
      
      const dataToSend = {
        ...formData
      };
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(dataToSend)
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `Failed to ${isNew ? 'create' : 'update'} question`);
      }
      
      toast.success(isNew ? 'Question created successfully' : 'Question updated successfully');
      navigate(`/admin/courses/${courseId}`);
    } catch (error) {
      console.error('Error saving question:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to save question');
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

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900 py-6 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <motion.button
            whileHover={{ x: -5 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => navigate(`/admin/courses/${courseId}`)}
            className="flex items-center text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
          >
            <ArrowLeft className="h-5 w-5 mr-2" />
            <span>Back to Questions</span>
          </motion.button>
          
          <div className="flex items-center space-x-3">
            {!isNew && (
              <>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={handleToggleVerify}
                  className={`flex items-center px-4 py-2 rounded-md ${
                    isVerified 
                      ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' 
                      : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
                  }`}
                >
                  <CheckCircle className={`h-4 w-4 mr-2 ${isVerified ? 'fill-green-500' : ''}`} />
                  {isVerified ? 'Verified' : 'Verify'}
                </motion.button>
                
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={handleToggleFlag}
                  className={`flex items-center px-4 py-2 rounded-md ${
                    isFlagged 
                      ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' 
                      : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
                  }`}
                >
                  <Flag className={`h-4 w-4 mr-2 ${isFlagged ? 'fill-red-500' : ''}`} />
                  {isFlagged ? 'Flagged' : 'Flag Issue'}
                </motion.button>
              </>
            )}
            
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleSubmit}
              disabled={isSaving}
              className="flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md shadow transition-colors"
            >
              {isSaving ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              {isSaving ? 'Saving...' : 'Save Question'}
            </motion.button>
          </div>
        </div>
        
        <div className="bg-white dark:bg-gray-800 shadow-md rounded-lg overflow-hidden">
          <div className="p-6 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-750">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white flex items-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900/30 mr-3">
                {getTypeIcon(formData.type)}
              </div>
              <span>{isNew ? 'Create New Question' : 'Edit Question'}</span>
            </h2>
          </div>
          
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
                  placeholder="Enter the solution or expected answer..."
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-blue-500 focus:border-blue-500 font-mono"
                />
                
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
                      <div className="p-4 bg-white dark:bg-gray-800 rounded-lg prose dark:prose-invert prose-sm max-w-none">
                        <ReactMarkdown
                          rehypePlugins={[rehypeSanitize, rehypeRaw]}
                          remarkPlugins={[remarkGfm]}
                        >
                          {formData.solution}
                        </ReactMarkdown>
                      </div>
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
            
            <div className="flex justify-end space-x-3 border-t border-gray-200 dark:border-gray-700 pt-6">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => navigate(`/admin/courses/${courseId}`)}
                className="px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 shadow-sm transition-colors"
              >
                Cancel
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={isSaving}
                className={`px-5 py-2 bg-blue-600 text-white rounded-md shadow-sm hover:bg-blue-700 transition-colors flex items-center ${
                  isSaving ? 'opacity-75 cursor-not-allowed' : ''
                }`}
              >
                {isSaving ? (
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                {isSaving ? 'Saving...' : 'Save Question'}
              </motion.button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default QuestionEditor; 