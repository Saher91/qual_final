import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RefreshCw,
  Plus,
  Edit,
  Trash2,
  FileText,
  FilePlus,
  Clock,
  Book,
  ChevronDown,
  ChevronUp,
  Search,
  Download,
  X,
  AlertTriangle
} from 'lucide-react';
import toast from 'react-hot-toast';
import AdminLayout from '../../components/AdminLayout';

interface Exam {
  exam_id: number;
  exam_name: string;
  description: string;
  total_time: number;
  question_count: number;
  type_distribution?: { question_type: string; count: number }[];
  topic_distribution?: { topic: string; count: number }[];
  expected_time?: number;
  estimated_time?: number;
  actual_time?: number;
}

interface Question {
  id: number;
  type: string;
  category: string;
  topic: string;
  question: string;
  solution?: string;
  language?: string;
  test_cases?: any[];
  time?: number;
  course_id?: string;
}

const ExamManagement: React.FC = () => {
  const navigate = useNavigate();
  const [exams, setExams] = useState<Exam[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedExam, setExpandedExam] = useState<number | null>(null);
  const [examQuestions, setExamQuestions] = useState<{ [key: number]: Question[] }>({});
  const [isLoadingQuestions, setIsLoadingQuestions] = useState<{ [key: number]: boolean }>({});
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newExamName, setNewExamName] = useState('');
  const [newExamDescription, setNewExamDescription] = useState('');
  const [newExamTime, setNewExamTime] = useState(60);
  const [isCreating, setIsCreating] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [timeWarning, setTimeWarning] = useState<string | null>(null);

  // Fetch all exams on component mount
  useEffect(() => {
    fetchExams();
  }, []);

  // Fetch all exams
  const fetchExams = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      console.log('Fetching exams...');
      const response = await fetch('http://localhost:5001/api/admin/exams', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      console.log('Exams response status:', response.status);
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('Error response:', errorData);
        throw new Error(errorData.error || `Failed to fetch exams: ${response.status}`);
      }

      const data = await response.json();
      console.log('Exams data:', data);
      
      if (data.exams && Array.isArray(data.exams)) {
        setExams(data.exams.map((exam: Exam) => ({
          ...exam,
          // Ensure consistent data structure
          question_count: exam.question_count || 0,
          total_time: exam.total_time || 60
        })));
      } else {
        setExams([]);
        console.warn('Exams data is not in the expected format:', data);
      }
    } catch (error) {
      console.error('Error fetching exams:', error);
      setError('Failed to load exams. Please try again.');
      toast.error('Failed to load exams');
    } finally {
      setIsLoading(false);
    }
  };

  // Toggle exam expansion and fetch questions if needed
  const toggleExamExpansion = (examId: number) => {
    if (expandedExam === examId) {
      setExpandedExam(null);
    } else {
      setExpandedExam(examId);
      if (!examQuestions[examId]) {
        fetchExamQuestions(examId);
      }
    }
  };

  // Fetch questions for a specific exam
  const fetchExamQuestions = async (examId: number) => {
    setIsLoadingQuestions(prev => ({ ...prev, [examId]: true }));
    try {
      console.log(`Fetching questions for exam ID: ${examId}`);
      const response = await fetch(`http://localhost:5001/api/admin/exams/${examId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      console.log('Exam questions response status:', response.status);
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('Error response:', errorData);
        throw new Error(errorData.error || `Failed to fetch exam questions: ${response.status}`);
      }

      const data = await response.json();
      console.log('Exam data:', data);
      
      if (data.exam && data.exam.questions && Array.isArray(data.exam.questions)) {
        // Calculate expected time based on question times
        const questions = data.exam.questions;
        const totalExpectedTime = questions.reduce((total: number, q: Question) => total + (q.time || 0), 0);
        
        // Update exams with expected time
        setExams(prev => prev.map(exam => 
          exam.exam_id === examId 
            ? { ...exam, expected_time: totalExpectedTime } 
            : exam
        ));
        
        setExamQuestions(prev => ({
          ...prev,
          [examId]: questions
        }));
      } else {
        setExamQuestions(prev => ({
          ...prev,
          [examId]: []
        }));
        console.warn('Exam questions data is not in the expected format:', data);
      }
    } catch (error) {
      console.error(`Error fetching questions for exam ID ${examId}:`, error);
      toast.error('Failed to load exam questions');
    } finally {
      setIsLoadingQuestions(prev => ({ ...prev, [examId]: false }));
    }
  };

  // Check if time is less than expected time
  const validateExamTime = (time: number, expectedTime: number | undefined) => {
    if (expectedTime && time < expectedTime) {
      setTimeWarning(`Warning: The time you set (${time} min) is less than the sum of question times (${expectedTime} min)`);
      return false;
    }
    setTimeWarning(null);
    return true;
  };

  // Create a new exam
  const handleCreateExam = async () => {
    if (!newExamName.trim()) {
      toast.error('Exam name is required');
      return;
    }

    setIsCreating(true);
    try {
      // Match the backend fields exactly as per app.py implementation
      const examData = {
        exam_name: newExamName.trim(),
        description: newExamDescription.trim(), // use 'description' to match DB column
        total_time: newExamTime
      };

      console.log('Creating exam with data:', examData);

      const response = await fetch('http://localhost:5001/api/admin/exams', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(examData)
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('Error response:', errorData);
        throw new Error(errorData.error || `Failed to create exam: ${response.status}`);
      }

      const data = await response.json();
      console.log('Exam created successfully:', data);
      toast.success('Exam created successfully');
      setShowCreateModal(false);
      setNewExamName('');
      setNewExamDescription('');
      setNewExamTime(60);
      setTimeWarning(null);
      
      // Refresh exams list
      fetchExams();
    } catch (error) {
      console.error('Error creating exam:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to create exam');
    } finally {
      setIsCreating(false);
    }
  };

  // Delete an exam
  const handleDeleteExam = async (examId: number, examName: string) => {
    if (!window.confirm(`Are you sure you want to delete the exam "${examName}"? This action cannot be undone.`)) {
      return;
    }

    try {
      const response = await fetch(`http://localhost:5001/api/admin/exams/${examId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Failed to delete exam: ${response.status}`);
      }

      toast.success(`Exam "${examName}" deleted successfully`);
      
      // Refresh exams list
      fetchExams();
    } catch (error) {
      console.error('Error deleting exam:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to delete exam');
    }
  };

  // Handle generate test
  const handleGenerateTest = async (examId: number) => {
    try {
      // First try to get the exam to check if it has questions
      const response = await fetch(`http://localhost:5001/api/admin/exams/${examId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error('Failed to check exam details');
      }
      
      const data = await response.json();
      const questionCount = data.exam?.questions?.length || 0;
      
      if (questionCount === 0) {
        toast.error('Cannot generate test: This exam has no questions');
        return;
      }
      
      // Make API call to generate test
      const generateResponse = await fetch(`http://localhost:5001/api/admin/exams/${examId}/generate-test`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      if (!generateResponse.ok) {
        throw new Error('Failed to generate test');
      }
      
      // Get the test data
      const testData = await generateResponse.json();
      
      // Create a JSON file with the test data
      const dataStr = JSON.stringify(testData, null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      
      // Create temporary link and trigger download
      const link = document.createElement('a');
      link.download = `exam_${examId}_test_${new Date().toISOString().split('T')[0]}.json`;
      link.href = url;
      link.click();
      URL.revokeObjectURL(url);
      
      toast.success('Test generated and downloaded successfully');
    } catch (error) {
      console.error('Error generating test:', error);
      toast.error('Failed to generate test');
    }
  };

  // Filter exams based on search term
  const filteredExams = exams.filter(exam => 
    exam.exam_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (exam.description && exam.description.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  // Get question type display name
  const getQuestionTypeName = (type: string) => {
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
        return type;
    }
  };

  return (
    <AdminLayout>
      <div className="min-h-screen bg-gray-100 dark:bg-gray-900 py-6 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex justify-between items-center mb-6">
            <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">Exam Management</h1>
            <div className="flex space-x-2">
              <button
                onClick={() => {
                  // Download all exams as JSON file
                  if (exams.length === 0) {
                    toast.error("No exams to download");
                    return;
                  }
                  
                  // Format the data for download
                  const examData = exams.map(exam => ({
                    id: exam.exam_id,
                    name: exam.exam_name,
                    description: exam.description,
                    total_time: exam.total_time,
                    question_count: exam.question_count,
                    type_distribution: exam.type_distribution || [],
                    topic_distribution: exam.topic_distribution || []
                  }));
                  
                  // Create blob and download
                  const dataStr = JSON.stringify(examData, null, 2);
                  const blob = new Blob([dataStr], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  
                  // Create temporary link and trigger download
                  const link = document.createElement('a');
                  link.download = `exams_export_${new Date().toISOString().split('T')[0]}.json`;
                  link.href = url;
                  link.click();
                  URL.revokeObjectURL(url);
                  
                  toast.success("Exams downloaded successfully");
                }}
                className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-md shadow transition-colors flex items-center"
              >
                <Download className="h-5 w-5 mr-2" />
                Download All Exams
              </button>
              <button
                onClick={() => setShowCreateModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md shadow transition-colors flex items-center"
              >
                <Plus className="h-5 w-5 mr-2" />
                Create New Exam
              </button>
            </div>
          </div>

          {/* Search bar */}
          <div className="mb-6">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-5 w-5 text-gray-400" />
              </div>
              <input
                type="text"
                placeholder="Search exams by name or description..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 pr-4 py-2 w-full border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center"
                >
                  <X className="h-5 w-5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300" />
                </button>
              )}
            </div>
          </div>

          {/* Error display */}
          {error && (
            <div className="mb-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-4 rounded-md">
              <div className="flex">
                <AlertTriangle className="h-5 w-5 text-red-500 mr-2" />
                <p className="text-red-700 dark:text-red-300">{error}</p>
              </div>
            </div>
          )}

          {/* Exams list */}
          {isLoading ? (
            <div className="flex justify-center items-center py-12">
              <RefreshCw className="h-8 w-8 text-blue-500 animate-spin" />
              <span className="ml-2 text-gray-600 dark:text-gray-400">Loading exams...</span>
            </div>
          ) : filteredExams.length === 0 ? (
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 text-center">
              <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-1">No exams found</h3>
              <p className="text-gray-500 dark:text-gray-400 mb-4">
                {searchTerm ? 'No exams match your search criteria.' : 'Create your first exam to get started.'}
              </p>
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md shadow transition-colors"
                >
                  Clear Search
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredExams.map((exam) => {
                // Prefer backend values, fallback to calculated
                const estimatedTime = exam.estimated_time ?? exam.total_time ?? 60;
                const actualTime = exam.actual_time ?? exam.expected_time ?? 0;
                return (
                  <div
                    key={exam.exam_id}
                    className="bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden"
                  >
                    {/* Exam header */}
                    <div className="p-4 sm:p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center">
                      <div className="flex-grow mb-4 sm:mb-0">
                        <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-1">
                          {exam.exam_name}
                        </h2>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mb-2 line-clamp-2">
                          {exam.description || 'No description provided'}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400">
                            <Clock className="h-3 w-3 mr-1" />
                            Estimated time: {estimatedTime} minutes
                          </span>
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            actualTime > estimatedTime
                              ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                              : 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                          }`}>
                            <Clock className="h-3 w-3 mr-1" />
                            Questions time: {actualTime} minutes
                          </span>
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
                            <Book className="h-3 w-3 mr-1" />
                            {exam.question_count || 0} questions
                          </span>
                        </div>
                        
                        {/* Question type distribution */}
                        {exam.type_distribution && exam.type_distribution.length > 0 && (
                          <div className="mt-2">
                            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Question types:</p>
                            <div className="flex flex-wrap gap-1">
                              {exam.type_distribution.map((typeData, index) => (
                                <span
                                  key={index}
                                  className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300"
                                >
                                  {getQuestionTypeName(typeData.question_type)}: {typeData.count}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                        
                        {/* Topic distribution */}
                        {exam.topic_distribution && exam.topic_distribution.length > 0 && (
                          <div className="mt-2">
                            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Topics:</p>
                            <div className="flex flex-wrap gap-1">
                              {exam.topic_distribution.map((topicData, index) => (
                                <span
                                  key={index}
                                  className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300"
                                >
                                  {topicData.topic}: {topicData.count}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => handleGenerateTest(exam.exam_id)}
                          className="px-3 py-1 bg-purple-100 hover:bg-purple-200 dark:bg-purple-900/30 dark:hover:bg-purple-800/30 text-purple-700 dark:text-purple-300 rounded-md flex items-center text-sm"
                        >
                          <Download className="h-4 w-4 mr-1" />
                          Generate Test
                        </button>
                        <button
                          onClick={() => navigate(`/admin/exams/${exam.exam_id}/edit`)}
                          className="px-3 py-1 bg-blue-100 hover:bg-blue-200 dark:bg-blue-900/30 dark:hover:bg-blue-800/30 text-blue-700 dark:text-blue-300 rounded-md flex items-center text-sm"
                        >
                          <Edit className="h-4 w-4 mr-1" />
                          Edit
                        </button>
                        <button
                          onClick={() => handleDeleteExam(exam.exam_id, exam.exam_name)}
                          className="px-3 py-1 bg-red-100 hover:bg-red-200 dark:bg-red-900/30 dark:hover:bg-red-800/30 text-red-700 dark:text-red-300 rounded-md flex items-center text-sm"
                        >
                          <Trash2 className="h-4 w-4 mr-1" />
                          Delete
                        </button>
                        <button
                          onClick={() => navigate('/admin/dashboard')}
                          className="px-3 py-1 bg-green-100 hover:bg-green-200 dark:bg-green-900/30 dark:hover:bg-green-800/30 text-green-700 dark:text-green-300 rounded-md flex items-center text-sm"
                        >
                          <Plus className="h-4 w-4 mr-1" />
                          Add Question
                        </button>
                        <button
                          onClick={() => toggleExamExpansion(exam.exam_id)}
                          className="px-3 py-1 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 rounded-md flex items-center text-sm"
                        >
                          {expandedExam === exam.exam_id ? (
                            <>
                              <ChevronUp className="h-4 w-4 mr-1" />
                              Hide Questions
                            </>
                          ) : (
                            <>
                              <ChevronDown className="h-4 w-4 mr-1" />
                              Show Questions
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Exam questions (expanded view) */}
                    {expandedExam === exam.exam_id && (
                      <div className="border-t border-gray-200 dark:border-gray-700 p-4 sm:p-6">
                        <div className="flex justify-end mb-4">
                          <button
                            onClick={() => navigate('/admin/courses')}
                            className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-md shadow transition-colors"
                          >
                            + Add Question
                          </button>
                        </div>
                        {isLoadingQuestions[exam.exam_id] ? (
                          <div className="flex justify-center items-center py-8">
                            <RefreshCw className="h-6 w-6 text-blue-500 animate-spin" />
                            <span className="ml-2 text-gray-600 dark:text-gray-400">Loading questions...</span>
                          </div>
                        ) : examQuestions[exam.exam_id]?.length > 0 ? (
                          <div>
                            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                              Questions in this exam ({examQuestions[exam.exam_id].length})
                            </h3>
                            <div className="overflow-x-auto">
                              <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                                <thead className="bg-gray-50 dark:bg-gray-900/50">
                                  <tr>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                      ID
                                    </th>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                      Type
                                    </th>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                      Topic
                                    </th>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                      Question
                                    </th>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                      Time
                                    </th>
                                    <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                      Actions
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                                  {examQuestions[exam.exam_id].map((question) => (
                                    <tr key={question.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                                        {question.id}
                                      </td>
                                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                                        {getQuestionTypeName(question.type)}
                                      </td>
                                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                                        {question.topic || question.category}
                                      </td>
                                      <td className="px-6 py-4 text-sm text-gray-900 dark:text-white max-w-xs truncate">
                                        {question.question}
                                      </td>
                                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                                        {question.time || 0} min
                                      </td>
                                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                        <button
                                          onClick={() => navigate(`/admin/courses/${question.course_id || 'CSCI 102'}/question/${question.id}`)}
                                          className="text-blue-600 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300 mr-3"
                                        >
                                          View
                                        </button>
                                        <button
                                          onClick={async () => {
                                            try {
                                              const response = await fetch(`http://localhost:5001/api/admin/exams/${exam.exam_id}/questions/${question.id}`, {
                                                method: 'DELETE',
                                                headers: {
                                                  'Content-Type': 'application/json'
                                                }
                                              });
                                              if (!response.ok) {
                                                throw new Error('Failed to remove question from exam');
                                              }
                                              toast.success('Question removed from exam');
                                              fetchExamQuestions(exam.exam_id); // Refresh questions
                                              fetchExams(); // Also refresh exams to update counts
                                            } catch (error) {
                                              console.error('Error removing question from exam:', error);
                                              toast.error('Failed to remove question from exam');
                                            }
                                          }}
                                          className="text-red-600 hover:text-red-900 dark:text-red-400 dark:hover:text-red-300 mr-3"
                                        >
                                          Remove
                                        </button>
                                        <button
                                          onClick={() => {
                                            // Log out admin and navigate to dashboard
                                            localStorage.removeItem('adminAuthenticated');
                                            navigate('/admin/login');
                                          }}
                                          className="text-green-600 hover:text-green-900 dark:text-green-400 dark:hover:text-green-300"
                                        >
                                          Add Question
                                        </button>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        ) : (
                          <div className="text-center py-8">
                            <FilePlus className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-1">No questions in this exam</h3>
                            <p className="text-gray-500 dark:text-gray-400 mb-4">
                              Add questions from the Question Review page.
                            </p>
                            <button
                              onClick={() => navigate('/admin/courses/CSCI 102')}
                              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md shadow transition-colors"
                            >
                              Browse Questions
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Create Exam Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-md">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">Create New Exam</h2>
            
            <div className="mb-4">
              <label className="block text-gray-700 dark:text-gray-300 text-sm font-medium mb-2">
                Exam Name:
              </label>
              <input
                type="text"
                value={newExamName}
                onChange={(e) => setNewExamName(e.target.value)}
                className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                placeholder="Enter exam name"
              />
            </div>
            
            <div className="mb-4">
              <label className="block text-gray-700 dark:text-gray-300 text-sm font-medium mb-2">
                Description:
              </label>
              <textarea
                value={newExamDescription}
                onChange={(e) => setNewExamDescription(e.target.value)}
                className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                placeholder="Enter exam description"
                rows={3}
              />
            </div>
            
            <div className="mb-6">
              <label className="block text-gray-700 dark:text-gray-300 text-sm font-medium mb-2">
                Total Time (minutes):
              </label>
              <input
                type="number"
                min="1"
                max="240"
                value={newExamTime}
                onChange={(e) => {
                  const newTime = Number(e.target.value);
                  setNewExamTime(newTime);
                  // No expected time to check against during creation
                  // But we could add a minimum time warning
                  if (newTime < 10) {
                    setTimeWarning("Warning: Exam time is very short (less than 10 minutes)");
                  } else {
                    setTimeWarning(null);
                  }
                }}
                className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
              {timeWarning && (
                <p className="mt-1 text-sm text-yellow-600 dark:text-yellow-400">
                  {timeWarning}
                </p>
              )}
            </div>
            
            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 bg-gray-300 hover:bg-gray-400 text-gray-800 rounded-md transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateExam}
                disabled={isCreating || !newExamName.trim()}
                className={`px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md flex items-center transition-colors ${
                  isCreating || !newExamName.trim() ? 'opacity-50 cursor-not-allowed' : ''
                }`}
              >
                {isCreating ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Exam
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default ExamManagement; 