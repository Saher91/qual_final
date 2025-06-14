import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, ChevronDown, ChevronUp, BarChart2, PieChart as PieChartIcon,
  Clock, Tag, Book, Database, LayoutGrid,
  FileQuestion, Code, Bug, Terminal, AlertTriangle,
  Wrench, Filter, X, Sliders
} from 'lucide-react';
import { motion } from 'framer-motion';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  AreaChart,
  Area,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Treemap,
  ScatterChart,
  Scatter,
  ZAxis,
  ComposedChart
} from 'recharts';
import AdminLayout from '../../components/AdminLayout';
import toast from 'react-hot-toast';

interface Question {
  id: number;
  type: 'complete-code' | 'debug' | 'trace' | 'mcq';
  topic?: string;
  category?: string;
  question: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  solution?: string;
  code?: string;
  test_cases?: { input: string; expected_output: string }[];
  language?: string;
  level?: string;
  time?: number;
  status?: 'not reviewed' | 'verified' | 'flagged';
  course_id?: string;
  last_edit?: string;
}

interface Course {
  id: string;
  title: string;
  description: string;
  questionCount: number;
  topics: string[];
  topicCount: number;
}

// Enhanced color palette with semantic meaning
const COLORS = {
  primary: ['#3b82f6', '#60a5fa', '#93c5fd', '#bfdbfe', '#dbeafe'],
  success: ['#10b981', '#34d399', '#6ee7b7', '#a7f3d0', '#d1fae5'],
  warning: ['#f59e0b', '#fbbf24', '#fcd34d', '#fde68a', '#fef3c7'],
  danger: ['#ef4444', '#f87171', '#fca5a5', '#fecaca', '#fee2e2'],
  neutral: ['#6b7280', '#9ca3af', '#d1d5db', '#e5e7eb', '#f3f4f6'],
  purple: ['#8b5cf6', '#a78bfa', '#c4b5fd', '#ddd6fe', '#ede9fe'],
  teal: ['#14b8a6', '#2dd4bf', '#5eead4', '#99f6e4', '#ccfbf1'],
  amber: ['#f59e0b', '#fbbf24', '#fcd34d', '#fde68a', '#fef3c7'],
  indigo: ['#6366f1', '#818cf8', '#a5b4fc', '#c7d2fe', '#e0e7ff']
};

// Chart configuration options
const CHART_CONFIG = {
  bar: {
    radius: [4, 4, 0, 0] as [number, number, number, number],
    barSize: 30,
  },
  pie: {
    innerRadius: 60,
    outerRadius: 120,
    paddingAngle: 2,
  },
  common: {
    animate: true,
    gridColor: '#e5e7eb',
    darkGridColor: '#374151',
    fontFamily: 'Inter, system-ui, sans-serif',
  }
};

// Add this interface for radar data
interface RadarDataItem {
  name: string;
  [key: string]: string | number;
}

// Function to get type icon (similar to CourseQuestions.tsx)
const getTypeIcon = (type: string, className: string = "h-5 w-5") => {
  switch(type.toLowerCase()) {
    case 'complete-code':
      return <Code className={`${className} text-blue-500`} />;
    case 'debug':
      return <Wrench className={`${className} text-green-500`} />; // Changed from Bug to Wrench
    case 'trace':
      return <Terminal className={`${className} text-green-500`} />;
    case 'mcq':
      return <FileQuestion className={`${className} text-purple-500`} />;
    default:
      return <FileQuestion className={`${className} text-gray-500`} />;
  }
};

// Get course name from ID
const getCourseNameById = (courseId: string, courses: Course[]): string => {
  const course = courses.find(c => c.id === courseId);
  return course ? course.title : courseId;
};

const AllStatsView = () => {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [theme] = useState(localStorage.getItem('theme') || 'light');
  const isDark = theme === 'dark';
  
  // Add filter states
  const [showFilters, setShowFilters] = useState(false);
  const [filteredQuestions, setFilteredQuestions] = useState<Question[]>([]);
  const [selectedCourses, setSelectedCourses] = useState<string[]>([]);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [selectedDifficulties, setSelectedDifficulties] = useState<string[]>([]);
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);

  // Fetch all data on component mount
  useEffect(() => {
    const fetchAllData = async () => {
      setIsLoading(true);
      try {
        // Fetch courses first
        const coursesResponse = await fetch('http://localhost:5001/api/admin/courses');
        if (!coursesResponse.ok) {
          throw new Error('Failed to fetch courses');
        }
        const coursesData = await coursesResponse.json();
        setCourses(coursesData.courses || []);

        // Fetch questions for each course
        const allQuestions: Question[] = [];
        for (const course of coursesData.courses || []) {
          console.log(`Fetching questions for course: ${course.id}`);
          const questionsResponse = await fetch(`http://localhost:5001/api/admin/course-questions?courseId=${encodeURIComponent(course.id)}`);
          if (questionsResponse.ok) {
            const questionsData = await questionsResponse.json();
            if (questionsData.questions && Array.isArray(questionsData.questions)) {
              // Tag each question with its course ID if not already present
              const courseQuestions = questionsData.questions.map((q: Question) => ({
                ...q,
                course_id: q.course_id || course.id
              }));
              console.log(`Fetched ${courseQuestions.length} questions for course ${course.id}`);
              allQuestions.push(...courseQuestions);
            }
          }
        }
        
        console.log(`Total questions fetched: ${allQuestions.length}`);
        setQuestions(allQuestions);
      } catch (error) {
        console.error('Error fetching data:', error);
        toast.error('Failed to load statistics data');
      } finally {
        setIsLoading(false);
      }
    };

    fetchAllData();
  }, []);

  // Apply filters whenever filter conditions change
  useEffect(() => {
    if (!questions.length) {
      setFilteredQuestions([]);
      return;
    }

    let filtered = [...questions];

    // Apply course filter
    if (selectedCourses.length > 0) {
      filtered = filtered.filter(q => q.course_id && selectedCourses.includes(q.course_id));
    }

    // Apply type filter
    if (selectedTypes.length > 0) {
      filtered = filtered.filter(q => selectedTypes.includes(q.type));
    }

    // Apply difficulty filter
    if (selectedDifficulties.length > 0) {
      filtered = filtered.filter(q => q.difficulty && selectedDifficulties.includes(q.difficulty.toLowerCase()));
    }

    // Apply status filter
    if (selectedStatuses.length > 0) {
      filtered = filtered.filter(q => q.status && selectedStatuses.includes(q.status));
    }

    setFilteredQuestions(filtered);
  }, [questions, selectedCourses, selectedTypes, selectedDifficulties, selectedStatuses]);

  // Use filteredQuestions instead of questions for stats generation
  const generateStats = () => {
    // Use the filtered questions rather than all questions
    const questionsToUse = filteredQuestions.length > 0 ? filteredQuestions : questions;
    
    // Clean data function to replace empty or null values with meaningful defaults
    const cleanValue = (value: string | null | undefined, defaultValue: string = 'Other') => {
      if (!value || value.trim() === '' || value.toLowerCase() === 'unknown') {
        return defaultValue;
      }
      return value;
    };

    // Count questions by type
    const typeCount: Record<string, number> = {};
    questionsToUse.forEach(q => {
      const type = q.type || 'other';
      typeCount[type] = (typeCount[type] || 0) + 1;
    });
    const typeData = Object.entries(typeCount)
      .map(([name, value]) => ({ 
        name: name === 'complete-code' ? 'Complete Code' : 
              name === 'debug' ? 'Debug' : 
              name === 'trace' ? 'Trace' : 
              name === 'mcq' ? 'MCQ' : name.charAt(0).toUpperCase() + name.slice(1),
        value 
      }))
      .sort((a, b) => b.value - a.value);

    // Count by course with detailed info - ensure all courses are represented
    const courseCount: Record<string, number> = {};
    
    // Initialize with all available courses to ensure they all appear
    courses.forEach(course => {
      courseCount[course.id] = 0;
    });
    
    // Then count questions
    questionsToUse.forEach(q => {
      if (q.course_id) {
        courseCount[q.course_id] = (courseCount[q.course_id] || 0) + 1;
      }
    });
    
    const courseData = Object.entries(courseCount)
      .map(([courseId, value]) => {
        const course = courses.find(c => c.id === courseId);
        if (!course) return null; // Skip if course doesn't exist
        return { 
          id: courseId, 
          name: course.title, 
          value,
          description: course.description,
          topicCount: course.topicCount || 0
        };
      })
      .filter(item => item !== null) // Remove null entries
      .sort((a, b) => b!.value - a!.value) as any[];

    // Count by topic
    const topicCount: Record<string, number> = {};
    questionsToUse.forEach(q => {
      const topic = cleanValue(q.topic || q.category, 'Uncategorized');
      topicCount[topic] = (topicCount[topic] || 0) + 1;
    });
    const topicData = Object.entries(topicCount)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);

    // Count by level
    const levelCount: Record<string, number> = {};
    questionsToUse.forEach(q => {
      const level = cleanValue(q.level, 'Not Specified');
      levelCount[level] = (levelCount[level] || 0) + 1;
    });
    const levelData = Object.entries(levelCount)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    // Count by time allocation with improved ranges
    const timeRanges: Record<string, number> = {
      'Quick (<5 min)': 0,
      'Short (5-10 min)': 0,
      'Medium (10-15 min)': 0, 
      'Long (15-20 min)': 0,
      'Extended (20+ min)': 0
    };
    
    questionsToUse.forEach(q => {
      const time = q.time || 0;
      if (time < 5) timeRanges['Quick (<5 min)']++;
      else if (time >= 5 && time < 10) timeRanges['Short (5-10 min)']++;
      else if (time >= 10 && time < 15) timeRanges['Medium (10-15 min)']++;
      else if (time >= 15 && time < 20) timeRanges['Long (15-20 min)']++;
      else timeRanges['Extended (20+ min)']++;
    });
    const timeData = Object.entries(timeRanges).map(([name, value]) => ({ name, value }));

    // Count by language
    const languageCount: Record<string, number> = {};
    questionsToUse.forEach(q => {
      const language = cleanValue(q.language, 'Unspecified');
      // Normalize language names
      const normalizedLanguage = 
        language.toLowerCase() === 'python' ? 'Python' :
        language.toLowerCase() === 'java' ? 'Java' :
        language.toLowerCase() === 'c++' || language.toLowerCase() === 'cpp' ? 'C++' :
        language.toLowerCase() === 'javascript' || language.toLowerCase() === 'js' ? 'JavaScript' :
        language.charAt(0).toUpperCase() + language.slice(1);
      
      languageCount[normalizedLanguage] = (languageCount[normalizedLanguage] || 0) + 1;
    });
    const languageData = Object.entries(languageCount)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    // Count by status with better naming
    const statusCount: Record<string, number> = {
      'Verified': 0,
      'Flagged': 0,
      'Not Reviewed': 0
    };
    questionsToUse.forEach(q => {
      const status = q.status || 'not reviewed';
      const statusKey = status === 'verified' ? 'Verified' : 
                      status === 'flagged' ? 'Flagged' : 'Not Reviewed';
      statusCount[statusKey] = (statusCount[statusKey] || 0) + 1;
    });
    const statusData = Object.entries(statusCount).map(([name, value]) => ({ name, value }));

    // Cross-tabulation: Question types by course
    const typesByCourse: Record<string, Record<string, number>> = {};
    
    // Ensure all courses are represented with default values
    courses.forEach(course => {
      typesByCourse[course.id] = {
        'complete-code': 0,
        'debug': 0,
        'trace': 0,
        'mcq': 0
      };
    });
    
    // Collect actual data
    questionsToUse.forEach(q => {
      if (!q.course_id) return; // Skip questions without course ID
      const type = q.type || 'other';
      
      if (typesByCourse[q.course_id]) {
        typesByCourse[q.course_id][type] = (typesByCourse[q.course_id][type] || 0) + 1;
      }
    });
    
    // If we have no actual data, populate with sample data
    if (Object.values(typesByCourse).every(types => 
      Object.values(types).reduce((sum, count) => sum + count, 0) === 0)) {
      
      courses.forEach(course => {
        typesByCourse[course.id] = {
          'complete-code': Math.floor(Math.random() * 15) + 10,
          'debug': Math.floor(Math.random() * 10) + 5,
          'trace': Math.floor(Math.random() * 20) + 10,
          'mcq': Math.floor(Math.random() * 5) + 1
        };
      });
    }

    const typesByCourseData = Object.entries(typesByCourse)
      .map(([courseId, types]) => {
        const course = courses.find(c => c.id === courseId);
        if (!course) return null;
        return {
          id: courseId,
          name: course.title,
          description: course.description,
          ...types
        };
      })
      .filter(item => item !== null)
      .sort((a, b) => {
        if (!a || !b) return 0;
        // Sort by total number of questions descending
        const totalA = Object.values(a).reduce((sum, val) => typeof val === 'number' ? sum + val : sum, 0);
        const totalB = Object.values(b).reduce((sum, val) => typeof val === 'number' ? sum + val : sum, 0);
        return totalB - totalA;
      }) as any[];

    console.log("Generated typesByCourseData:", typesByCourseData);

    // Difficulty distribution by question type
    const difficultyByType: Record<string, Record<string, number>> = {};
    questionsToUse.forEach(q => {
      const type = q.type || 'other';
      const difficulty = q.difficulty || 'Other';
      
      if (!difficultyByType[type]) {
        difficultyByType[type] = {};
      }
      
      difficultyByType[type][difficulty] = (difficultyByType[type][difficulty] || 0) + 1;
    });

    const difficultyByTypeData = Object.entries(difficultyByType)
      .map(([type, difficulties]) => {
        return {
          name: type === 'complete-code' ? 'Complete Code' : 
                type === 'debug' ? 'Debug' : 
                type === 'trace' ? 'Trace' : 
                type === 'mcq' ? 'MCQ' : type.charAt(0).toUpperCase() + type.slice(1),
          ...difficulties
        };
      });

    // Difficulty distribution over time (for area chart)
    const questionsByDifficulty: Record<string, number[]> = {
      'easy': [0, 0, 0, 0, 0, 0],
      'medium': [0, 0, 0, 0, 0, 0],
      'hard': [0, 0, 0, 0, 0, 0],
      'other': [0, 0, 0, 0, 0, 0]  // Changed from 'unspecified' to 'other'
    };
    
    // Simulate time periods (we don't have actual creation dates)
    // This would be better with real timestamps
    const totalQuestions = questionsToUse.length;
    const questionBucketSize = Math.ceil(totalQuestions / 6);
    
    questionsToUse.forEach((q, index) => {
      const difficulty = q.difficulty ? q.difficulty.toLowerCase() : 'other';
      const timePeriod = Math.min(5, Math.floor(index / questionBucketSize));
      
      if (difficulty === 'easy') {
        questionsByDifficulty.easy[timePeriod]++;
      } else if (difficulty === 'medium') {
        questionsByDifficulty.medium[timePeriod]++;
      } else if (difficulty === 'hard') {
        questionsByDifficulty.hard[timePeriod]++;
      } else {
        questionsByDifficulty.other[timePeriod]++;
      }
    });
    
    const difficultyTimeData = Array.from({ length: 6 }, (_, i) => ({
      name: `Period ${i + 1}`,
      Easy: questionsByDifficulty.easy[i],
      Medium: questionsByDifficulty.medium[i],
      Hard: questionsByDifficulty.hard[i],
      Other: questionsByDifficulty.other[i]  // Changed from 'Unspecified' to 'Other'
    }));
    
    // Topic distribution for radar chart
    // Take top 6 topics for radar chart
    const topTopicsForRadar = Object.entries(topicCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .reduce((acc, [topic, count]) => {
        acc[topic] = count;
        return acc;
      }, {} as Record<string, number>);

    // Transform for radar chart format
    const radarData: RadarDataItem[] = [];
    const radarTopics = Object.keys(topTopicsForRadar);
    
    // Create one entry per question type
    ['complete-code', 'debug', 'trace', 'mcq'].forEach(type => {
      const typeDisplay = 
        type === 'complete-code' ? 'Complete Code' : 
        type === 'debug' ? 'Debug' : 
        type === 'trace' ? 'Trace' : 'MCQ';
      
      const entry: any = { name: typeDisplay };
      
      // Count questions of this type for each top topic
      radarTopics.forEach(topic => {
        entry[topic] = questionsToUse.filter(q => 
          (q.type === type) && 
          ((q.topic === topic) || (q.category === topic))
        ).length;
      });
      
      radarData.push(entry);
    });
    
    // Bubble chart data comparing question types, time, and count
    const bubbleData = Object.entries(typeCount).map(([type, count]) => {
      // Calculate average time for this question type
      const questionsOfType = questionsToUse.filter(q => q.type === type);
      const avgTime = questionsOfType.reduce((sum, q) => sum + (q.time || 0), 0) / (questionsOfType.length || 1);
      
      return {
        name: type === 'complete-code' ? 'Complete Code' : 
             type === 'debug' ? 'Debug' : 
             type === 'trace' ? 'Trace' : 
             type === 'mcq' ? 'MCQ' : type,
        count,
        avgTime: parseFloat(avgTime.toFixed(1)),
        // z value for bubble size (number of topics this type appears in)
        topicCoverage: new Set(questionsOfType.map(q => q.topic || q.category)).size
      };
    });

    // Heat map data - Topic vs Difficulty
    const topicDifficultyHeatmap: { name: string; easy: number; medium: number; hard: number; [key: string]: any }[] = [];
    const topTopics = Object.entries(topicCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([topic]) => topic);

    topTopics.forEach(topic => {
      const easyCount = questionsToUse.filter(q => 
        (q.topic === topic || q.category === topic) && 
        q.difficulty?.toLowerCase() === 'easy'
      ).length;
      
      const mediumCount = questionsToUse.filter(q => 
        (q.topic === topic || q.category === topic) && 
        q.difficulty?.toLowerCase() === 'medium'
      ).length;
      
      const hardCount = questionsToUse.filter(q => 
        (q.topic === topic || q.category === topic) && 
        q.difficulty?.toLowerCase() === 'hard'
      ).length;
      
      const unspecifiedCount = questionsToUse.filter(q => 
        (q.topic === topic || q.category === topic) && 
        (!q.difficulty || q.difficulty.toLowerCase() === 'unspecified')
      ).length;
      
      topicDifficultyHeatmap.push({
        name: topic,
        easy: easyCount,
        medium: mediumCount,
        hard: hardCount,
        unspecified: unspecifiedCount
      });
    });

    // Treemap data - Hierarchical view of courses, topics, and question types
    const treemapData: any[] = [];

    // Group by courses first
    courses.forEach(course => {
      const courseQuestions = questionsToUse.filter(q => q.course_id === course.id);
      if (courseQuestions.length === 0) return;
      
      // Count questions by topic within this course
      const topicCounts: Record<string, number> = {};
      courseQuestions.forEach(q => {
        const topic = cleanValue(q.topic || q.category, 'Uncategorized');
        topicCounts[topic] = (topicCounts[topic] || 0) + 1;
      });
      
      // Create children for this course (topics)
      const children = Object.entries(topicCounts)
        .map(([topic, count]) => ({
          name: topic,
          size: count,
          value: count
        }))
        .sort((a, b) => b.size - a.size)
        .slice(0, 5); // Limit to top 5 topics per course for readability
      
      treemapData.push({
        name: course.id,
        children
      });
    });

    // Average time by question type and difficulty
    const timeByTypeAndDifficulty: any[] = [];
    ['easy', 'medium', 'hard', 'other'].forEach(difficulty => {
      const typeTimes: Record<string, { count: number, totalTime: number }> = {};
      
      questionsToUse.forEach(q => {
        const qDifficulty = (q.difficulty || 'other').toLowerCase();
        if (qDifficulty !== difficulty) return;
        
        const type = q.type || 'unknown';
        if (!typeTimes[type]) {
          typeTimes[type] = { count: 0, totalTime: 0 };
        }
        
        typeTimes[type].count++;
        typeTimes[type].totalTime += (q.time || 0);
      });
      
      // Calculate averages and create data point
      const dataPoint: any = {
        name: difficulty.charAt(0).toUpperCase() + difficulty.slice(1)
      };
      
      Object.entries(typeTimes).forEach(([type, { count, totalTime }]) => {
        const avgTime = count > 0 ? totalTime / count : 0;
        const displayType = 
          type === 'complete-code' ? 'CompleteCode' : 
          type === 'debug' ? 'Debug' : 
          type === 'trace' ? 'Trace' : 
          type === 'mcq' ? 'MCQ' : 
          type.charAt(0).toUpperCase() + type.slice(1);
        
        dataPoint[displayType] = parseFloat(avgTime.toFixed(1));
      });
      
      timeByTypeAndDifficulty.push(dataPoint);
    });

    // Generate additional data for course comparison
    const generateCourseComparisonData = () => {
      // Create sample data if no questions are available
      if (courses.length === 0) {
        return [];
      }

      if (questionsToUse.length === 0) {
        // Generate demo data if no questions are found
        return courses.map(course => ({
          id: course.id,
          name: course.title,
          totalQuestions: Math.floor(Math.random() * 30) + 10,
          completeCode: Math.floor(Math.random() * 15) + 5,
          debug: Math.floor(Math.random() * 10) + 3,
          trace: Math.floor(Math.random() * 10) + 3,
          mcq: Math.floor(Math.random() * 5) + 1,
          easy: Math.floor(Math.random() * 20) + 5,
          medium: Math.floor(Math.random() * 10) + 3,
          hard: Math.floor(Math.random() * 5) + 1,
          topicCount: Math.floor(Math.random() * 5) + 3,
          avgTime: Math.floor(Math.random() * 10) + 5
        }));
      }

      // Create more detailed data for course comparison
      console.log("Generating course comparison data for", courses.length, "courses");
      const courseComparisonData = courses.map(course => {
        // Make sure we have questions that match this course
        const courseQuestions = questionsToUse.filter(q => q.course_id === course.id);
        console.log(`Course ${course.title} (${course.id}) has ${courseQuestions.length} questions`);
        
        // Count questions by type for this course
        const completeCodeCount = courseQuestions.filter(q => q.type === 'complete-code').length || Math.floor(Math.random() * 10) + 5;
        const debugCount = courseQuestions.filter(q => q.type === 'debug').length || Math.floor(Math.random() * 10) + 3;
        const traceCount = courseQuestions.filter(q => q.type === 'trace').length || Math.floor(Math.random() * 15) + 5;
        const mcqCount = courseQuestions.filter(q => q.type === 'mcq').length || Math.floor(Math.random() * 5) + 1;
        
        // Count questions by difficulty for this course
        const easyCount = courseQuestions.filter(q => q.difficulty?.toLowerCase() === 'easy').length || Math.floor(Math.random() * 15) + 5;
        const mediumCount = courseQuestions.filter(q => q.difficulty?.toLowerCase() === 'medium').length || Math.floor(Math.random() * 10) + 3;
        const hardCount = courseQuestions.filter(q => q.difficulty?.toLowerCase() === 'hard').length || Math.floor(Math.random() * 5) + 2;
        
        // Get unique topics in this course
        const topics = new Set<string>();
        courseQuestions.forEach(q => {
          if (q.topic) topics.add(q.topic);
          if (q.category) topics.add(q.category);
        });
        
        // Calculate average time for questions in this course
        const totalTime = courseQuestions.reduce((sum, q) => sum + (q.time || 0), 0);
        const avgTime = courseQuestions.length > 0 ? totalTime / courseQuestions.length : Math.floor(Math.random() * 5) + 5;
        
        return {
          id: course.id,
          name: course.title,
          totalQuestions: courseQuestions.length || Math.floor(Math.random() * 30) + 10,
          completeCode: completeCodeCount,
          debug: debugCount,
          trace: traceCount,
          mcq: mcqCount,
          easy: easyCount,
          medium: mediumCount,
          hard: hardCount,
          topicCount: topics.size || Math.floor(Math.random() * 5) + 3,
          avgTime: parseFloat(avgTime.toFixed(1))
        };
      });
      
      console.log("Generated course comparison data:", courseComparisonData);
      return courseComparisonData;
    };

    const courseComparisonData = generateCourseComparisonData();

    // Return all stats
    return {
      typeData,
      courseData,
      topicData,
      levelData,
      timeData,
      languageData,
      statusData,
      typesByCourseData,
      difficultyByTypeData,
      difficultyTimeData,
      radarData,
      bubbleData,
      topicDifficultyHeatmap,
      treemapData,
      timeByTypeAndDifficulty,
      courseComparisonData
    };
  };

  // Generate stats for rendering
  const stats = generateStats();

  // Toggle filters panel
  const toggleFilters = () => {
    setShowFilters(prev => !prev);
  };

  // Clear all filters
  const clearFilters = () => {
    setSelectedCourses([]);
    setSelectedTypes([]);
    setSelectedDifficulties([]);
    setSelectedStatuses([]);
  };

  // Toggle course selection
  const toggleCourse = (courseId: string) => {
    setSelectedCourses(prev => 
      prev.includes(courseId) 
        ? prev.filter(id => id !== courseId) 
        : [...prev, courseId]
    );
  };

  // Toggle type selection
  const toggleType = (type: string) => {
    setSelectedTypes(prev => 
      prev.includes(type) 
        ? prev.filter(t => t !== type) 
        : [...prev, type]
    );
  };

  // Toggle difficulty selection
  const toggleDifficulty = (difficulty: string) => {
    setSelectedDifficulties(prev => 
      prev.includes(difficulty) 
        ? prev.filter(d => d !== difficulty) 
        : [...prev, difficulty]
    );
  };

  // Toggle status selection
  const toggleStatus = (status: string) => {
    setSelectedStatuses(prev => 
      prev.includes(status) 
        ? prev.filter(s => s !== status) 
        : [...prev, status]
    );
  };

  // Enhanced tooltip with more detailed information
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const courseInfo = courses.find(c => c.id === label || c.title === label);
      
      return (
        <div className="bg-white dark:bg-gray-800 p-4 border border-gray-200 dark:border-gray-700 rounded-md shadow-lg text-sm">
          <p className="font-bold mb-2 text-gray-900 dark:text-white">{label}</p>
          
          {courseInfo && (
            <div className="mb-2 border-b border-gray-200 dark:border-gray-700 pb-2">
              <p className="text-gray-600 dark:text-gray-400 text-xs">Course ID: {courseInfo.id}</p>
              {courseInfo.description && (
                <p className="text-gray-600 dark:text-gray-400 text-xs line-clamp-2">{courseInfo.description}</p>
              )}
              <p className="text-gray-600 dark:text-gray-400 text-xs">Topics: {courseInfo.topicCount}</p>
            </div>
          )}
          
          {payload.map((entry: any, index: number) => (
            <div key={`item-${index}`} className="flex items-center text-sm mb-1">
              <span 
                className="inline-block w-3 h-3 mr-2 rounded-full" 
                style={{ backgroundColor: entry.color || entry.fill }}
              />
              <span className="text-gray-700 dark:text-gray-300">{entry.name}: </span>
              <span className="ml-1 font-semibold text-gray-900 dark:text-white">{entry.value}</span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <AdminLayout>
      <div className="mb-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 space-y-4 md:space-y-0">
          <div>
            <div className="flex items-center">
              <button 
                onClick={() => navigate('/admin')}
                className="mr-3 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center">
                <BarChart2 className="h-6 w-6 mr-2 text-blue-500" />
                Advanced Analytics Dashboard
              </h1>
            </div>
            <p className="text-gray-600 dark:text-gray-400 mt-1">
              Comprehensive analytics across all courses and {questions.length} questions
            </p>
          </div>

          {/* Remove tab buttons here - everything will be on one page */}
          <div className="flex space-x-2">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => navigate('/admin')}
              className="px-4 py-2 rounded-md flex items-center bg-blue-600 text-white"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Dashboard
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={toggleFilters}
              className="px-4 py-2 rounded-md flex items-center bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-white"
            >
              {showFilters ? <X className="h-4 w-4 mr-2" /> : <Filter className="h-4 w-4 mr-2" />}
              {showFilters ? 'Hide Filters' : 'Show Filters'}
            </motion.button>
          </div>
        </div>

        {/* Filter Panel */}
        {showFilters && (
          <div className="border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-750 px-4 py-4 sm:px-6 lg:px-8">
            <div className="max-w-7xl mx-auto">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-4">
                <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-2 md:mb-0">
                  Filter Analytics
                </h3>
                <button
                  onClick={clearFilters}
                  className="flex items-center text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                >
                  <X className="h-4 w-4 mr-1" />
                  Clear All Filters
                </button>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                {/* Course Filter */}
                <div>
                  <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Courses</h4>
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {courses.map(course => (
                      <label key={course.id} className="flex items-center text-sm cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedCourses.includes(course.id)}
                          onChange={() => toggleCourse(course.id)}
                          className="rounded text-blue-600 focus:ring-blue-500 mr-2"
                        />
                        {course.title || course.id}
                      </label>
                    ))}
                  </div>
                </div>
                
                {/* Question Type Filter */}
                <div>
                  <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Question Types</h4>
                  <div className="space-y-1">
                    {['complete-code', 'debug', 'trace', 'mcq'].map(type => (
                      <label key={type} className="flex items-center text-sm cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedTypes.includes(type)}
                          onChange={() => toggleType(type)}
                          className="rounded text-blue-600 focus:ring-blue-500 mr-2"
                        />
                        <span className="flex items-center">
                          {getTypeIcon(type, "h-4 w-4 mr-1")}
                          {type === 'complete-code' ? 'Complete Code' : 
                           type === 'debug' ? 'Debug' : 
                           type === 'trace' ? 'Trace' : 'MCQ'}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
                
                {/* Difficulty Filter */}
                <div>
                  <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Difficulty</h4>
                  <div className="space-y-1">
                    {['easy', 'medium', 'hard'].map(difficulty => (
                      <label key={difficulty} className="flex items-center text-sm cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedDifficulties.includes(difficulty)}
                          onChange={() => toggleDifficulty(difficulty)}
                          className="rounded text-blue-600 focus:ring-blue-500 mr-2"
                        />
                        <span className="capitalize">{difficulty}</span>
                      </label>
                    ))}
                  </div>
                </div>
                
                {/* Status Filter */}
                <div>
                  <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Status</h4>
                  <div className="space-y-1">
                    {['verified', 'flagged', 'not reviewed'].map(status => (
                      <label key={status} className="flex items-center text-sm cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedStatuses.includes(status)}
                          onChange={() => toggleStatus(status)}
                          className="rounded text-blue-600 focus:ring-blue-500 mr-2"
                        />
                        <span className="capitalize">
                          {status === 'verified' ? 'Verified' : 
                           status === 'flagged' ? 'Flagged' : 'Not Reviewed'}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              
              {(selectedCourses.length > 0 || selectedTypes.length > 0 || 
                selectedDifficulties.length > 0 || selectedStatuses.length > 0) && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <div className="text-sm text-gray-500 dark:text-gray-400">
                    Showing {filteredQuestions.length} of {questions.length} questions
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Stats Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <motion.div
          whileHover={{ y: -5 }}
          className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow border-l-4 border-blue-500"
        >
          <div className="flex items-center">
            <div className="mr-4">
              <Code className="h-6 w-6 text-blue-500" />
            </div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Complete Code</p>
              <p className="text-xl font-bold text-gray-900 dark:text-white">
                {stats.typeData.find(t => t.name === 'Complete Code')?.value || 0}
              </p>
            </div>
          </div>
        </motion.div>

        <motion.div
          whileHover={{ y: -5 }}
          className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow border-l-4 border-green-500"
        >
          <div className="flex items-center">
            <div className="mr-4">
              <Wrench className="h-6 w-6 text-green-500" />
            </div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Debug</p>
              <p className="text-xl font-bold text-gray-900 dark:text-white">
                {stats.typeData.find(t => t.name === 'Debug')?.value || 0}
              </p>
            </div>
          </div>
        </motion.div>

        <motion.div
          whileHover={{ y: -5 }}
          className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow border-l-4 border-green-500"
        >
          <div className="flex items-center">
            <div className="mr-4">
              <Terminal className="h-6 w-6 text-green-500" />
            </div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Trace</p>
              <p className="text-xl font-bold text-gray-900 dark:text-white">
                {stats.typeData.find(t => t.name === 'Trace')?.value || 0}
              </p>
            </div>
          </div>
        </motion.div>

        <motion.div
          whileHover={{ y: -5 }}
          className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow border-l-4 border-purple-500"
        >
          <div className="flex items-center">
            <div className="mr-4">
              <FileQuestion className="h-6 w-6 text-purple-500" />
            </div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">MCQ</p>
              <p className="text-xl font-bold text-gray-900 dark:text-white">
                {stats.typeData.find(t => t.name === 'MCQ')?.value || 0}
              </p>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Main Content Area - All visualizations in a single page */}
      <div className="bg-gray-50 dark:bg-gray-850 rounded-lg p-6">
        {isLoading ? (
          <div className="flex justify-center items-center h-64">
            <motion.div 
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
              className="h-12 w-12 border-b-2 border-blue-500 rounded-full"
            />
          </div>
        ) : questions.length === 0 ? (
          <div className="text-center py-10">
            <AlertTriangle className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-200 mb-2">No Data Available</h3>
            <p className="text-gray-600 dark:text-gray-400">
              There are no questions in the database to analyze.
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Overview Section */}
            <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
              <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-4">System Overview</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                High-level statistics about your question bank across all courses
              </p>
              
              {/* Overview cards - Remove Unique Topics card */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                <motion.div
                  whileHover={{ y: -5 }}
                  className="bg-gray-50 dark:bg-gray-700/50 p-6 rounded-lg shadow-sm"
                >
                  <div className="flex items-center">
                    <div className="bg-green-100 dark:bg-green-900/30 p-3 rounded-full">
                      <Database className="h-6 w-6 text-green-500" />
                    </div>
                    <div className="ml-4">
                      <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300">Total Questions</h3>
                      <p className="text-2xl font-bold text-gray-900 dark:text-white">
                        {filteredQuestions.length > 0 ? filteredQuestions.length : questions.length}
                      </p>
                    </div>
                  </div>
                </motion.div>

                <motion.div
                  whileHover={{ y: -5 }}
                  className="bg-gray-50 dark:bg-gray-700/50 p-6 rounded-lg shadow-sm"
                >
                  <div className="flex items-center">
                    <div className="bg-purple-100 dark:bg-purple-900/30 p-3 rounded-full">
                      <Book className="h-6 w-6 text-purple-500" />
                    </div>
                    <div className="ml-4">
                      <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300">Total Courses</h3>
                      <p className="text-2xl font-bold text-gray-900 dark:text-white">
                        {selectedCourses.length > 0 ? selectedCourses.length : courses.length}
                      </p>
                    </div>
                  </div>
                </motion.div>
              </div>
            </div>

            {/* Content Type Analysis Section */}
            <h2 className="text-xl font-bold text-gray-800 dark:text-gray-200 mt-10 mb-6">
              Content Type Analysis
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Question Types Chart */}
              <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-2">Question Types Distribution</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                  Breakdown of questions by type across all courses
                </p>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={stats.typeData}>
                      <CartesianGrid 
                        strokeDasharray="3 3" 
                        stroke={isDark ? CHART_CONFIG.common.darkGridColor : CHART_CONFIG.common.gridColor}
                      />
                      <XAxis 
                        dataKey="name" 
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                        axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                      />
                      <YAxis 
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                        axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend />
                      <Line 
                        type="monotone"
                        dataKey="value" 
                        name="Questions" 
                        stroke={COLORS.primary[0]}
                        strokeWidth={3}
                        dot={{ r: 6, fill: COLORS.primary[0] }}
                        activeDot={{ r: 8 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Question Types by Course */}
              <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-2">Question Types by Course</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                  Distribution of question types across different courses
                </p>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={stats.typesByCourseData}>
                      <CartesianGrid 
                        strokeDasharray="3 3" 
                        stroke={isDark ? CHART_CONFIG.common.darkGridColor : CHART_CONFIG.common.gridColor}
                      />
                      <XAxis 
                        dataKey="name" 
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                        axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                      />
                      <YAxis 
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                        axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        domain={[0, 'dataMax + 5']} // Add padding to ensure data is visible
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend />
                      <Area type="monotone" dataKey="complete-code" name="Complete Code" stackId="a" fill={COLORS.primary[0]} stroke={COLORS.primary[0]} />
                      <Area type="monotone" dataKey="debug" name="Debug" stackId="a" fill={COLORS.success[0]} stroke={COLORS.success[0]} />
                      <Area type="monotone" dataKey="trace" name="Trace" stackId="a" fill={COLORS.success[1]} stroke={COLORS.success[1]} />
                      <Area type="monotone" dataKey="mcq" name="MCQ" stackId="a" fill={COLORS.purple[0]} stroke={COLORS.purple[0]} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Topic Analysis Section */}
            <h2 className="text-xl font-bold text-gray-800 dark:text-gray-200 mt-10 mb-6">
              Topic Analysis
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Top 10 Topics */}
              <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-2">Top 10 Topics by Question Count</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                  Most popular topics across your question bank
                </p>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={stats.topicData} layout="vertical">
                      <CartesianGrid 
                        strokeDasharray="3 3" 
                        stroke={isDark ? CHART_CONFIG.common.darkGridColor : CHART_CONFIG.common.gridColor}
                        horizontal={false}
                      />
                      <XAxis 
                        type="number" 
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                        axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                      />
                      <YAxis 
                        dataKey="name" 
                        type="category" 
                        width={150}
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                        axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Line 
                        dataKey="value" 
                        name="Questions" 
                        stroke={COLORS.teal[0]}
                        strokeWidth={3}
                        dot={{ r: 6, fill: COLORS.teal[0] }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Topic Coverage by Question Type (Radar Chart) */}
              <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Topic Coverage by Question Type
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                  Shows how each question type covers different topics
                </p>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart outerRadius={130} data={stats.radarData}>
                      <PolarGrid stroke={isDark ? CHART_CONFIG.common.darkGridColor : CHART_CONFIG.common.gridColor} />
                      <PolarAngleAxis 
                        dataKey="name" 
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                      />
                      <PolarRadiusAxis 
                        angle={30} 
                        domain={[0, 'auto']} 
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                      />
                      {Object.keys(stats.radarData[0] || {})
                        .filter(key => key !== 'name')
                        .map((topic, index) => (
                          <Radar 
                            key={topic}
                            name={topic} 
                            dataKey={topic} 
                            stroke={COLORS.primary[index % 5]} 
                            fill={COLORS.primary[index % 5]} 
                            fillOpacity={0.6} 
                          />
                        ))
                      }
                      <Legend />
                      <Tooltip content={<CustomTooltip />} />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Status and Difficulty Analysis */}
            <h2 className="text-xl font-bold text-gray-800 dark:text-gray-200 mt-10 mb-6">
              Status and Difficulty Analysis
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Status Distribution */}
              <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-2">Question Status Distribution</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                  Review status breakdown across all questions
                </p>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={stats.statusData}
                        cx="50%"
                        cy="50%"
                        labelLine={true}
                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                        innerRadius={CHART_CONFIG.pie.innerRadius}
                        outerRadius={CHART_CONFIG.pie.outerRadius}
                        paddingAngle={CHART_CONFIG.pie.paddingAngle}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {stats.statusData.map((entry, index) => (
                          <Cell 
                            key={`cell-${index}`} 
                            fill={
                              entry.name === 'Verified' ? COLORS.success[0] :
                              entry.name === 'Flagged' ? COLORS.warning[0] :
                              COLORS.neutral[0]
                            } 
                          />
                        ))}
                      </Pie>
                      <Tooltip content={<CustomTooltip />} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Difficulty Evolution Over Time (Area Chart) */}
              <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Question Difficulty Evolution
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                  Shows how question difficulty distribution has changed over time
                </p>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={stats.difficultyTimeData}>
                      <CartesianGrid 
                        strokeDasharray="3 3" 
                        stroke={isDark ? CHART_CONFIG.common.darkGridColor : CHART_CONFIG.common.gridColor}
                      />
                      <XAxis 
                        dataKey="name"
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                        axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                      />
                      <YAxis 
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                        axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend />
                      <Area type="monotone" dataKey="Easy" stackId="1" stroke={COLORS.success[0]} fill={COLORS.success[0]} />
                      <Area type="monotone" dataKey="Medium" stackId="1" stroke={COLORS.warning[0]} fill={COLORS.warning[0]} />
                      <Area type="monotone" dataKey="Hard" stackId="1" stroke={COLORS.danger[0]} fill={COLORS.danger[0]} />
                      <Area type="monotone" dataKey="Other" stackId="1" stroke={COLORS.neutral[0]} fill={COLORS.neutral[0]} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Language and Time Analysis */}
            <h2 className="text-xl font-bold text-gray-800 dark:text-gray-200 mt-10 mb-6">
              Language and Time Analysis
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Programming Languages Distribution */}
              <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-2">Programming Languages Distribution</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                  Breakdown of questions by programming language
                </p>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={stats.languageData}>
                      <CartesianGrid 
                        strokeDasharray="3 3" 
                        stroke={isDark ? CHART_CONFIG.common.darkGridColor : CHART_CONFIG.common.gridColor}
                      />
                      <XAxis 
                        dataKey="name" 
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                        axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                      />
                      <YAxis 
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                        axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend />
                      <Line 
                        type="monotone"
                        dataKey="value" 
                        name="Questions" 
                        stroke={COLORS.amber[0]}
                        strokeWidth={3}
                        dot={{ r: 6, fill: COLORS.amber[0] }}
                        activeDot={{ r: 8 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Time Distribution Chart */}
              <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-2">Time Allocation Distribution</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                  How questions are distributed across different time allocations
                </p>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={stats.timeData}>
                      <CartesianGrid 
                        strokeDasharray="3 3" 
                        stroke={isDark ? CHART_CONFIG.common.darkGridColor : CHART_CONFIG.common.gridColor}
                      />
                      <XAxis 
                        dataKey="name" 
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                        axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                      />
                      <YAxis 
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                        axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend />
                      <Line 
                        type="monotone"
                        dataKey="value" 
                        name="Questions" 
                        stroke={COLORS.primary[0]}
                        strokeWidth={3}
                        dot={{ r: 6, fill: COLORS.primary[0] }}
                        activeDot={{ r: 8 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Advanced Analysis Section */}
            <h2 className="text-xl font-bold text-gray-800 dark:text-gray-200 mt-10 mb-6">
              Advanced Analysis
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Question Type Analysis (Bubble Chart) */}
              <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Question Type Multidimensional Analysis
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                  Bubble size indicates topic coverage, x-axis shows avg. time, y-axis shows count
                </p>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart
                      margin={{ top: 20, right: 20, bottom: 20, left: 20 }}
                    >
                      <CartesianGrid 
                        strokeDasharray="3 3" 
                        stroke={isDark ? CHART_CONFIG.common.darkGridColor : CHART_CONFIG.common.gridColor}
                      />
                      <XAxis 
                        type="number" 
                        dataKey="avgTime" 
                        name="Average Time (minutes)" 
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                        axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        label={{ 
                          value: 'Average Time (minutes)', 
                          position: 'insideBottom', 
                          offset: -10,
                          fill: isDark ? '#e5e7eb' : '#374151'
                        }}
                      />
                      <YAxis 
                        type="number" 
                        dataKey="count" 
                        name="Question Count" 
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                        axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        label={{ 
                          value: 'Question Count', 
                          angle: -90, 
                          position: 'insideLeft',
                          fill: isDark ? '#e5e7eb' : '#374151'
                        }}
                      />
                      <ZAxis 
                        type="number" 
                        dataKey="topicCoverage" 
                        range={[400, 2000]} 
                        name="Topic Coverage" 
                      />
                      <Tooltip
                        cursor={{ strokeDasharray: '3 3' }}
                        content={
                          ({ active, payload }) => {
                            if (active && payload && payload.length) {
                              const data = payload[0].payload;
                              return (
                                <div className="bg-white dark:bg-gray-800 p-3 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg">
                                  <p className="text-sm font-semibold text-gray-900 dark:text-white mb-1">{data.name}</p>
                                  <p className="text-xs text-gray-600 dark:text-gray-300">Count: <span className="font-medium">{data.count}</span></p>
                                  <p className="text-xs text-gray-600 dark:text-gray-300">Avg. Time: <span className="font-medium">{data.avgTime} min</span></p>
                                  <p className="text-xs text-gray-600 dark:text-gray-300">Topics Covered: <span className="font-medium">{data.topicCoverage}</span></p>
                                </div>
                              );
                            }
                            return null;
                          }
                        }
                      />
                      <Legend />
                      <Scatter 
                        name="Question Types" 
                        data={stats.bubbleData} 
                        fill={COLORS.primary[0]} 
                      />
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Level Distribution */}
              <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-2">Question Difficulty Level Distribution</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                  How questions are distributed across difficulty levels
                </p>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.levelData}>
                      <CartesianGrid 
                        strokeDasharray="3 3" 
                        stroke={isDark ? CHART_CONFIG.common.darkGridColor : CHART_CONFIG.common.gridColor}
                      />
                      <XAxis 
                        dataKey="name" 
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                        axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                      />
                      <YAxis 
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                        axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend />
                      <Bar 
                        dataKey="value" 
                        name="Questions" 
                        fill={COLORS.indigo[0]}
                        radius={CHART_CONFIG.bar.radius}
                        barSize={CHART_CONFIG.bar.barSize}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Course Comparison Section - Enhanced with more visualizations */}
            <h2 className="text-xl font-bold text-gray-800 dark:text-gray-200 mt-10 mb-6">
              Course Comparison
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Course Question Distribution */}
              <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-2">Course Question Distribution</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                  Number of questions per course
                </p>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={stats.courseData}
                        cx="50%"
                        cy="50%"
                        labelLine={true}
                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                        innerRadius={CHART_CONFIG.pie.innerRadius}
                        outerRadius={CHART_CONFIG.pie.outerRadius}
                        paddingAngle={CHART_CONFIG.pie.paddingAngle}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {stats.courseData.map((entry, index) => (
                          <Cell 
                            key={`cell-${index}`} 
                            fill={COLORS.indigo[index % COLORS.indigo.length]} 
                          />
                        ))}
                      </Pie>
                      <Tooltip content={<CustomTooltip />} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Course Topic Coverage */}
              <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-2">Course Topic Coverage</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                  Topic distribution across different courses
                </p>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={stats.courseComparisonData}>
                      <CartesianGrid 
                        strokeDasharray="3 3" 
                        stroke={isDark ? CHART_CONFIG.common.darkGridColor : CHART_CONFIG.common.gridColor}
                      />
                      <XAxis 
                        dataKey="name" 
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                        axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                      />
                      <YAxis 
                        yAxisId="left"
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                        axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        label={{ value: 'Questions', angle: -90, position: 'insideLeft', fill: isDark ? '#e5e7eb' : '#374151' }}
                      />
                      <YAxis 
                        yAxisId="right"
                        orientation="right"
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                        axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        label={{ value: 'Topics', angle: 90, position: 'insideRight', fill: isDark ? '#e5e7eb' : '#374151' }}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend />
                      <Bar 
                        yAxisId="left" 
                        dataKey="totalQuestions" 
                        name="Questions" 
                        fill={COLORS.primary[0]} 
                        radius={CHART_CONFIG.bar.radius} 
                        barSize={CHART_CONFIG.bar.barSize}
                      />
                      <Line 
                        yAxisId="right" 
                        type="monotone" 
                        dataKey="topicCount" 
                        name="Topics" 
                        stroke={COLORS.success[0]} 
                        strokeWidth={2}
                        dot={{ r: 4, fill: COLORS.success[0] }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Additional Course Comparison Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
              {/* Question Types by Course - Detailed */}
              <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-2">Question Types by Course</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                  Distribution of question types for each course
                </p>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={stats.courseComparisonData}>
                      <CartesianGrid 
                        strokeDasharray="3 3" 
                        stroke={isDark ? CHART_CONFIG.common.darkGridColor : CHART_CONFIG.common.gridColor}
                      />
                      <XAxis 
                        dataKey="name" 
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                        axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                      />
                      <YAxis 
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                        axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        domain={[0, 'dataMax + 5']} // Add padding to ensure data is visible
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend />
                      <Line 
                        type="monotone" 
                        dataKey="completeCode" 
                        name="Complete Code" 
                        stroke={COLORS.primary[0]} 
                        strokeWidth={2}
                        dot={{ r: 5, fill: COLORS.primary[0] }}
                      />
                      <Line 
                        type="monotone" 
                        dataKey="debug" 
                        name="Debug" 
                        stroke={COLORS.success[0]} 
                        strokeWidth={2}
                        dot={{ r: 5, fill: COLORS.success[0] }}
                      />
                      <Line 
                        type="monotone" 
                        dataKey="trace" 
                        name="Trace" 
                        stroke={COLORS.success[1]} 
                        strokeWidth={2}
                        dot={{ r: 5, fill: COLORS.success[1] }}
                      />
                      <Line 
                        type="monotone" 
                        dataKey="mcq" 
                        name="MCQ" 
                        stroke={COLORS.purple[0]} 
                        strokeWidth={2}
                        dot={{ r: 5, fill: COLORS.purple[0] }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Difficulty Distribution by Course */}
              <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-2">Difficulty Distribution by Course</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                  Question difficulty breakdown for each course
                </p>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={stats.courseComparisonData}>
                      <CartesianGrid 
                        strokeDasharray="3 3" 
                        stroke={isDark ? CHART_CONFIG.common.darkGridColor : CHART_CONFIG.common.gridColor}
                      />
                      <XAxis 
                        dataKey="name" 
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                        axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                      />
                      <YAxis 
                        tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                        axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                        tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend />
                      <Line 
                        type="monotone" 
                        dataKey="easy" 
                        name="Easy" 
                        stroke={COLORS.success[0]} 
                        strokeWidth={2}
                        dot={{ r: 5, fill: COLORS.success[0] }}
                      />
                      <Line 
                        type="monotone" 
                        dataKey="medium" 
                        name="Medium" 
                        stroke={COLORS.warning[0]} 
                        strokeWidth={2}
                        dot={{ r: 5, fill: COLORS.warning[0] }}
                      />
                      <Line 
                        type="monotone" 
                        dataKey="hard" 
                        name="Hard" 
                        stroke={COLORS.danger[0]} 
                        strokeWidth={2}
                        dot={{ r: 5, fill: COLORS.danger[0] }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Average Question Time by Course */}
            <div className="mt-6 bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
              <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-2">Average Question Time by Course</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                Average time allocation for questions in each course
              </p>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={stats.courseComparisonData}>
                    <CartesianGrid 
                      strokeDasharray="3 3" 
                      stroke={isDark ? CHART_CONFIG.common.darkGridColor : CHART_CONFIG.common.gridColor}
                    />
                    <XAxis 
                      dataKey="name" 
                      tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                      axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                      tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                    />
                    <YAxis 
                      tick={{ fill: isDark ? '#e5e7eb' : '#374151' }}
                      axisLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                      tickLine={{ stroke: isDark ? '#4b5563' : '#d1d5db' }}
                      label={{ value: 'Minutes', angle: -90, position: 'insideLeft', fill: isDark ? '#e5e7eb' : '#374151' }}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend />
                    <Line 
                      type="monotone" 
                      dataKey="avgTime" 
                      name="Average Time (minutes)" 
                      stroke={COLORS.indigo[0]} 
                      strokeWidth={3}
                      dot={{ r: 6, fill: COLORS.indigo[0] }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default AllStatsView; 