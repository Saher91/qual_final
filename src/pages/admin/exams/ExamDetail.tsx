import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { RefreshCw, ArrowLeft, Download, Edit, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import AdminLayout from '../../../components/AdminLayout';

interface Exam {
  exam_id: number;
  exam_name: string;
  description: string;
  total_time: number;
  question_count: number;
  questions?: Question[];
  stats?: {
    total_questions: number;
    total_minutes: number;
    topic_count: number;
    type_count: number;
  };
}

interface Question {
  id: number;
  type: string;
  category?: string;
  topic: string;
  question: string;
  language?: string;
  time?: number;
}

interface ExamStats {
  questionCount: number;
  totalMinutes: number;
  topicCount: number;
  typeCount: number;
}

// Custom hook to calculate exam statistics
const useExamStats = (exam: Exam | null): ExamStats => {
  const [stats, setStats] = useState<ExamStats>({
    questionCount: 0,
    totalMinutes: 0,
    topicCount: 0,
    typeCount: 0
  });
  
  useEffect(() => {
    if (!exam || !exam.questions || !Array.isArray(exam.questions)) {
      setStats({
        questionCount: exam?.question_count || 0,
        totalMinutes: exam?.total_time || 0,
        topicCount: 0,
        typeCount: 0
      });
      return;
    }
    
    // Calculate statistics from questions
    const totalMinutes = exam.questions.reduce((total: number, q: Question) => total + (q.time || 0), 0);
    
    // Get unique topics and types
    const topics = new Set(exam.questions.map((q: Question) => q.topic));
    const types = new Set(exam.questions.map((q: Question) => q.type));
    
    setStats({
      questionCount: exam.questions.length,
      totalMinutes: totalMinutes,
      topicCount: topics.size,
      typeCount: types.size
    });
  }, [exam]);
  
  return stats;
};

const ExamDetail: React.FC = () => {
  const { examId } = useParams<{ examId: string }>();
  const navigate = useNavigate();
  const [exam, setExam] = useState<Exam | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  
  // Use the custom hook to get real-time statistics
  const examStats = useExamStats(exam);
  
  // Fetch exam details
  useEffect(() => {
    const fetchExamDetails = async () => {
      if (!examId) return;
      
      setIsLoading(true);
      setError(null);
      
      try {
        const response = await fetch(`http://localhost:5001/api/admin/exams/${examId}`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json'
          }
        });
        
        if (!response.ok) {
          throw new Error(`Failed to fetch exam: ${response.status}`);
        }
        
        const data = await response.json();
        if (data.exam) {
          // Calculate correct statistics based on questions
          const examData = {...data.exam};
          
          if (examData.questions && Array.isArray(examData.questions)) {
            // Calculate total time from questions
            const totalMinutes = examData.questions.reduce((total: number, q: Question) => total + (q.time || 0), 0);
            
            // Count unique topics
            const uniqueTopics = new Set(examData.questions.map((q: Question) => q.topic));
            
            // Count unique question types
            const uniqueTypes = new Set(examData.questions.map((q: Question) => q.type));
            
            // Create stats object if it doesn't exist
            examData.stats = {
              total_questions: examData.questions.length,
              total_minutes: totalMinutes,
              topic_count: uniqueTopics.size,
              type_count: uniqueTypes.size
            };
            
            // Update question_count to match actual number of questions
            examData.question_count = examData.questions.length;
          }
          
          setExam(examData);
        } else {
          setError('Exam not found');
        }
      } catch (error) {
        console.error('Error fetching exam details:', error);
        setError(error instanceof Error ? error.message : 'Failed to load exam details');
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchExamDetails();
  }, [examId]);
  
  // Handle generate test
  const handleGenerateTest = async () => {
    if (!examId) return;
    
    try {
      // Check if exam has questions
      if (!exam?.questions || exam.questions.length === 0) {
        toast.error('Cannot generate test: This exam has no questions');
        return;
      }
      
      // Make API call to generate test
      const response = await fetch(`http://localhost:5001/api/admin/exams/${examId}/generate-test`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error('Failed to generate test');
      }
      
      // Get the test data
      const testData = await response.json();
      
      // Create a JSON file with the test data
      const dataStr = JSON.stringify(testData, null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      
      // Create temporary link and trigger download
      const link = document.createElement('a');
      link.download = `exam_${exam.exam_name}_test_${new Date().toISOString().split('T')[0]}.json`;
      link.href = url;
      link.click();
      URL.revokeObjectURL(url);
      
      toast.success('Test generated and downloaded successfully');
    } catch (error) {
      console.error('Error generating test:', error);
      toast.error('Failed to generate test');
    }
  };
  
  // Handle edit exam
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    exam_name: '',
    description: '',
    total_time: 60
  });
  
  // Initialize edit form when exam data is loaded
  useEffect(() => {
    if (exam) {
      setEditForm({
        exam_name: exam.exam_name,
        description: exam.description || '',
        total_time: exam.total_time
      });
    }
  }, [exam]);
  
  // Handle form input change
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setEditForm({
      ...editForm,
      [name]: name === 'total_time' ? parseInt(value) || 0 : value
    });
  };
  
  // Handle save exam changes
  const handleSaveChanges = async () => {
    if (!examId) return;
    
    try {
      const response = await fetch(`http://localhost:5001/api/admin/exams/${examId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(editForm)
      });
      
      if (!response.ok) {
        throw new Error('Failed to update exam');
      }
      
      // Get the updated exam data
      const data = await response.json();
      if (data.exam) {
        setExam(data.exam);
      }
      
      setIsEditing(false);
      toast.success('Exam updated successfully');
    } catch (error) {
      console.error('Error updating exam:', error);
      toast.error('Failed to update exam');
    }
  };
  
  // Get question type name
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
          {/* Back button */}
          <div className="mb-6">
            <button
              onClick={() => navigate('/admin/exams')}
              className="flex items-center text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
            >
              <ArrowLeft className="h-4 w-4 mr-1" />
              Back to Exams
            </button>
          </div>
          
          {/* Title */}
          <div className="flex justify-between items-center mb-6">
            <div>
              <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">
                {isLoading ? 'Loading Exam...' : exam?.exam_name || 'Exam Not Found'}
              </h1>
              <div className="mt-1 flex items-center">
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  ID: {examId}
                </span>
                <span className="mx-2 text-gray-300 dark:text-gray-600">•</span>
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  {examStats.questionCount} Questions
                </span>
                <span className="mx-2 text-gray-300 dark:text-gray-600">•</span>
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  {examStats.totalMinutes} minutes
                </span>
                {examStats.topicCount > 0 && (
                  <>
                    <span className="mx-2 text-gray-300 dark:text-gray-600">•</span>
                    <span className="text-sm text-gray-500 dark:text-gray-400">
                      {examStats.topicCount} {examStats.topicCount === 1 ? 'Topic' : 'Topics'}
                    </span>
                  </>
                )}
              </div>
            </div>
            
            {exam && (
              <div className="flex space-x-3">
                <button
                  onClick={handleGenerateTest}
                  className="px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-md shadow flex items-center"
                >
                  <Download className="h-5 w-5 mr-2" />
                  Generate Test
                </button>
                <button
                  onClick={() => setIsEditing(true)}
                  className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md shadow flex items-center"
                >
                  <Edit className="h-5 w-5 mr-2" />
                  Edit Exam
                </button>
                <button
                  onClick={async () => {
                    if (window.confirm(`Are you sure you want to delete the exam "${exam.exam_name}"? This action cannot be undone.`)) {
                      try {
                        const response = await fetch(`http://localhost:5001/api/admin/exams/${examId}`, {
                          method: 'DELETE',
                          headers: {
                            'Content-Type': 'application/json'
                          }
                        });
                        
                        if (!response.ok) {
                          throw new Error('Failed to delete exam');
                        }
                        
                        toast.success('Exam deleted successfully');
                        navigate('/admin/exams');
                      } catch (error) {
                        console.error('Error deleting exam:', error);
                        toast.error('Failed to delete exam');
                      }
                    }
                  }}
                  className="px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-md shadow flex items-center"
                >
                  <Trash2 className="h-5 w-5 mr-2" />
                  Delete Exam
                </button>
              </div>
            )}
          </div>
          
          {/* Loading state */}
          {isLoading && (
            <div className="flex justify-center items-center py-12">
              <RefreshCw className="h-8 w-8 text-blue-500 animate-spin" />
              <span className="ml-2 text-gray-600 dark:text-gray-400">Loading exam details...</span>
            </div>
          )}
          
          {/* Error state */}
          {error && !isLoading && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-4 rounded-md">
              <p className="text-red-700 dark:text-red-300">{error}</p>
              <button
                onClick={() => navigate('/admin/exams')}
                className="mt-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md"
              >
                Return to Exams List
              </button>
            </div>
          )}
          
          {/* Edit form */}
          {!isLoading && !error && exam && isEditing && (
            <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-6 mb-6">
              <h2 className="text-xl font-semibold mb-4 text-gray-900 dark:text-white">Edit Exam</h2>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Exam Name
                  </label>
                  <input
                    type="text"
                    name="exam_name"
                    value={editForm.exam_name}
                    onChange={handleInputChange}
                    className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                    placeholder="Enter exam name"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Description
                  </label>
                  <textarea
                    name="description"
                    value={editForm.description}
                    onChange={handleInputChange}
                    className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                    placeholder="Enter exam description"
                    rows={3}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Total Time (minutes)
                  </label>
                  <input
                    type="number"
                    name="total_time"
                    min="1"
                    max="240"
                    value={editForm.total_time}
                    onChange={handleInputChange}
                    className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  />
                </div>
                
                <div className="flex justify-end space-x-3">
                  <button
                    onClick={() => setIsEditing(false)}
                    className="px-4 py-2 bg-gray-300 hover:bg-gray-400 text-gray-800 rounded-md transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveChanges}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md transition-colors"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            </div>
          )}
          
          {/* Exam details */}
          {!isLoading && !error && exam && !isEditing && (
            <div className="space-y-6">
              {/* Basic information card */}
              <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-6">
                <h2 className="text-xl font-semibold mb-4 text-gray-900 dark:text-white">Exam Information</h2>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Description</p>
                    <p className="text-gray-900 dark:text-white mt-1">
                      {exam.description || 'No description provided'}
                    </p>
                  </div>
                  
                  <div>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Statistics</p>
                    <div className="grid grid-cols-2 gap-2 mt-1">
                      <div>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Questions</p>
                        <p className="font-medium text-gray-900 dark:text-white">
                          {examStats.questionCount}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Total Time</p>
                        <p className="font-medium text-gray-900 dark:text-white">
                          {examStats.totalMinutes} minutes
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Topics</p>
                        <p className="font-medium text-gray-900 dark:text-white">
                          {examStats.topicCount}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Question Types</p>
                        <p className="font-medium text-gray-900 dark:text-white">
                          {examStats.typeCount}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Questions section */}
              <div className="bg-white dark:bg-gray-800 shadow rounded-lg overflow-hidden">
                <div className="p-6 border-b border-gray-200 dark:border-gray-700">
                  <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                    Questions ({exam.questions?.length || 0})
                  </h2>
                </div>
                
                {exam.questions && exam.questions.length > 0 ? (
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
                        {exam.questions.map((question) => (
                          <tr key={question.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                              {question.id}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                              {getQuestionTypeName(question.type)}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                              {question.topic}
                            </td>
                            <td className="px-6 py-4 text-sm text-gray-900 dark:text-white max-w-xs truncate">
                              {question.question}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                              {question.time || 0} min
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                              <button
                                onClick={() => navigate(`/admin/courses/${question.category || 'CSCI 102'}/question/review/${question.id}`)}
                                className="text-blue-600 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300"
                              >
                                View
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-6 text-center">
                    <p className="text-gray-500 dark:text-gray-400">No questions added to this exam yet.</p>
                    <button
                      onClick={() => navigate('/admin/courses/CSCI 102')}
                      className="mt-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md"
                    >
                      Browse Questions
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
};

export default ExamDetail; 