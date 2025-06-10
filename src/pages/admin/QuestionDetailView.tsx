import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Copy,
  Trash,
  Terminal,
  RefreshCw,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Code,
  Play,
  Send,
  Clock,
  Plus
} from 'lucide-react';
import toast from 'react-hot-toast';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import rehypeRaw from 'rehype-raw';
import remarkGfm from 'remark-gfm';
import { 
  Button, 
  Dialog, 
  DialogTitle, 
  DialogContent, 
  DialogActions, 
  Select, 
  MenuItem, 
  FormControl, 
  InputLabel, 
  Snackbar, 
  Alert,
  SelectChangeEvent 
} from '@mui/material';

interface TestCase {
  input: string;
  expected_output: string;
  actual_output?: string;
  passed?: boolean;
  error?: string;
  execution_time?: string;
}

interface Question {
  id: number;
  type: 'complete-code' | 'debug' | 'trace' | 'mcq';
  topic?: string;
  category?: string;
  question: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  solution?: string;
  code?: string;
  test_cases?: TestCase[];
  created_at?: string;
  updated_at?: string;
  status?: 'not reviewed' | 'verified' | 'flagged';
  comments?: string;
  language?: string;
  level?: string;
  Level?: string;
  time?: number;
}

interface CodeEvaluationResult {
  status: 'success' | 'failed' | 'error' | 'compilation_error' | 'runtime_error' | 'running' | 'submitting';
  isCorrect?: boolean;
  output?: string;
  error?: string;
  testResults?: {
    input: string;
    expected_output: string;
    actual_output: string;
    error?: string;
    passed: boolean;
    execution_time?: string;
  }[];
  summary?: string;
  phases?: { name: string; status: 'success' | 'error' | 'skipped' | 'running'; message: string }[];
}

interface QuestionDetailViewProps {
  question: Question;
  onClose: () => void;
  onDelete: (id: number) => void;
  onStatusChange?: (question: Question) => void;
}

const getTypeIcon = (type: Question['type'], className?: string) => {
  const defaultClassName = "h-5 w-5";
  switch(type) {
    case 'complete-code':
      return <Code className={`${defaultClassName} text-blue-500 ${className || ''}`} />;
    case 'debug':
      return <AlertTriangle className={`${defaultClassName} text-red-500 ${className || ''}`} />;
    case 'trace':
      return <Terminal className={`${defaultClassName} text-green-500 ${className || ''}`} />;
    case 'mcq':
      return <AlertTriangle className={`${defaultClassName} text-purple-500 ${className || ''}`} />;
    default:
      return <AlertTriangle className={`${defaultClassName} text-gray-500 ${className || ''}`} />;
  }
};

const getTypeName = (type: Question['type']) => {
  switch(type) {
    case 'complete-code':
      return 'Complete Code';
    case 'debug':
      return 'Debug & Correct';
    case 'trace':
      return 'Trace & Find Output';
    case 'mcq':
      return 'Multiple Choice';
    default:
      return 'Unknown Type';
  }
};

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

const QuestionDetailView: React.FC<QuestionDetailViewProps> = ({
  question,
  onClose,
  onDelete,
  onStatusChange
}) => {
  const [activeTab, setActiveTab] = useState('question');
  const [isExecuting, setIsExecuting] = useState(false);
  const [executionResults, setExecutionResults] = useState<CodeEvaluationResult | null>(null);
  const [addToExamOpen, setAddToExamOpen] = useState(false);
  const [exams, setExams] = useState<any[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<number | null>(null);
  const [addToExamLoading, setAddToExamLoading] = useState(false);
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({ open: false, message: '', severity: 'success' });

  // Determine visible tabs based on question data
  const tabs = useMemo(() => {
    const availableTabs = [{ key: 'question', label: 'Question' }];
    if (question.code) availableTabs.push({ key: 'code', label: 'Code' });
    if (question.solution) availableTabs.push({ key: 'solution', label: 'Solution' });
    if (question.test_cases && question.test_cases.length > 0) availableTabs.push({ key: 'tests', label: 'Test Cases' });
    if (executionResults) availableTabs.push({ key: 'results', label: 'Execution Results' });
    return availableTabs;
  }, [question, executionResults]);

  // Set default tab if current one is not available
  useEffect(() => {
    if (!tabs.some(tab => tab.key === activeTab)) {
      setActiveTab(tabs[0]?.key || 'question');
    }
  }, [tabs, activeTab]);

  // Fetch exams on mount
  useEffect(() => {
    if (addToExamOpen) {
      fetch('/api/admin/exams')
        .then(res => res.json())
        .then(data => setExams(data.exams || []))
        .catch(() => setExams([]));
    }
  }, [addToExamOpen]);

  // Function to execute solution against test cases - using same approach as ExamTest.tsx
  const handleExecuteCode = async () => {
    if (!question || !question.solution || !question.test_cases || question.test_cases.length === 0) {
      toast.error('Solution and test cases are required for execution');
      return;
    }
    
    setIsExecuting(true);
    
    try {
      const response = await fetch('http://localhost:5001/api/execute-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          mode: 'submit',
          questionId: question.id,
          code: question.solution,
          language: question.language || 'python',
          test_cases: question.test_cases
        })
      });
      
      if (!response.ok) {
        throw new Error(`Execution failed: ${response.status}`);
      }
      
      const result = await response.json();
      setExecutionResults(result);
      
      // Switch to results tab
      setActiveTab('results');
      
      // Check if all tests passed
      if (result.isCorrect) {
        toast.success('All tests passed successfully!');
        if (question.status !== 'verified' && onStatusChange) {
          const updatedQuestion = {
            ...question,
            status: 'verified' as const
          };
          onStatusChange(updatedQuestion);
        }
      } else {
        toast.error('Some tests failed. Check the results.');
      }
    } catch (error) {
      console.error('Error executing solution:', error);
      toast.error('Failed to execute solution. Check console for details.');
    } finally {
      setIsExecuting(false);
    }
  };

  const handleAddToExam = async () => {
    if (!selectedExamId) return;
    setAddToExamLoading(true);
    try {
      const res = await fetch(`/api/admin/exams/${selectedExamId}/questions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question_id: question.id })
      });
      if (!res.ok) throw new Error('Failed to add question to exam');
      setSnackbar({ open: true, message: 'Question added to exam!', severity: 'success' });
      setAddToExamOpen(false);
    } catch (e) {
      setSnackbar({ open: true, message: 'Failed to add question to exam', severity: 'error' });
    } finally {
      setAddToExamLoading(false);
    }
  };

  const ExecutionPhases = ({ phases }: { phases?: CodeEvaluationResult['phases'] }) => {
    if (!phases || phases.length === 0) {
      return null;
    }
    return (
      <div className="space-y-3 mb-4">
        <h3 className="font-medium text-lg">Execution Progress</h3>
        {phases.map((phase, index) => (
          <div
            key={index}
            className={`p-3 rounded-lg border ${
              phase.status === 'success' ? 'border-green-200 bg-green-50 dark:bg-green-900/20 dark:border-green-800' :
              phase.status === 'error' ? 'border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-800' :
              phase.status === 'skipped' ? 'border-gray-200 bg-gray-50 dark:bg-gray-800 dark:border-gray-700' :
              'border-blue-200 bg-blue-50 dark:bg-blue-900/20 dark:border-blue-800'
            }`}
          >
            <div className="flex items-center justify-between">
              <h4 className="font-medium flex items-center">
                {phase.status === 'success' ? (<CheckCircle className="w-4 h-4 text-green-500 mr-2" />) : 
                 phase.status === 'error' ? (<XCircle className="w-4 h-4 text-red-500 mr-2" />) : 
                 phase.status === 'skipped' ? (<Terminal className="w-4 h-4 text-gray-500 mr-2" />) : 
                 (<RefreshCw className="w-4 h-4 text-blue-500 mr-2" />)}
                {phase.name}
              </h4>
              <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                phase.status === 'success' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100' :
                phase.status === 'error' ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100' :
                phase.status === 'skipped' ? 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300' :
                'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100'
              }`}>
                {phase.status.toUpperCase()}
              </span>
            </div>
            <p className="text-sm mt-1 ml-6">{phase.message}</p>
          </div>
        ))}
      </div>
    );
  };

  const TestResultsDisplay = ({ results }: { results: CodeEvaluationResult | null }) => {
    if (!results) {
      return null;
    }
  
    if (results.status === 'compilation_error' || results.status === 'runtime_error' || results.status === 'error') {
      return (
        <div className="mt-4 p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border-2 border-red-300 dark:border-red-700">
          <h4 className="font-medium text-red-700 dark:text-red-300 mb-2 flex items-center">
            <XCircle className="w-5 h-5 mr-2" /> {results.status.replace('_', ' ').toUpperCase()}:
          </h4>
          <pre className="whitespace-pre-wrap bg-white dark:bg-gray-800 p-3 rounded border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300 overflow-auto max-h-40">{results.error || 'Unknown Error'}</pre>
          {results.phases && <ExecutionPhases phases={results.phases} />}
        </div>
      );
    }
    
    if (results.testResults && results.testResults.length > 0) {
      return (
        <div className="mt-4 space-y-4">
          <div className={`p-4 rounded-lg font-medium text-lg ${results.isCorrect ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-200' : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-200'}`}>
            {results.summary || (results.isCorrect ? 'All test cases passed!' : 'Some test cases failed.')}
          </div>
          {results.phases && <ExecutionPhases phases={results.phases} />}
          {results.testResults.map((test, index) => (
            <div key={index} className={`p-4 rounded-lg border ${
              test.passed ? 'border-green-200 bg-green-50 dark:bg-green-900/20 dark:border-green-800' : 'border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-800'
            }`}>
              <div className="flex items-center justify-between">
                <h4 className="font-medium flex items-center">
                  {test.passed ? (<CheckCircle className="w-5 h-5 text-green-500 mr-2" />) : (<XCircle className="w-5 h-5 text-red-500 mr-2" />)}
                  Test Case {index + 1}
                </h4>
                <span className={`px-2 py-1 rounded text-sm font-medium ${test.passed ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100' : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100'}`}>
                  {test.passed ? 'Passed' : 'Failed'}
                </span>
              </div>
              <div className="mt-2 space-y-2 text-sm">
                <div><span className="font-medium">Input:</span><pre className="mt-1 bg-gray-100 dark:bg-gray-800 p-2 rounded text-sm overflow-x-auto whitespace-pre-wrap">{test.input || "Empty input"}</pre></div>
                <div><span className="font-medium">Expected Output:</span><pre className="mt-1 bg-gray-100 dark:bg-gray-800 p-2 rounded text-sm overflow-x-auto whitespace-pre-wrap">{test.expected_output || "Empty expected"}</pre></div>
                <div><span className="font-medium">Your Output:</span><pre className="mt-1 bg-gray-100 dark:bg-gray-800 p-2 rounded text-sm overflow-x-auto whitespace-pre-wrap">{test.actual_output || 'No output'}</pre></div>
                {test.error && (<div><span className="font-medium text-red-600 dark:text-red-400">Error:</span><pre className="mt-1 bg-red-50 dark:bg-red-900/20 p-2 rounded text-sm overflow-x-auto text-red-800 dark:text-red-200 whitespace-pre-wrap">{test.error}</pre></div>)}
              </div>
            </div>
          ))}
        </div>
      );
    }
    
    if (results.output) {
      return (
        <div className="mt-4 p-4 bg-gray-50 dark:bg-gray-900 rounded-lg border border-gray-300 dark:border-gray-700">
          <h4 className="font-medium text-gray-900 dark:text-white mb-2">Output:</h4>
          <pre className="whitespace-pre-wrap bg-white dark:bg-gray-800 p-3 rounded border border-gray-200 dark:border-gray-700 text-sm overflow-auto max-h-96">{results.output}</pre>
        </div>
      );
    }
    
    if (results.phases && results.phases.length > 0) {
      return (<div className="mt-4"><ExecutionPhases phases={results.phases} /></div>);
    }
    
    return <div className="text-gray-500">No detailed results or output available</div>;
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.9 }}
        transition={{ type: "spring", bounce: 0.25 }}
        className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col" // Use flexbox for layout
      >
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-750 flex-shrink-0">
          <div className="flex items-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900/30">
              {getTypeIcon(question.type)}
            </div>
            <div className="ml-4">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                {getTypeName(question.type)} Question
              </h2>
              <div className="flex items-center mt-1">
                <p className="text-sm text-gray-500 dark:text-gray-400 mr-3">
                  Topic: {question.category || question.topic || "Uncategorized"}
                </p>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(question.status)}`}>
                  {getStatusText(question.status)}
                </span>
                {/* Display level if available */}
                {(question.level || question.Level) && (
                  <span className="ml-2 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 border border-blue-200 dark:border-blue-800/50">
                    Level: {question.level || question.Level}
                  </span>
                )}
                
                {/* Display time if available */}
                {question.time !== undefined && (
                  <span className="ml-2 px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 border border-purple-200 dark:border-purple-800/50">
                    <Clock className="h-3.5 w-3.5 inline-block mr-0.5 text-purple-500" />
                    {question.time} min
                  </span>
                )}
              </div>
            </div>
          </div>
          <motion.button
            whileHover={{ rotate: 90 }}
            transition={{ type: "spring", stiffness: 300 }}
            onClick={onClose}
            className="text-gray-400 hover:text-gray-500 dark:hover:text-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 rounded-full p-1 transition-colors"
          >
            <X className="h-6 w-6" />
          </motion.button>
        </div>

        {/* Tab Navigation */}
        <div className="px-6 pt-4 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
          <div className="flex space-x-4 overflow-x-auto custom-scrollbar">
            {tabs.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`pb-2 px-1 font-medium text-sm transition-colors duration-200 whitespace-nowrap ${
                  activeTab === tab.key
                    ? 'text-blue-600 dark:text-blue-400 border-b-2 border-blue-600 dark:border-blue-400'
                    : 'text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Content (Scrollable) */}
        <div className="p-6 flex-grow overflow-y-auto custom-scrollbar">
          <AnimatePresence mode="wait">
            {activeTab === 'question' && (
              <motion.div
                key="question"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.2 }}
                className="space-y-4"
              >
                <div className="p-6 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                  <div className="text-gray-900 dark:text-white prose dark:prose-invert max-w-none">
                    <ReactMarkdown
                      rehypePlugins={[rehypeSanitize, rehypeRaw]}
                      remarkPlugins={[remarkGfm]}
                    >
                      {question.question}
                    </ReactMarkdown>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'code' && question.code && (
              <motion.div
                key="code"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.2 }}
              >
                <div className="relative">
                  <pre className="p-6 bg-gray-100 dark:bg-gray-700 rounded-lg overflow-x-auto text-gray-900 dark:text-white font-mono text-sm border border-gray-200 dark:border-gray-600">{question.code}</pre>
                  <motion.button
                     whileHover={{ scale: 1.1 }}
                     whileTap={{ scale: 0.9 }}
                    onClick={() => {
                      navigator.clipboard.writeText(question.code || '');
                      toast.success('Code copied to clipboard');
                    }}
                    className="absolute top-4 right-4 p-2 bg-gray-200 dark:bg-gray-600 rounded-md hover:bg-gray-300 dark:hover:bg-gray-500 transition-colors"
                    title="Copy code"
                  >
                    <Copy className="h-4 w-4 text-gray-700 dark:text-gray-300" />
                  </motion.button>
                </div>
              </motion.div>
            )}

            {activeTab === 'solution' && question.solution && (
              <motion.div
                key="solution"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.2 }}
              >
                <div className="relative">
                   <div className="p-6 bg-gray-100 dark:bg-gray-700 rounded-lg overflow-x-auto text-gray-900 dark:text-white prose dark:prose-invert max-w-none font-mono text-sm border border-gray-200 dark:border-gray-600">
                      <ReactMarkdown
                         rehypePlugins={[rehypeSanitize, rehypeRaw]}
                         remarkPlugins={[remarkGfm]}
                       >
                         {question.solution}
                       </ReactMarkdown>
                   </div>
                  <motion.button
                     whileHover={{ scale: 1.1 }}
                     whileTap={{ scale: 0.9 }}
                    onClick={() => {
                      navigator.clipboard.writeText(question.solution || '');
                      toast.success('Solution copied to clipboard');
                    }}
                    className="absolute top-4 right-4 p-2 bg-gray-200 dark:bg-gray-600 rounded-md hover:bg-gray-300 dark:hover:bg-gray-500 transition-colors"
                    title="Copy solution"
                  >
                    <Copy className="h-4 w-4 text-gray-700 dark:text-gray-300" />
                  </motion.button>
                </div>
              </motion.div>
            )}

            {activeTab === 'tests' && question.test_cases && question.test_cases.length > 0 && (
              <motion.div
                key="tests"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.2 }}
              >
                <div className="grid grid-cols-1 gap-4">
                  {question.test_cases.map((testCase, index) => (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{
                        opacity: 1,
                        y: 0,
                        transition: { delay: index * 0.05, duration: 0.3 }
                      }}
                      className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 rounded-lg"
                    >
                      <div className="flex items-center mb-3">
                         <div className="w-6 h-6 flex items-center justify-center rounded-full bg-blue-200 dark:bg-blue-800 text-blue-700 dark:text-blue-300 font-semibold text-xs flex-shrink-0">
                           {index + 1}
                         </div>
                         <h3 className="ml-3 text-sm font-semibold text-blue-800 dark:text-blue-300">Test Case #{index + 1}</h3>
                       </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Input:</p>
                          <pre className="p-3 bg-white dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700 text-xs overflow-x-auto text-gray-900 dark:text-white font-mono max-h-24">{testCase.input}</pre>
                        </div>
                        <div>
                          <p className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Expected Output:</p>
                          <pre className="p-3 bg-white dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700 text-xs overflow-x-auto text-gray-900 dark:text-white font-mono max-h-24">{testCase.expected_output}</pre>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}
            
            {activeTab === 'results' && executionResults && (
              <motion.div
                key="results"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.2 }}
              >
                <TestResultsDisplay results={executionResults} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer Actions */}
        <div className="flex justify-between p-6 border-t border-gray-200 dark:border-gray-700 flex-shrink-0">
          <button
            onClick={onClose}
            className="inline-flex items-center px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
          >
            Close
          </button>

          <div className="flex space-x-3">
            {question.solution && question.test_cases && question.test_cases.length > 0 && (
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={handleExecuteCode}
                disabled={isExecuting}
                className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
              >
                {isExecuting ? (
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Play className="h-4 w-4 mr-2" />
                )}
                {isExecuting ? 'Executing...' : 'Run Tests'}
              </motion.button>
            )}
            
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setAddToExamOpen(true)}
              className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-colors"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add to Exam
            </motion.button>
            
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => onDelete(question.id)}
              className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-colors"
            >
              <Trash className="h-4 w-4 mr-2" />
              Delete
            </motion.button>
          </div>
        </div>
      </motion.div>

      {/* Add to Exam Dialog */}
      <Dialog open={addToExamOpen} onClose={() => setAddToExamOpen(false)}>
        <DialogTitle>Add Question to Exam</DialogTitle>
        <DialogContent>
          <FormControl fullWidth sx={{ mt: 2 }}>
            <InputLabel id="select-exam-label">Select Exam</InputLabel>
            <Select
              labelId="select-exam-label"
              value={selectedExamId || ''}
              label="Select Exam"
              onChange={(e: SelectChangeEvent) => setSelectedExamId(Number(e.target.value))}
            >
              {exams.map(exam => (
                <MenuItem key={exam.exam_id} value={exam.exam_id}>{exam.exam_name}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddToExamOpen(false)}>Cancel</Button>
          <Button onClick={handleAddToExam} disabled={!selectedExamId || addToExamLoading} variant="contained">
            {addToExamLoading ? 'Adding...' : 'Add'}
          </Button>
        </DialogActions>
      </Dialog>
      <Snackbar open={snackbar.open} autoHideDuration={3000} onClose={() => setSnackbar(s => ({ ...s, open: false }))}>
        <Alert onClose={() => setSnackbar(s => ({ ...s, open: false }))} severity={snackbar.severity} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </div>
  );
};

export default QuestionDetailView; 