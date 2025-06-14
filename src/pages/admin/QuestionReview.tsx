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
  Play,
  Edit2,
  Check,
  FilePlus,
  AlertTriangle
} from 'lucide-react';
import toast from 'react-hot-toast';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import rehypeRaw from 'rehype-raw';
import remarkGfm from 'remark-gfm';
import { motion, AnimatePresence } from 'framer-motion';
import AdminLayout from '../../components/AdminLayout';
import { useAuth } from '../../contexts/AuthContext';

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

interface ExamOption {
  exam_id: number;
  exam_name: string;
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
  time?: number;
  level?: string;
  last_edit?: string;
  exam_id?: number;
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
  const [editingField, setEditingField] = useState<string | null>(null);
  const [editedQuestion, setEditedQuestion] = useState<string>('');
  const [editedDescription, setEditedDescription] = useState<string>('');
  const [editedCode, setEditedCode] = useState<string>('');
  const [editedSolution, setEditedSolution] = useState<string>('');
  const [editedTopic, setEditedTopic] = useState<string>('');
  const [editedTime, setEditedTime] = useState<number>(0);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editingTestCaseIndex, setEditingTestCaseIndex] = useState<number | null>(null);
  const [editedTestCases, setEditedTestCases] = useState<TestCase[]>([]);
  const { user } = useAuth();
  const [showExamModal, setShowExamModal] = useState(false);
  const [exams, setExams] = useState<ExamOption[]>([]);
  const [selectedExam, setSelectedExam] = useState<number | null>(null);
  const [newExamName, setNewExamName] = useState('');
  const [isLoadingExams, setIsLoadingExams] = useState(false);
  const [isAddingToExam, setIsAddingToExam] = useState(false);
  const [currentExamDetails, setCurrentExamDetails] = useState<{exam_id: number, exam_name: string} | null>(null);
  const [isLoadingExamDetails, setIsLoadingExamDetails] = useState(false);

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
      setEditedQuestion(question.question || '');
      setEditedDescription(question.description || '');
      setEditedCode(question.code || '');
      setEditedSolution(question.solution || '');
      setEditedTopic(question.topic || '');
      setEditedTime(question.time || 0);
      setEditedTestCases(question.test_cases || []);
      
      // If question is assigned to an exam, fetch exam details
      if (question.exam_id) {
        fetchExamDetails(question.exam_id);
      } else {
        setCurrentExamDetails(null);
      }
    }
  }, [question]);

  // Fetch exam details
  const fetchExamDetails = async (examId: number) => {
    setIsLoadingExamDetails(true);
    try {
      const response = await fetch(`http://localhost:5001/api/admin/exams/${examId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch exam details');
      }
      
      const data = await response.json();
      if (data.exam) {
        setCurrentExamDetails({
          exam_id: data.exam.exam_id,
          exam_name: data.exam.exam_name
        });
      }
    } catch (error) {
      console.error('Error fetching exam details:', error);
      // Don't show toast error for this as it's not critical
      setCurrentExamDetails({ exam_id: examId, exam_name: 'Unknown Exam' });
    } finally {
      setIsLoadingExamDetails(false);
    }
  };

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
        comments: data.comments || '',
        time: data.time || 0,
        level: data.level || '',
        last_edit: data.last_edit || '',
        exam_id: data.exam_id || undefined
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
      let status: 'not reviewed' | 'verified' | 'flagged' = 'not reviewed';
      if (isFlagged) {
        status = 'flagged';
      } else if (isVerified) {
        status = 'verified';
      }
      const updatedData = {
        status: status,
        comments: comments,
        last_edit: user?.full_name || 'Unknown'
      };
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
      setQuestion(prev => {
        if (!prev) return null;
        return {
          ...prev,
          status: status,
          comments: updatedData.comments,
          last_edit: updatedData.last_edit
        };
      });
      setTimeout(() => {
        navigate(`/admin/courses/${courseId}`);
      }, 1000);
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
        return <CheckCircle className="h-5 w-5 text-green-500" />;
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

  // Function to handle editing a field
  const handleEditField = (field: string) => {
    setEditingField(field);
    setEditingTestCaseIndex(null); // Reset test case editing when editing another field
  };

  // Function to handle editing a test case
  const handleEditTestCase = (index: number) => {
    setEditingTestCaseIndex(index);
    setEditingField('test_cases');
  };

  // Function to handle test case input change
  const handleTestCaseInputChange = (index: number, field: 'input' | 'expected_output', value: string) => {
    const updatedTestCases = [...editedTestCases];
    if (index < updatedTestCases.length) {
      updatedTestCases[index] = {
        ...updatedTestCases[index],
        [field === 'expected_output' ? 'expected' : field]: value
      };
      setEditedTestCases(updatedTestCases);
    }
  };

  // Function to save the edited field
  const handleSaveField = async () => {
    if (!question || !questionId || (!editingField && editingTestCaseIndex === null)) return;
    
    setIsSavingEdit(true);
    
    try {
      // Prepare the updated data
      const updatedData: Record<string, any> = {};
      
      if (editingField === 'test_cases' && editingTestCaseIndex !== null) {
        // For test cases, we need to send the entire array of test cases
        updatedData.test_cases = editedTestCases;
      } else if (editingField) {
        switch (editingField) {
          case 'question':
            updatedData.question = editedQuestion;
            break;
          case 'description':
            updatedData.description = editedDescription;
            break;
          case 'code':
            updatedData.code = editedCode;
            break;
          case 'solution':
            updatedData.solution = editedSolution;
            break;
          case 'topic':
            updatedData.topic = editedTopic;
            break;
          case 'time':
            updatedData.time = editedTime;
            break;
          default:
            break;
        }
      }
      
      console.log('Sending updated data:', updatedData);
      
      // Send update to API
      const response = await fetch(`http://localhost:5001/api/admin/question/${questionId}/edit`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(updatedData)
      });
      
      const responseData = await response.json();
      
      if (!response.ok) {
        throw new Error(responseData.error || `Failed to update ${editingField}`);
      }
      
      // Update local state to reflect changes
      setQuestion(prev => {
        if (!prev) return null;
        return {
          ...prev,
          ...updatedData,
          // If test cases were updated, replace the entire array
          test_cases: editingField === 'test_cases' ? editedTestCases : prev.test_cases
        };
      });
      
      const successMessage = editingField === 'test_cases' && editingTestCaseIndex !== null
        ? `Test case ${editingTestCaseIndex + 1} updated successfully`
        : `${editingField ? editingField.charAt(0).toUpperCase() + editingField.slice(1) : 'Field'} updated successfully`;
      
      toast.success(successMessage);
      
      // Reset editing state
      setEditingField(null);
      setEditingTestCaseIndex(null);
      
      // Refresh question data after successful update
      fetchQuestionData();
      
    } catch (error) {
      console.error(`Error saving ${editingField}:`, error);
      toast.error(error instanceof Error ? error.message : `Failed to save ${editingField}`);
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Function to cancel editing
  const handleCancelEdit = () => {
    // Reset the edited values to the original
    if (question) {
      setEditedQuestion(question.question || '');
      setEditedDescription(question.description || '');
      setEditedCode(question.code || '');
      setEditedSolution(question.solution || '');
      setEditedTopic(question.topic || '');
      setEditedTime(question.time || 0);
      setEditedTestCases(question.test_cases || []);
    }
    setEditingField(null);
    setEditingTestCaseIndex(null);
  };

  // Fetch available exams
  const fetchExams = async () => {
    setIsLoadingExams(true);
    try {
      const response = await fetch('http://localhost:5001/api/admin/exams', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch exams');
      }
      
      const data = await response.json();
      if (data.exams) {
        setExams(data.exams.map((exam: any) => ({
          exam_id: exam.exam_id,
          exam_name: exam.exam_name
        })));
      }
    } catch (error) {
      console.error('Error fetching exams:', error);
      toast.error('Failed to load exams');
    } finally {
      setIsLoadingExams(false);
    }
  };

  // Handle opening the exam modal
  const handleOpenExamModal = () => {
    fetchExams();
    setShowExamModal(true);
  };

  // Handle adding question to an exam
  const handleAddToExam = async () => {
    if (!questionId) return;
    
    let examId = selectedExam;
    setIsAddingToExam(true);
    
    try {
      // If a new exam name is provided, create a new exam first
      if (!selectedExam && newExamName.trim()) {
        // Create a new exam
        const createResponse = await fetch('http://localhost:5001/api/admin/exams', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            exam_name: newExamName.trim(),
            description: `Exam containing ${question?.type} questions`,
            total_time: question?.time || 60
          })
        });
        
        if (!createResponse.ok) {
          throw new Error('Failed to create new exam');
        }
        
        const createData = await createResponse.json();
        examId = createData.exam.exam_id;
      }
      
      if (!examId) {
        throw new Error('No exam selected or created');
      }
      
      // Add question to the selected/created exam
      const addResponse = await fetch(`http://localhost:5001/api/admin/exams/${examId}/questions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          question_id: questionId
        })
      });
      
      if (!addResponse.ok) {
        throw new Error('Failed to add question to exam');
      }
      
      toast.success(`Question successfully added to exam${newExamName ? ': ' + newExamName : ''}`);
      setShowExamModal(false);
      setSelectedExam(null);
      setNewExamName('');
      
      // Update question data to reflect the exam assignment
      fetchQuestionData();
      
    } catch (error) {
      console.error('Error adding question to exam:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to add question to exam');
    } finally {
      setIsAddingToExam(false);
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
    <AdminLayout>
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
              
              {/* Time indicator */}
              <div className="px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 flex items-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500 dark:text-gray-400 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {question?.time || 0} min
              </div>
              
              {/* Level indicator if exists */}
              {question.level && (
                <div className="px-3 py-1 rounded-full text-sm font-medium bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400">
                  Level: {question.level}
                </div>
              )}
              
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
              
              {/* Add to Exam button */}
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={handleOpenExamModal}
                className="flex items-center px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-md shadow transition-colors"
              >
                <FilePlus className="h-4 w-4 mr-2" />
                Add to Exam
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

          {/* Add to Exam Modal */}
          {showExamModal && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
              <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-md">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">Add Question to Exam</h2>
                
                {/* Current exam assignment info */}
                {question.exam_id && currentExamDetails && (
                  <div className="mb-4 p-3 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-md">
                    <div className="flex items-center">
                      <FilePlus className="h-5 w-5 text-purple-500 mr-2" />
                      <div>
                        <p className="text-sm text-purple-700 dark:text-purple-300">
                          This question is currently assigned to:
                        </p>
                        <p className="text-sm font-medium text-purple-800 dark:text-purple-200 mt-1">
                          {currentExamDetails.exam_name}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                      Assigning to a new exam will remove it from the current exam.
                    </p>
                  </div>
                )}
                
                <div className="mb-4">
                  <label className="block text-gray-700 dark:text-gray-300 text-sm font-medium mb-2">
                    Select an existing exam:
                  </label>
                  {isLoadingExams ? (
                    <div className="flex justify-center">
                      <RefreshCw className="h-6 w-6 animate-spin text-blue-500" />
                    </div>
                  ) : exams.length === 0 ? (
                    <p className="text-sm text-gray-500 dark:text-gray-400">No exams found. Create a new one.</p>
                  ) : (
                    <select
                      value={selectedExam || ''}
                      onChange={(e) => setSelectedExam(e.target.value ? Number(e.target.value) : null)}
                      className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                    >
                      <option value="">-- Select an exam --</option>
                      {exams.map((exam) => (
                        <option 
                          key={exam.exam_id} 
                          value={exam.exam_id}
                          disabled={question.exam_id === exam.exam_id}
                        >
                          {exam.exam_name} {question.exam_id === exam.exam_id ? '(Current)' : ''}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                
                <div className="mb-6">
                  <div className="flex items-center mb-2">
                    <span className="text-gray-700 dark:text-gray-300 text-sm font-medium">Or create a new exam:</span>
                  </div>
                  <input
                    type="text"
                    placeholder="Enter new exam name"
                    value={newExamName}
                    onChange={(e) => setNewExamName(e.target.value)}
                    className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  />
                </div>
                
                <div className="flex justify-end space-x-3">
                  <button
                    onClick={() => setShowExamModal(false)}
                    className="px-4 py-2 bg-gray-300 hover:bg-gray-400 text-gray-800 rounded-md transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleAddToExam}
                    disabled={isAddingToExam || (!selectedExam && !newExamName.trim())}
                    className={`px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md flex items-center transition-colors ${
                      isAddingToExam || (!selectedExam && !newExamName.trim()) ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
                  >
                    {isAddingToExam ? (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        Adding...
                      </>
                    ) : (
                      <>
                        <FilePlus className="h-4 w-4 mr-2" />
                        Assign to Exam
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Question information card */}
          <div className="space-y-6">
            {/* Question header */}
            <div className="bg-white dark:bg-gray-800 rounded-lg overflow-hidden shadow">
              <div className="p-6">
                <div className="flex items-center mb-3">
                  <div className="h-10 w-10 flex items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900/30 mr-3">
                    {getTypeIcon(question.type)}
                  </div>
                  <div className="flex-grow">
                    <h1 className="text-xl font-semibold text-gray-900 dark:text-white">
                      {getTypeName(question.type)} Question
                    </h1>
                    <div className="flex items-center">
                      {editingField === 'topic' ? (
                        <div className="flex items-center mt-1">
                          <input
                            type="text"
                            value={editedTopic}
                            onChange={(e) => setEditedTopic(e.target.value)}
                            className="text-sm px-2 py-1 border border-blue-300 dark:border-blue-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                          />
                          <button
                            onClick={handleSaveField}
                            className="ml-2 p-1 bg-green-100 dark:bg-green-800 text-green-700 dark:text-green-300 rounded-full hover:bg-green-200 dark:hover:bg-green-700"
                            disabled={isSavingEdit}
                          >
                            {isSavingEdit ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                          </button>
                          <button
                            onClick={handleCancelEdit}
                            className="ml-1 p-1 bg-red-100 dark:bg-red-800 text-red-700 dark:text-red-300 rounded-full hover:bg-red-200 dark:hover:bg-red-700"
                          >
                            <XCircle className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center">
                          <p className="text-sm text-gray-500 dark:text-gray-400">Topic: {question.topic}</p>
                          <button
                            onClick={() => handleEditField('topic')}
                            className="ml-2 p-1 text-blue-500 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                            title="Edit Topic"
                          >
                            <Edit2 className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Exam assignment indicator */}
                {question.exam_id && (
                  <div className="mt-2 mb-3 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-md p-3 flex justify-between items-center">
                    <div className="flex items-center">
                      <FilePlus className="h-5 w-5 text-purple-500 mr-2" />
                      <div>
                        <span className="text-sm text-purple-700 dark:text-purple-300">
                          This question is assigned to an exam
                        </span>
                        {isLoadingExamDetails ? (
                          <div className="text-xs text-purple-500 dark:text-purple-400 flex items-center mt-1">
                            <RefreshCw className="h-3 w-3 mr-1 animate-spin" />
                            Loading exam details...
                          </div>
                        ) : currentExamDetails ? (
                          <div className="text-xs text-purple-500 dark:text-purple-400 mt-1">
                            Exam: {currentExamDetails.exam_name}
                          </div>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex space-x-2">
                      {currentExamDetails && (
                        <button
                          onClick={() => navigate(`/admin/exams/${question.exam_id}`)}
                          className="px-2 py-1 bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 border border-purple-300 dark:border-purple-700 rounded-md hover:bg-purple-200 dark:hover:bg-purple-800/30 text-xs"
                        >
                          View Exam
                        </button>
                      )}
                      <button
                        onClick={async () => {
                          if (window.confirm('Are you sure you want to remove this question from the exam?')) {
                            try {
                              const response = await fetch(`http://localhost:5001/api/admin/exams/${question.exam_id}/questions/${questionId}`, {
                                method: 'DELETE',
                                headers: {
                                  'Content-Type': 'application/json'
                                }
                              });
                              
                              if (!response.ok) {
                                throw new Error('Failed to remove question from exam');
                              }
                              
                              toast.success('Question removed from exam');
                              fetchQuestionData(); // Refresh question data
                            } catch (error) {
                              console.error('Error removing question from exam:', error);
                              toast.error('Failed to remove question from exam');
                            }
                          }
                        }}
                        className="px-2 py-1 bg-white dark:bg-gray-800 text-purple-600 dark:text-purple-400 border border-purple-300 dark:border-purple-700 rounded-md hover:bg-purple-100 dark:hover:bg-purple-900/30 text-xs"
                      >
                        Remove from exam
                      </button>
                    </div>
                  </div>
                )}

                {editingField === 'description' ? (
                  <div className="mt-2">
                    <textarea
                      value={editedDescription}
                      onChange={(e) => setEditedDescription(e.target.value)}
                      className="w-full p-2 text-sm border border-blue-300 dark:border-blue-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                      rows={3}
                    />
                    <div className="flex justify-end mt-2">
                      <button
                        onClick={handleSaveField}
                        className="px-3 py-1 bg-green-100 dark:bg-green-800 text-green-700 dark:text-green-300 rounded hover:bg-green-200 dark:hover:bg-green-700 flex items-center mr-2"
                        disabled={isSavingEdit}
                      >
                        {isSavingEdit ? <RefreshCw className="h-4 w-4 mr-1 animate-spin" /> : <Check className="h-4 w-4 mr-1" />}
                        Save
                      </button>
                      <button
                        onClick={handleCancelEdit}
                        className="px-3 py-1 bg-red-100 dark:bg-red-800 text-red-700 dark:text-red-300 rounded hover:bg-red-200 dark:hover:bg-red-700 flex items-center"
                      >
                        <XCircle className="h-4 w-4 mr-1" />
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start mt-2">
                    <p className="text-gray-700 dark:text-gray-300 text-sm flex-grow">
                      {question.description || 'No description provided'}
                    </p>
                    <button
                      onClick={() => handleEditField('description')}
                      className="ml-2 p-1 text-blue-500 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                      title="Edit Description"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
                
                {/* Time field display and edit */}
                <div className="mt-4 flex items-center">
                  <div className="flex items-center">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500 dark:text-gray-400 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span className="text-sm font-medium text-gray-500 dark:text-gray-400 mr-2">Time:</span>
                  </div>
                  
                  {editingField === 'time' ? (
                    <div className="flex items-center">
                      <input
                        type="number"
                        min="0"
                        max="120"
                        value={editedTime}
                        onChange={(e) => setEditedTime(Number(e.target.value))}
                        className="w-16 text-sm px-2 py-1 border border-blue-300 dark:border-blue-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                      />
                      <span className="ml-1 text-sm text-gray-500 dark:text-gray-400">min</span>
                      <button
                        onClick={handleSaveField}
                        className="ml-2 p-1 bg-green-100 dark:bg-green-800 text-green-700 dark:text-green-300 rounded-full hover:bg-green-200 dark:hover:bg-green-700"
                        disabled={isSavingEdit}
                      >
                        {isSavingEdit ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                      </button>
                      <button
                        onClick={handleCancelEdit}
                        className="ml-1 p-1 bg-red-100 dark:bg-red-800 text-red-700 dark:text-red-300 rounded-full hover:bg-red-200 dark:hover:bg-red-700"
                      >
                        <XCircle className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center">
                      <span className="text-sm bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300 px-2.5 py-0.5 rounded-full">
                        {question.time || 0} min
                      </span>
                      <button
                        onClick={() => handleEditField('time')}
                        className="ml-2 p-1 text-blue-500 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                        title="Edit Time"
                      >
                        <Edit2 className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Question Content Section - now includes both question text and starter code */}
            <div className="bg-white dark:bg-gray-800 rounded-lg overflow-hidden shadow">
              <div className="p-6">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Question Content</h2>
                  <div className="flex items-center">
                    {editingField !== 'question' && (
                      <button
                        onClick={() => handleEditField('question')}
                        className="mr-3 p-1 text-blue-500 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 flex items-center"
                        title="Edit Question"
                      >
                        <Edit2 className="h-4 w-4 mr-1" />
                        Edit
                      </button>
                    )}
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
                </div>
                
                {editingField === 'question' ? (
                  <div className="mb-4">
                    <textarea
                      value={editedQuestion}
                      onChange={(e) => setEditedQuestion(e.target.value)}
                      className="w-full p-3 font-mono text-sm border border-blue-300 dark:border-blue-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                      rows={10}
                    />
                    <div className="flex justify-end mt-2">
                      <button
                        onClick={handleSaveField}
                        className="px-3 py-1 bg-green-100 dark:bg-green-800 text-green-700 dark:text-green-300 rounded hover:bg-green-200 dark:hover:bg-green-700 flex items-center mr-2"
                        disabled={isSavingEdit}
                      >
                        {isSavingEdit ? <RefreshCw className="h-4 w-4 mr-1 animate-spin" /> : <Check className="h-4 w-4 mr-1" />}
                        Save
                      </button>
                      <button
                        onClick={handleCancelEdit}
                        className="px-3 py-1 bg-red-100 dark:bg-red-800 text-red-700 dark:text-red-300 rounded hover:bg-red-200 dark:hover:bg-red-700 flex items-center"
                      >
                        <XCircle className="h-4 w-4 mr-1" />
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  previewMarkdown ? (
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
                  )
                )}
                
                {/* Starter Code section now part of question content */}
                {question.code && (
                  <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-700">
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="text-md font-medium text-gray-900 dark:text-white">
                        {question.type === 'debug' ? 'Buggy Code' : question.type === 'trace' ? 'Code to Trace' : 'Starter Code'}
                      </h3>
                      <div className="flex items-center">
                        {editingField !== 'code' && (
                          <button
                            onClick={() => handleEditField('code')}
                            className="mr-3 p-1 text-blue-500 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 flex items-center"
                            title="Edit Code"
                          >
                            <Edit2 className="h-4 w-4 mr-1" />
                            Edit
                          </button>
                        )}
                        <span className="text-sm bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300 px-2.5 py-0.5 rounded-full">
                          {question.language || 'python'}
                        </span>
                      </div>
                    </div>
                    
                    {editingField === 'code' ? (
                      <div className="mb-4">
                        <textarea
                          value={editedCode}
                          onChange={(e) => setEditedCode(e.target.value)}
                          className="w-full p-3 font-mono text-sm border border-blue-300 dark:border-blue-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                          rows={10}
                        />
                        <div className="flex justify-end mt-2">
                          <button
                            onClick={handleSaveField}
                            className="px-3 py-1 bg-green-100 dark:bg-green-800 text-green-700 dark:text-green-300 rounded hover:bg-green-200 dark:hover:bg-green-700 flex items-center mr-2"
                            disabled={isSavingEdit}
                          >
                            {isSavingEdit ? <RefreshCw className="h-4 w-4 mr-1 animate-spin" /> : <Check className="h-4 w-4 mr-1" />}
                            Save
                          </button>
                          <button
                            onClick={handleCancelEdit}
                            className="px-3 py-1 bg-red-100 dark:bg-red-800 text-red-700 dark:text-red-300 rounded hover:bg-red-200 dark:hover:bg-red-700 flex items-center"
                          >
                            <XCircle className="h-4 w-4 mr-1" />
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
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
                    )}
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
                      {editingField !== 'solution' && (
                        <button
                          onClick={() => handleEditField('solution')}
                          className="text-sm p-1 text-blue-500 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 flex items-center"
                          title="Edit Solution"
                        >
                          <Edit2 className="h-4 w-4 mr-1" />
                          Edit
                        </button>
                      )}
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
                  {editingField === 'solution' ? (
                    <div className="mb-4">
                      <textarea
                        className="w-full p-4 font-mono text-base border border-blue-300 dark:border-blue-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 min-h-[350px]"
                        value={editedSolution}
                        onChange={e => setEditedSolution(e.target.value)}
                        placeholder="Edit and test the solution code here..."
                        spellCheck={false}
                        rows={16}
                      />
                      <div className="flex justify-end mt-2">
                        <button
                          onClick={handleSaveField}
                          className="px-3 py-1 bg-green-100 dark:bg-green-800 text-green-700 dark:text-green-300 rounded hover:bg-green-200 dark:hover:bg-green-700 flex items-center mr-2"
                          disabled={isSavingEdit}
                        >
                          {isSavingEdit ? <RefreshCw className="h-4 w-4 mr-1 animate-spin" /> : <Check className="h-4 w-4 mr-1" />}
                          Save
                        </button>
                        <button
                          onClick={handleCancelEdit}
                          className="px-3 py-1 bg-red-100 dark:bg-red-800 text-red-700 dark:text-red-300 rounded hover:bg-red-200 dark:hover:bg-red-700 flex items-center"
                        >
                          <XCircle className="h-4 w-4 mr-1" />
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : previewSolution ? (
                    <div className="p-4 bg-gray-50 dark:bg-gray-750 rounded-lg prose dark:prose-invert prose-sm max-w-none">
                      <ReactMarkdown
                        rehypePlugins={[rehypeSanitize, rehypeRaw]}
                        remarkPlugins={[remarkGfm]}
                      >
                        {adminSolution}
                      </ReactMarkdown>
                    </div>
                  ) : question.type === 'mcq' ? (
                    // Special MCQ Solution Display
                    (() => {
                      const { options, correctAnswer, isValid } = parseMcqSolution(adminSolution);
                      
                      return (
                        <div className="space-y-4">
                          {isValid && options.length > 0 ? (
                            <div className="bg-gradient-to-br from-purple-50 to-violet-50 dark:from-purple-900/20 dark:to-violet-900/20 border border-purple-200 dark:border-purple-700 rounded-xl p-6">
                              <div className="flex items-center mb-4">
                                <div className="flex items-center justify-center w-8 h-8 bg-gradient-to-br from-purple-100 to-purple-200 dark:from-purple-900/30 dark:to-purple-800/30 rounded-lg mr-3">
                                  <FileQuestion className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                                </div>
                                <h3 className="text-lg font-semibold text-purple-800 dark:text-purple-200">
                                  Multiple Choice Options
                                </h3>
                              </div>
                              
                              <div className="space-y-3">
                                {options.map((option, index) => {
                                  const optionMatch = option.match(/^([A-Z])\)\s*(.+)$/);
                                  const optionLetter = optionMatch ? optionMatch[1] : String.fromCharCode(65 + index);
                                  const optionText = optionMatch ? optionMatch[2] : option.replace(/^[A-Z]\)\s*/, '');
                                  const isCorrect = optionLetter === correctAnswer.toUpperCase();
                                  
                                  return (
                                    <motion.div
                                      key={index}
                                      initial={{ opacity: 0, x: -10 }}
                                      animate={{ opacity: 1, x: 0 }}
                                      transition={{ delay: index * 0.1 }}
                                      className={`p-4 rounded-lg border-2 flex items-center ${
                                        isCorrect
                                          ? 'bg-green-50 dark:bg-green-900/20 border-green-300 dark:border-green-700 shadow-md'
                                          : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700'
                                      }`}
                                    >
                                      <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm mr-4 ${
                                        isCorrect 
                                          ? 'bg-green-500 text-white'
                                          : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
                                      }`}>
                                        {isCorrect ? '✓' : optionLetter}
                                      </div>
                                      <div className="flex-1">
                                        <span className={`text-base ${
                                          isCorrect 
                                            ? 'text-green-800 dark:text-green-200 font-semibold' 
                                            : 'text-gray-700 dark:text-gray-300'
                                        }`}>
                                          {optionLetter}) {optionText}
                                        </span>
                                      </div>
                                      {isCorrect && (
                                        <div className="ml-4">
                                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300">
                                            <CheckCircle className="h-3 w-3 mr-1" />
                                            Correct Answer
                                          </span>
                                        </div>
                                      )}
                                    </motion.div>
                                  );
                                })}
                              </div>
                              
                              {correctAnswer && (
                                <div className="mt-4 p-3 bg-green-100 dark:bg-green-900/30 border border-green-300 dark:border-green-700 rounded-lg">
                                  <div className="flex items-center">
                                    <CheckCircle className="h-5 w-5 text-green-600 dark:text-green-400 mr-2" />
                                    <span className="text-sm font-medium text-green-700 dark:text-green-300">
                                      Correct Answer: {correctAnswer.toUpperCase()}
                                    </span>
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : (
                            // Fallback for invalid MCQ format
                            <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-300 dark:border-yellow-700 rounded-lg p-4">
                              <div className="flex items-center mb-3">
                                <AlertTriangle className="h-5 w-5 text-yellow-600 dark:text-yellow-400 mr-2" />
                                <h3 className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
                                  MCQ Format Not Recognized
                                </h3>
                              </div>
                              <p className="text-sm text-yellow-700 dark:text-yellow-300 mb-3">
                                Expected format: "A) option1 | B) option2 | C) option3 | D) option4 answer:C"
                              </p>
                              <div className="bg-white dark:bg-gray-800 border border-yellow-300 dark:border-yellow-600 rounded p-3">
                                <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-2">Raw Solution Data:</h4>
                                <pre className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                                  {adminSolution || 'No solution data'}
                                </pre>
                              </div>
                            </div>
                          )}
                          
                          {/* Raw text editor for MCQ */}
                          <div className="relative">
                            <div className="mb-2">
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                                Raw MCQ Solution (Edit Format):
                              </label>
                            </div>
                            <textarea
                              className="w-full p-4 font-mono text-sm border border-gray-300 dark:border-gray-600 rounded bg-gray-100 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                              value={adminSolution}
                              onChange={e => setAdminSolution(e.target.value)}
                              placeholder="Format: A) option1 | B) option2 | C) option3 | D) option4 answer:C"
                              spellCheck={false}
                              rows={4}
                            />
                            <motion.button
                              whileHover={{ scale: 1.1 }}
                              whileTap={{ scale: 0.9 }}
                              onClick={() => {
                                navigator.clipboard.writeText(adminSolution || '');
                                toast.success('Solution copied to clipboard');
                              }}
                              className="absolute top-8 right-2 p-2 bg-gray-200 dark:bg-gray-600 rounded-md hover:bg-gray-300 dark:hover:bg-gray-500 transition-colors"
                              title="Copy solution"
                            >
                              <Copy className="h-4 w-4 text-gray-700 dark:text-gray-300" />
                            </motion.button>
                          </div>
                        </div>
                      );
                    })()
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
                    {(editingField === 'test_cases' ? editedTestCases : question.test_cases).map((testCase, index) => (
                      <motion.div 
                        key={index}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                        className="p-4 bg-gray-50 dark:bg-gray-750 border border-gray-200 dark:border-gray-700 rounded-lg"
                      >
                        <div className="flex justify-between items-center mb-3">
                          <div className="flex items-center">
                            <div className="w-6 h-6 flex items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 font-medium text-xs">
                              {index + 1}
                            </div>
                            <h3 className="ml-2 font-medium text-gray-700 dark:text-gray-300">Test Case #{index + 1}</h3>
                          </div>
                          {editingTestCaseIndex !== index && (
                            <button
                              onClick={() => handleEditTestCase(index)}
                              className="p-1 text-blue-500 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 flex items-center"
                              title="Edit Test Case"
                            >
                              <Edit2 className="h-4 w-4 mr-1" />
                              Edit
                            </button>
                          )}
                        </div>
                        
                        {editingTestCaseIndex === index ? (
                          <div className="space-y-4">
                            <div>
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Input:</label>
                              <textarea
                                value={editedTestCases[index]?.input || ''}
                                onChange={(e) => handleTestCaseInputChange(index, 'input', e.target.value)}
                                className="w-full p-2 font-mono text-sm border border-blue-300 dark:border-blue-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                                rows={3}
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Expected Output:</label>
                              <textarea
                                value={editedTestCases[index]?.expected || editedTestCases[index]?.expected_output || ''}
                                onChange={(e) => handleTestCaseInputChange(index, 'expected_output', e.target.value)}
                                className="w-full p-2 font-mono text-sm border border-blue-300 dark:border-blue-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                                rows={3}
                              />
                            </div>
                            <div className="flex justify-end mt-2">
                              <button
                                onClick={handleSaveField}
                                className="px-3 py-1 bg-green-100 dark:bg-green-800 text-green-700 dark:text-green-300 rounded hover:bg-green-200 dark:hover:bg-green-700 flex items-center mr-2"
                                disabled={isSavingEdit}
                              >
                                {isSavingEdit ? <RefreshCw className="h-4 w-4 mr-1 animate-spin" /> : <Check className="h-4 w-4 mr-1" />}
                                Save
                              </button>
                              <button
                                onClick={handleCancelEdit}
                                className="px-3 py-1 bg-red-100 dark:bg-red-800 text-red-700 dark:text-red-300 rounded hover:bg-red-200 dark:hover:bg-red-700 flex items-center"
                              >
                                <XCircle className="h-4 w-4 mr-1" />
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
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
                                {testCase.expected_output || testCase.expected}
                              </pre>
                            </div>
                          </div>
                        )}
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
    </AdminLayout>
  );
};

export default QuestionReview; 