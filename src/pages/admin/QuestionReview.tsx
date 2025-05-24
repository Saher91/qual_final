import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Code,
  Bug,
  Terminal,
  FileQuestion,
  Save,
  Flag,
  MessageSquare,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  CheckCircle,
  XCircle,
  Copy,
  Play
} from 'lucide-react';
import toast from 'react-hot-toast';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import rehypeRaw from 'rehype-raw';
import remarkGfm from 'remark-gfm';
import { motion, AnimatePresence } from 'framer-motion';

interface TestCase {
  id?: number;
  test_number?: number;
  input: string;
  expected: string;
  expected_output?: string;
  actual?: string;
  actual_output?: string;
  output?: string;
  passed?: boolean;
  error?: string;
  execution_time?: string;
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
  status?: 'not reviewed' | 'verified' | 'flagged' | 'active';
  comments?: string;
}

const QuestionReview: React.FC = () => {
  const navigate = useNavigate();
  const { courseId, questionId } = useParams<{ courseId: string, questionId: string }>();
  
  const [question, setQuestion] = useState<QuestionData | null>(null);
  const [comments, setComments] = useState('');
  const [isFlagged, setIsFlagged] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isCompiling, setIsCompiling] = useState(false);
  const [activeTab, setActiveTab] = useState('question');
  const [testResults, setTestResults] = useState<TestCase[]>([]);
  
  const [previewMarkdown, setPreviewMarkdown] = useState(false);
  const [previewSolution, setPreviewSolution] = useState(false);
  const [adminSolution, setAdminSolution] = useState<string>('');
  const [adminLanguage, setAdminLanguage] = useState<string>('python');

  // Fetch question data
  useEffect(() => {
    // Check if admin is authenticated
    const adminAuthenticated = localStorage.getItem('adminAuthenticated');
    if (!adminAuthenticated || adminAuthenticated !== 'true') {
      toast.error('Please login as administrator');
      navigate('/admin/login');
      return;
    }
    fetchQuestionData();
  }, [questionId]);

  useEffect(() => {
    if (question) {
      setAdminSolution(question.solution || '');
      setAdminLanguage(question.language || 'python');
    }
  }, [question]);

  const fetchQuestionData = async () => {
    if (!questionId) {
      toast.error('Question ID is missing');
      navigate(`/admin/courses/${courseId}`);
      return;
    }
    
    setIsLoading(true);
    
    try {
      // Log the fetch attempt
      console.log(`Fetching question data for ID: ${questionId}`);
      
      const response = await fetch(`http://localhost:5001/api/admin/question/${questionId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      // Log the response status
      console.log(`Fetch response status: ${response.status}`);
      
      if (!response.ok) {
        // Try to parse error details
        const errorData = await response.json().catch(() => null);
        
        // Log detailed error information
        console.error('Failed to fetch question:', {
          status: response.status,
          statusText: response.statusText,
          errorDetails: errorData
        });
        
        // Throw an error with more context
        throw new Error(
          errorData?.error || 
          `Failed to fetch question: ${response.status} ${response.statusText}`
        );
      }
      
      const data = await response.json();
      
      // Log the fetched data
      console.log('Fetched question data:', data);
      
      // Update state with fetched data
      setQuestion({
        id: data.id,
        type: data.type || 'complete-code',
        topic: data.category || data.topic || '',
        question: data.question || '', 
        solution: data.solution || '',
        code: data.code || '',
        test_cases: data.test_cases || [],
        course_id: data.course_id || courseId,
        language: data.language || 'python',
        description: data.description || '',
        status: data.status || 'not reviewed',
        comments: data.comments || ''
      });
      
      setComments(data.comments || '');
      setIsFlagged(data.status === 'flagged');
      setIsVerified(data.status === 'verified');
      
    } catch (error) {
      console.error('Detailed error fetching question:', error);
      
      // More specific error messages
      if (error instanceof TypeError) {
        toast.error('Network error. Please check your connection.');
      } else if (error instanceof Error) {
        toast.error(error.message || 'Failed to load question details');
      } else {
        toast.error('An unexpected error occurred while fetching question details');
      }
      
      // Navigate back to course questions on persistent failure
      navigate(`/admin/courses/${courseId}`);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle flag toggle
  const handleToggleFlag = () => {
    setIsFlagged(!isFlagged);
    setIsVerified(false);
    toast.success(!isFlagged ? 'Question flagged for review' : 'Flag removed');
  };

  // Handle verify toggle
  const handleToggleVerify = () => {
    setIsVerified(!isVerified);
    setIsFlagged(false);
    toast.success(!isVerified ? 'Question verified' : 'Verification removed');
  };

  // Handle comment changes
  const handleCommentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setComments(e.target.value);
  };

  // Save review changes
  const handleSaveReview = async () => {
    if (!question || !questionId) return;
    
    setIsSaving(true);
    
    try {
      // Send both status and comments to the API
      let status: 'not reviewed' | 'verified' | 'flagged' = 'not reviewed';
      
      if (isFlagged) {
        status = 'flagged';
      } else if (isVerified) {
        status = 'verified';
      }
      
      const updatedData = {
        status: status,
        comments: comments
      };
      
      // Send update to API
      const response = await fetch(`http://localhost:5001/api/admin/question/${questionId}/review`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(updatedData)
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to update question review');
      }
      
      toast.success('Review saved successfully');
      
      // Update local state to reflect changes
      setQuestion(prev => {
        if (!prev) return null;
        return {
          ...prev,
          status: status,
          comments: updatedData.comments
        };
      });

      // Navigate back to the course questions page after saving
      setTimeout(() => {
        navigate(`/admin/courses/${courseId}`);
      }, 1000); // Short delay to show the success message
      
    } catch (error) {
      console.error('Error saving review:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to save review');
    } finally {
      setIsSaving(false);
    }
  };

  // Compile and test the solution
  const handleCompileSolution = async () => {
    if (!question || !adminSolution) {
      toast.error('Solution is required for compilation');
      return;
    }
    
    // For C++ language, ensure the code has a proper main function
    let codeToSubmit = adminSolution;
    if (question.language === 'cpp') {
      // Check if the code already has a main function
      if (!codeToSubmit.includes('int main(') && !codeToSubmit.includes('void main(')) {
        // Wrap the code in a main function if it doesn't have one
        codeToSubmit = `#include <iostream>
using namespace std;

int main() {
    ${codeToSubmit}
    return 0;
}`;
      }
    }
    
    setIsCompiling(true);
    try {
      const response = await fetch('http://localhost:5001/api/execute-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          mode: 'submit',
          questionId: question.id,
          code: codeToSubmit,
          language: question.language || 'python'
        })
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Compilation failed: ${response.status}`);
      }
      const result = await response.json();
      if (result.testResults && Array.isArray(result.testResults)) {
        setTestResults(result.testResults);
        const allPassed = result.testResults.every((test: TestCase) => test.passed);
        if (allPassed) {
          toast.success('All tests passed successfully!');
        } else {
          toast.error('Some tests failed. Check the results.');
        }
      } else if (result.status === 'compilation_error' || result.status === 'runtime_error') {
        toast.error(result.error || 'Compilation or runtime error occurred');
        setTestResults([]);
      } else {
        toast.error('Compilation completed but no valid test results returned');
      }
    } catch (error) {
      console.error('Error compiling solution:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to compile solution');
    } finally {
      setIsCompiling(false);
    }
  };

  // Get icon based on question type
  const getTypeIcon = (type?: string) => {
    switch (type) {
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

  // Get name based on question type
  const getTypeName = (type?: string) => {
    switch (type) {
      case 'complete-code':
        return 'Complete Code';
      case 'debug':
        return 'Debug & Correct';
      case 'trace':
        return 'Trace & Find Output';
      case 'mcq':
        return 'Multiple Choice';
      default:
        return 'Unknown';
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 dark:bg-gray-900">
        <div className="text-center">
          <div className="inline-block animate-spin h-8 w-8 border-4 border-blue-500 border-t-transparent rounded-full mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Loading question details...</p>
        </div>
      </div>
    );
  }

  // Error state if question not found
  if (!question) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 dark:bg-gray-900">
        <div className="text-center max-w-md p-6 bg-white dark:bg-gray-800 rounded-lg shadow-lg">
          <XCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Question Not Found</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-6">
            The question you're looking for couldn't be loaded.
          </p>
          <button 
            onClick={() => navigate(`/admin/courses/${courseId}`)}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
          >
            Back to Questions
          </button>
        </div>
      </div>
    );
  }

  // Now we don't need tabs, we'll show everything on one page
  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900 py-6 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        {/* Header with navigation and actions */}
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
            {/* Status indicator */}
            <div className={`px-3 py-1 rounded-full text-sm font-medium ${
              question?.status === 'verified' 
                ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                : question?.status === 'flagged'
                ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
            }`}>
              {question?.status === 'verified' ? 'Verified' : 
               question?.status === 'flagged' ? 'Flagged' : 'Not Reviewed'}
            </div>
            
            {/* Verify button */}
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
            
            {/* Flag toggle button */}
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
            
            {/* Save Review button */}
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleSaveReview}
              disabled={isSaving}
              className="flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md shadow transition-colors"
            >
              {isSaving ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              {isSaving ? 'Saving...' : 'Save Review'}
            </motion.button>
          </div>
        </div>

        {/* Question information card */}
        <div className="space-y-6">
          {/* Question header */}
          <div className="bg-white dark:bg-gray-800 rounded-lg overflow-hidden shadow">
            <div className="p-6">
              <div className="flex items-center mb-3">
                <div className="h-10 w-10 flex items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900/30 mr-3">
                  {getTypeIcon(question.type)}
                </div>
                <div>
                  <h1 className="text-xl font-semibold text-gray-900 dark:text-white">
                    {getTypeName(question.type)} Question
                  </h1>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Topic: {question.topic}</p>
                </div>
              </div>
              <p className="text-gray-700 dark:text-gray-300 text-sm mt-2">
                {question.description || 'No description provided'}
              </p>
            </div>
          </div>

          {/* Question Content Section - now includes both question text and starter code */}
          <div className="bg-white dark:bg-gray-800 rounded-lg overflow-hidden shadow">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Question Content</h2>
                <button
                  onClick={() => setPreviewMarkdown(!previewMarkdown)}
                  className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 flex items-center"
                >
                  {previewMarkdown ? (
                    <>
                      <ChevronUp className="h-4 w-4 mr-1" />
                      View Source
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-4 w-4 mr-1" />
                      View Rendered
                    </>
                  )}
                </button>
              </div>
              
              {previewMarkdown ? (
                <div className="p-4 bg-gray-50 dark:bg-gray-750 rounded-lg prose dark:prose-invert prose-sm max-w-none">
                  <ReactMarkdown
                    rehypePlugins={[rehypeSanitize, rehypeRaw]}
                    remarkPlugins={[remarkGfm]}
                  >
                    {question.question}
                  </ReactMarkdown>
                </div>
              ) : (
                <div className="relative">
                  <pre className="p-4 bg-gray-50 dark:bg-gray-750 rounded-lg font-mono text-sm overflow-x-auto text-gray-900 dark:text-white">
                    {question.question}
                  </pre>
                  <motion.button
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={() => {
                      navigator.clipboard.writeText(question.question || '');
                      toast.success('Question text copied to clipboard');
                    }}
                    className="absolute top-2 right-2 p-2 bg-gray-200 dark:bg-gray-600 rounded-md hover:bg-gray-300 dark:hover:bg-gray-500 transition-colors"
                    title="Copy content"
                  >
                    <Copy className="h-4 w-4 text-gray-700 dark:text-gray-300" />
                  </motion.button>
                </div>
              )}
              
              {/* Starter Code section now part of question content */}
              {question.code && (
                <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-700">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-md font-medium text-gray-900 dark:text-white">
                      {question.type === 'debug' ? 'Buggy Code' : question.type === 'trace' ? 'Code to Trace' : 'Starter Code'}
                    </h3>
                    <div className="flex items-center">
                      <span className="text-sm bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300 px-2.5 py-0.5 rounded-full">
                        {question.language || 'python'}
                      </span>
                    </div>
                  </div>
                  
                  <div className="relative">
                    <pre className="p-4 bg-gray-50 dark:bg-gray-750 rounded-lg font-mono text-sm overflow-x-auto text-gray-900 dark:text-white">
                      {question.code}
                    </pre>
                    <motion.button
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => {
                        navigator.clipboard.writeText(question.code || '');
                        toast.success('Code copied to clipboard');
                      }}
                      className="absolute top-2 right-2 p-2 bg-gray-200 dark:bg-gray-600 rounded-md hover:bg-gray-300 dark:hover:bg-gray-500 transition-colors"
                      title="Copy code"
                    >
                      <Copy className="h-4 w-4 text-gray-700 dark:text-gray-300" />
                    </motion.button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Solution Section */}
          {question.solution && (
            <div className="bg-white dark:bg-gray-800 rounded-lg overflow-hidden shadow">
              <div className="p-6">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Solution</h2>
                  <div className="flex space-x-2">
                    {question.type !== 'mcq' && (
                      <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={handleCompileSolution}
                        disabled={isCompiling}
                        className={`text-sm flex items-center py-1 px-3 rounded ${
                          isCompiling 
                            ? 'bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400' 
                            : 'bg-green-100 text-green-700 hover:bg-green-200 dark:bg-green-900/30 dark:text-green-400'
                        }`}
                      >
                        {isCompiling ? (
                          <RefreshCw className="h-4 w-4 mr-1 animate-spin" />
                        ) : (
                          <Play className="h-4 w-4 mr-1" />
                        )}
                        {isCompiling ? 'Running...' : 'Run Tests'}
                      </motion.button>
                    )}
                    
                    <button
                      onClick={() => setPreviewSolution(!previewSolution)}
                      className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 flex items-center"
                    >
                      {previewSolution ? (
                        <>
                          <ChevronUp className="h-4 w-4 mr-1" />
                          View Source
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-4 w-4 mr-1" />
                          View Rendered
                        </>
                      )}
                    </button>
                  </div>
                </div>
                
                {/* Language Selector */}
                <div className="mb-4">
                  <label htmlFor="admin-language" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Programming Language
                  </label>
                  <select
                    id="admin-language"
                    value={question.language || 'python'}
                    disabled
                    className="w-48 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-blue-500 focus:border-blue-500 cursor-not-allowed"
                  >
                    <option value={question.language || 'python'}>{(question.language || 'python').charAt(0).toUpperCase() + (question.language || 'python').slice(1)}</option>
                  </select>
                </div>
                
                {/* Editable Solution Textarea */}
                {previewSolution ? (
                  <div className="p-4 bg-gray-50 dark:bg-gray-750 rounded-lg prose dark:prose-invert prose-sm max-w-none">
                    <ReactMarkdown
                      rehypePlugins={[rehypeSanitize, rehypeRaw]}
                      remarkPlugins={[remarkGfm]}
                    >
                      {adminSolution}
                    </ReactMarkdown>
                  </div>
                ) : (
                  <div className="relative">
                    <textarea
                      className="w-full p-4 font-mono text-base border border-gray-300 dark:border-gray-600 rounded bg-gray-100 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 min-h-[350px]"
                      value={adminSolution}
                      onChange={e => setAdminSolution(e.target.value)}
                      placeholder="Edit and test the solution code here..."
                      spellCheck={false}
                      rows={16}
                    />
                    <motion.button
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => {
                        navigator.clipboard.writeText(adminSolution || '');
                        toast.success('Solution copied to clipboard');
                      }}
                      className="absolute top-2 right-2 p-2 bg-gray-200 dark:bg-gray-600 rounded-md hover:bg-gray-300 dark:hover:bg-gray-500 transition-colors"
                      title="Copy solution"
                    >
                      <Copy className="h-4 w-4 text-gray-700 dark:text-gray-300" />
                    </motion.button>
                  </div>
                )}

                {/* Test Results - only show when tests have been run */}
                {testResults.length > 0 && (
                  <div className="mt-6 border-t border-gray-200 dark:border-gray-700 pt-6">
                    <h3 className="text-md font-medium text-gray-900 dark:text-white mb-4">
                      Test Results
                    </h3>
                    <div className="space-y-4">
                      {testResults.map((test, index) => (
                        <div 
                          key={index}
                          className={`p-4 border rounded-lg ${
                            test.passed 
                              ? 'bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800' 
                              : 'bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800'
                          }`}
                        >
                          <div className="flex items-center mb-2">
                            {test.passed ? (
                              <CheckCircle className="h-5 w-5 text-green-500 mr-2" />
                            ) : (
                              <XCircle className="h-5 w-5 text-red-500 mr-2" />
                            )}
                            <h4 className={`font-medium ${test.passed ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'}`}>
                              Test Case #{test.test_number || index + 1}
                            </h4>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm mt-2">
                            <div>
                              <p className="font-medium mb-1 text-gray-700 dark:text-gray-300">Input:</p>
                              <pre className="p-2 bg-white dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700 overflow-x-auto">
                                {test.input || "Empty input"}
                              </pre>
                            </div>
                            <div>
                              <p className="font-medium mb-1 text-gray-700 dark:text-gray-300">Expected:</p>
                              <pre className="p-2 bg-white dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700 overflow-x-auto">
                                {test.expected || "Empty expected"}
                              </pre>
                            </div>
                            <div>
                              <p className="font-medium mb-1 text-gray-700 dark:text-gray-300">Actual:</p>
                              <pre className={`p-2 rounded border overflow-x-auto ${
                                test.passed 
                                  ? 'bg-green-50 border-green-200 dark:bg-green-900/30 dark:border-green-800' 
                                  : 'bg-red-50 border-red-200 dark:bg-red-900/30 dark:border-red-800'
                              }`}>
                                {test.actual || test.output || 'No output'}
                              </pre>
                              {test.error && (
                                <div className="mt-2">
                                  <p className="font-medium mb-1 text-red-700 dark:text-red-400">Error:</p>
                                  <pre className="p-2 bg-red-50 dark:bg-red-900/10 rounded border border-red-200 dark:border-red-800 overflow-x-auto text-red-700 dark:text-red-400">
                                    {test.error}
                                  </pre>
                                </div>
                              )}
                              {!test.passed && (test.actual || test.expected) && (
                                <div className="mt-2 p-2 bg-gray-100 dark:bg-gray-800 rounded">
                                  <span className="font-medium">Difference:</span>
                                  <div className="flex flex-col sm:flex-row gap-2 text-xs mt-1">
                                    <div className="flex-1 p-2 bg-red-100 dark:bg-red-900/20 rounded">
                                      <div className="font-medium text-red-600 dark:text-red-400">Your Output:</div>
                                      <pre className="whitespace-pre-wrap break-all">{test.actual?.replace(/\n/g, '\\n') || 'Empty'}</pre>
                                    </div>
                                    <div className="flex-1 p-2 bg-green-100 dark:bg-green-900/20 rounded">
                                      <div className="font-medium text-green-600 dark:text-green-400">Expected Output:</div>
                                      <pre className="whitespace-pre-wrap break-all">{test.expected?.replace(/\n/g, '\\n') || 'Empty'}</pre>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Test Cases Section */}
          {question.test_cases && question.test_cases.length > 0 && (
            <div className="bg-white dark:bg-gray-800 rounded-lg overflow-hidden shadow">
              <div className="p-6">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Test Cases</h2>
                </div>
                
                <div className="space-y-4">
                  {question.test_cases.map((testCase, index) => (
                    <motion.div 
                      key={index}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="p-4 bg-gray-50 dark:bg-gray-750 border border-gray-200 dark:border-gray-700 rounded-lg"
                    >
                      <div className="flex items-center mb-3">
                        <div className="w-6 h-6 flex items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 font-medium text-xs">
                          {index + 1}
                        </div>
                        <h3 className="ml-2 font-medium text-gray-700 dark:text-gray-300">Test Case #{index + 1}</h3>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <p className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-1">Input:</p>
                          <pre className="p-3 bg-white dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700 text-xs overflow-x-auto text-gray-900 dark:text-white font-mono">
                            {testCase.input}
                          </pre>
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-1">Expected Output:</p>
                          <pre className="p-3 bg-white dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700 text-xs overflow-x-auto text-gray-900 dark:text-white font-mono">
                            {testCase.expected_output}
                          </pre>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Comments section */}
          <div className="bg-white dark:bg-gray-800 rounded-lg overflow-hidden shadow">
            <div className="p-6">
              <div className="flex items-center mb-4">
                <MessageSquare className="h-5 w-5 mr-2 text-blue-500" />
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Review Comments</h2>
              </div>
              
              <textarea
                value={comments}
                onChange={handleCommentChange}
                placeholder="Add your comments, notes or feedback about this question..."
                rows={5}
                className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
              
              <div className="mt-4 flex justify-end">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={handleSaveReview}
                  disabled={isSaving}
                  className="flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md shadow transition-colors"
                >
                  {isSaving ? (
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4 mr-2" />
                  )}
                  {isSaving ? 'Saving...' : 'Save Review'}
                </motion.button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default QuestionReview; 