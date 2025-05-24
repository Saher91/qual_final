import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronUp, BookOpen, CheckCircle, XCircle, Info, Clock, Award, Flame, Code, Play, Send, Terminal, Languages, BarChart2 } from 'lucide-react';

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
} from 'recharts';

import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { studentServices } from '../services/api';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { solarizedlight } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { dracula } from 'react-syntax-highlighter/dist/esm/styles/prism';

// Add SUPPORTED_LANGUAGES at the top
const SUPPORTED_LANGUAGES = ['python', 'java', 'cpp', 'c'];

interface MarkdownRendererProps {
  content: string;
  language?: string;
  fontSize?: 'small' | 'medium' | 'large';
  isCodeBlock?: boolean;
  allowCopy?: boolean;
  className?: string;
}

const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, language = 'python', fontSize = 'medium', isCodeBlock = false, allowCopy = false, className }) => {
  if (!content) return null;

  const fontSizeClass = fontSize === 'small' ? 'text-sm' : fontSize === 'large' ? 'text-lg' : 'text-base';

  const getSyntaxHighlighterStyle = () => {
    const isDarkMode = document.body.classList.contains('dark');
    return isDarkMode ? dracula : solarizedlight;
  };

  const components = {
    code: ({ node, inline, className: codeClassName, children, ...props }: any) => {
      const match = /language-(\w+)/.exec(codeClassName || '');
      const codeContent = String(children).replace(/\n$/, '');

      if (!inline && match) {
        return (
           <SyntaxHighlighter
             style={getSyntaxHighlighterStyle()}
             language={match[1]}
             PreTag="pre"
             {...props}
             className={`!bg-gray-100 dark:!bg-gray-800 !p-4 !rounded-lg !overflow-x-auto ${allowCopy ? 'data-[allow-copy=true]' : ''}`}
             data-allow-copy={allowCopy ? "true" : undefined}
           >
             {codeContent}
           </SyntaxHighlighter>
        );
      }

      return (
        <code className={`bg-gray-200 dark:bg-gray-700 px-1 py-0.5 rounded ${fontSizeClass}`} {...props}>
          {codeContent}
        </code>
      );
    },
    strong: ({node, children, ...props}: any) => {
        return (
            <strong className="font-bold text-gray-900 dark:text-white" {...props}>
                {children}
            </strong>
        );
    },
    em: ({node, children, ...props}: any) => {
        return (
            <em className="italic text-gray-800 dark:text-gray-300" {...props}>
                {children}
            </em>
        );
    },
  };

  const markdownContent = isCodeBlock ? `\`\`\`${language}\n${content}\n\`\`\`` : content;

  const containerClasses = `prose dark:prose-invert max-w-none ${fontSizeClass} ${className || ''}`;

  if (isCodeBlock) {
       const codeContent = String(content).replace(/\n$/, '');
        return (
             <SyntaxHighlighter
                style={getSyntaxHighlighterStyle()}
                language={language}
                PreTag="pre"
                className={`!bg-gray-100 dark:!bg-gray-800 !p-4 !rounded-lg !overflow-x-auto font-mono text-sm ${allowCopy ? 'data-[allow-copy=true]' : ''} ${className || ''}`}
                 data-allow-copy={allowCopy ? "true" : undefined}
             >
               {codeContent}
             </SyntaxHighlighter>
        );
  }

  return (
    <div className={containerClasses} data-allow-copy={allowCopy ? "true" : undefined}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={components}
      >
        {markdownContent}
      </ReactMarkdown>
    </div>
  );
};

const cleanString = (str: string): string => {
  if (!str) return '';
  let cleaned = str.replace(/[\u2190-\u21FF\u2500-\u257F\u2000-\u206F]/g, ' ');
  cleaned = cleaned.replace(/→/g, ' ');
  cleaned = cleaned.replace(/->/g, ' ');
  cleaned = cleaned.replace(/[\u00A0\u202F\u200B]/g, ' ');
  cleaned = cleaned.replace(/\s+["'"`´]\s+/g, ' ');
  cleaned = cleaned.split('\n').map(line => line.trim()).join('\n').trim();
  return cleaned;
};

interface BaseQuestion {
  id: number;
  category: string;
  question: string;
  language?: string;
  course_id?: string;
}

interface CompleteCodeQuestion extends BaseQuestion {
  type: 'complete-code';
  completeCodeTask: string;
  completeCodeSolution: string;
}

interface TraceQuestion extends BaseQuestion {
  type: 'trace';
  traceFindOutputTask: string;
  traceFindOutputSolution: string;
}

interface DebugQuestion extends BaseQuestion {
  type: 'debug';
  debugCorrectTask: string;
  debugCorrectSolution: string;
}

interface MCQQuestion extends BaseQuestion {
  type: 'mcq';
  options?: string[];
  answer: string;
}

type AnyQuestion = CompleteCodeQuestion | TraceQuestion | DebugQuestion | MCQQuestion;

interface CodeEvaluationResult {
  status: 'success' | 'failed' | 'error' | 'compilation_error' | 'runtime_error' | 'running' | 'submitting';
  isCorrect?: boolean;
  output?: string;
  error?: string;
  testResults?: {
    test_number?: number;
    input: string;
    expected: string;
    actual: string;
    error?: string;
    passed: boolean;
    execution_time?: string;
  }[];
  summary?: string;
  phases?: { name: string; status: 'success' | 'error' | 'skipped' | 'running'; message: string }[];
  currentTestCase?: number;
  totalTestCases?: number;
  progressPhase?: 'compiling' | 'running' | 'finalizing' | 'complete';
}

type CompilerResultState = CodeEvaluationResult | undefined;

const callBackendExecute = async (
  mode: 'run' | 'submit',
  questionId: number,
  code: string,
  language: string,
  input?: string
): Promise<CodeEvaluationResult> => {
  const cleanedInput = input ? cleanString(input) : '';
  console.log(`Calling backend /api/execute-code (${mode}) for QID: ${questionId}, Lang: ${language}...`);
  try {
    const result = await studentServices.executeCode(mode, questionId, code, language, cleanedInput);
    if (!result || typeof result.status !== 'string') {
      console.error("Backend returned unexpected data structure:", result);
      return { status: 'error', error: 'Backend returned invalid response format.' };
    }
    return result;
  } catch (error: any) {
    console.error(`Network or server error during /api/execute-code (${mode}) for Q${questionId}:`, error);
    return { status: 'error', error: `Network or server error: ${error.message || error}` };
  }
};

const TOTAL_TIME_SECONDS = 80 * 60;

const DISPLAY_CATEGORY_ORDER = [
  "Introduction to Programming",
  "Variables, Expressions, and Statements",
  "Conditional Execution",
  "Iterations",
  "Lists",
  "Strings",
  "Case Studies",
  "Functions",
  "Files",
  "Data Collections",
];

const DISPLAY_TYPE_ORDER: AnyQuestion['type'][] = ['complete-code', 'trace', 'debug', 'mcq'];

const COURSE_CODE = "CSCI 102";

const getQuestionTypeDisplayName = (type: AnyQuestion['type'] | string): string => {
  switch (type) {
    case 'complete-code': return 'Complete Code';
    case 'trace': return 'Trace and Find Output';
    case 'debug': return 'Debug and Correct';
    case 'mcq': return 'Multiple Choice';
    default: return 'Unknown Type';
  }
};

const TopicAnalysisChart = React.memo(({ data, chartType }: { data: any[]; chartType: 'bar' | 'radar' }) => {
  if (!data || data.length === 0) {
    return <p className="text-gray-600 dark:text-gray-400 italic">No data available to display.</p>;
  }
  const maxCount = Math.max(1, ...data.map(d => Math.max(d.Correct || 0, d.Incorrect || 0, d.Unanswered || 0)));

  return (
     <ResponsiveContainer width="100%" height={chartType === 'bar' ? 300 : 300}>
       {chartType === 'bar' ? (
         <BarChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
           <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" className="dark:stroke-gray-600" />
           <XAxis dataKey="topic" angle={-30} textAnchor="end" interval={0} height={120} stroke="#333" className="dark:stroke-gray-300 text-xs" />
           <YAxis allowDecimals={false} domain={[0, maxCount]} stroke="#333" className="dark:stroke-gray-300" />
           <Tooltip cursor={{ fill: 'rgba(0,0,0,0.1)' }} contentStyle={{ backgroundColor: '#fff', border: '1px solid #ccc', color: '#333' }} itemStyle={{ color: '#333' }} />
           <Legend />
           <Bar dataKey="Correct" stackId="a" fill="#10B981" name="Correct" />
           <Bar dataKey="Incorrect" stackId="a" fill="#EF4444" name="Incorrect" />
           <Bar dataKey="Unanswered" stackId="a" fill="#9CA3AF" name="Unanswered" />
         </BarChart>
       ) : (
         <RadarChart cx="50%" cy="50%" outerRadius="80%" data={data}>
            <PolarGrid stroke="#e0e0e0" className="dark:stroke-gray-600" />
            <PolarAngleAxis dataKey="topic" stroke="#333" className="dark:stroke-gray-300 text-xs" />
            <PolarRadiusAxis angle={90} domain={[0, maxCount]} stroke="#333" className="dark:stroke-gray-300" axisLine={false} tickCount={maxCount + 1} />
            <Radar name="Correct" dataKey="Correct" stroke="#10B981" fill="#10B981" fillOpacity={0.6} />
            <Radar name="Incorrect" dataKey="Incorrect" stroke="#EF4444" fill="#EF4444" fillOpacity={0.6} />
            <Radar name="Unanswered" dataKey="Unanswered" stroke="#9CA3AF" fill="#9CA3AF" fillOpacity={0.6} />
            <Tooltip contentStyle={{ backgroundColor: '#fff', border: '1px solid #ccc', color: '#333' }} itemStyle={{ color: '#333' }} />
            <Legend />
         </RadarChart>
       )}
     </ResponsiveContainer>
   );
});

const QuestionTypeAnalysisChart = React.memo(({ data }: { data: any[] }) => {
   if (!data || data.length === 0) {
     return <p className="text-gray-600 dark:text-gray-400 italic">No data available to display.</p>;
   }
   const maxCount = Math.max(1, ...data.map(d => Math.max(d.Correct || 0, d.Incorrect || 0, d.Unanswered || 0)));

   return (
     <ResponsiveContainer width="100%" height={300}>
       <BarChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
         <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" className="dark:stroke-gray-600" />
         <XAxis dataKey="type" angle={-30} textAnchor="end" interval={0} height={100} stroke="#333" className="dark:stroke-gray-300 text-xs" />
         <YAxis allowDecimals={false} domain={[0, maxCount]} stroke="#333" className="dark:stroke-gray-300" />
         <Tooltip cursor={{ fill: 'rgba(0,0,0,0.1)' }} contentStyle={{ backgroundColor: '#fff', border: '1px solid #ccc', color: '#333' }} itemStyle={{ color: '#333' }} />
         <Legend />
         <Bar dataKey="Correct" stackId="b" fill="#10B981" name="Correct" />
         <Bar dataKey="Incorrect" stackId="b" fill="#EF4444" name="Incorrect" />
         <Bar dataKey="Unanswered" stackId="b" fill="#9CA3AF" name="Unanswered" />
       </BarChart>
     </ResponsiveContainer>
   );
 });

const ExecutionPhases = React.memo(({ phases }: { phases?: CodeEvaluationResult['phases'] }) => {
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
              {phase.status === 'success' ? (<CheckCircle className="w-4 h-4 text-green-500 mr-2" />) : phase.status === 'error' ? (<XCircle className="w-4 h-4 text-red-500 mr-2" />) : phase.status === 'skipped' ? (<Info className="w-4 h-4 text-gray-500 mr-2" />) : (<Clock className="w-4 h-4 text-blue-500 mr-2" />)}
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
});

const TestResultsDisplay = React.memo(({ results }: { results: CodeEvaluationResult | undefined }) => {
  if (!results) {
    return null;
  }
  const cleanOutputStrings = (results: CodeEvaluationResult): CodeEvaluationResult => {
    const cleaned = { ...results };
    if (cleaned.output) {
      cleaned.output = cleaned.output.replace(/[\u2190-\u21FF\u2500-\u257F\u2000-\u206F]/g, ' ').trim();
    }
    if (cleaned.testResults && cleaned.testResults.length > 0) {
      cleaned.testResults = cleaned.testResults.map(test => ({
        ...test,
        input: test.input ? test.input.replace(/[\u2190-\u21FF\u2500-\u257F\u2000-\u206F]/g, ' ').trim() : test.input,
        expected: test.expected ? test.expected.replace(/[\u2190-\u21FF\u2500-\u257F\u2000-\u206F]/g, ' ').trim() : test.expected,
        actual: test.actual ? test.actual.replace(/[\u2190-\u21FF\u2500-\u257F\u2000-\u206F]/g, ' ').trim() : test.actual,
      }));
    }
    return cleaned;
  };
  const cleanedResults = cleanOutputStrings(results);

  if (cleanedResults.status === 'compilation_error' || cleanedResults.status === 'runtime_error' || cleanedResults.status === 'error') {
      return (
           <div className="mt-4 p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border-2 border-red-300 dark:border-red-700">
               <h4 className="font-medium text-red-700 dark:text-red-300 mb-2 flex items-center">
                 <XCircle className="w-5 h-5 mr-2" /> {cleanedResults.status.replace('_', ' ').toUpperCase()}:
               </h4>
               <pre data-allow-copy="true" className="whitespace-pre-wrap bg-white dark:bg-gray-800 p-3 rounded border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300 overflow-auto max-h-40">{cleanedResults.error || 'Unknown Error'}</pre>
               {cleanedResults.phases && <ExecutionPhases phases={cleanedResults.phases} />}
           </div>
      );
  }
  if (cleanedResults.testResults && cleanedResults.testResults.length > 0) {
    return (
      <div className="mt-4 space-y-4">
        <div className={`p-4 rounded-lg font-medium text-lg ${cleanedResults.isCorrect ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-200' : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-200'}`}>
          {cleanedResults.summary || (cleanedResults.isCorrect ? 'All test cases passed!' : 'Some test cases failed.')}
        </div>
        {cleanedResults.phases && <ExecutionPhases phases={cleanedResults.phases} />}
        {cleanedResults.testResults.map((test: any, index: number) => (
          <div key={index} className={`p-4 rounded-lg border ${test.passed ? 'border-green-200 bg-green-50 dark:bg-green-900/20 dark:border-green-800' : 'border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-800'}`}>
            <div className="flex items-center justify-between">
              <h4 className="font-medium flex items-center">
                {test.passed ? (<CheckCircle className="w-5 h-5 text-green-500 mr-2" />) : (<XCircle className="w-5 h-5 text-red-500 mr-2" />)}
                Test Case {test.test_number || index + 1}
              </h4>
              <span className={`px-2 py-1 rounded text-sm font-medium ${test.passed ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100' : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100'}`}>
                {test.passed ? 'Passed' : 'Failed'}
              </span>
            </div>
            <div className="mt-2 space-y-2 text-sm">
              <div><span className="font-medium">Input:</span><pre data-allow-copy="true" className="mt-1 bg-gray-100 dark:bg-gray-800 p-2 rounded text-sm overflow-x-auto whitespace-pre-wrap">{test.input || "Empty input"}</pre></div>
              <div><span className="font-medium">Expected Output:</span><pre data-allow-copy="true" className="mt-1 bg-gray-100 dark:bg-gray-800 p-2 rounded text-sm overflow-x-auto whitespace-pre-wrap">{test.expected || "Empty expected"}</pre></div>
              <div><span className="font-medium">Your Output:</span><pre data-allow-copy="true" className="mt-1 bg-gray-100 dark:bg-gray-800 p-2 rounded text-sm overflow-x-auto whitespace-pre-wrap">{(test.actual === 'Code compiled successfully.' || test.actual === 'Code compiled successfully') ? '' : (test.actual || test.output || 'No output')}</pre></div>
              {test.error && (<div><span className="font-medium text-red-600 dark:text-red-400">Error:</span><pre data-allow-copy="true" className="mt-1 bg-red-50 dark:bg-red-900/20 p-2 rounded text-sm overflow-x-auto text-red-800 dark:text-red-200 whitespace-pre-wrap">{test.error}</pre></div>)}
              {!test.passed && (test.actual || test.expected) && (<div className="mt-2 p-2 bg-gray-100 dark:bg-gray-800 rounded"><span className="font-medium">Difference:</span><div className="flex flex-col sm:flex-row gap-2 text-xs mt-1"><div className="flex-1 p-2 bg-red-100 dark:bg-red-900/20 rounded"><div className="font-medium text-red-600 dark:text-red-400">Your Output:</div><pre data-allow-copy="true" className="whitespace-pre-wrap break-all">{(test.actual === 'Code compiled successfully.' || test.actual === 'Code compiled successfully') ? '' : (test.actual?.replace(/\n/g, '\\n') || 'Empty')}</pre></div><div className="flex-1 p-2 bg-green-100 dark:bg-green-900/20 rounded"><div className="font-medium text-green-600 dark:text-green-400">Expected Output:</div><pre data-allow-copy="true" className="whitespace-pre-wrap break-all">{test.expected?.replace(/\n/g, '\\n') || 'Empty'}</pre></div></div></div>)}
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (cleanedResults.output) {
       return (
           <div className="mt-4 p-4 bg-gray-50 dark:bg-gray-900 rounded-lg border border-gray-300 dark:border-gray-700">
               <h4 className="font-medium text-gray-900 dark:text-white mb-2">Output:</h4>
        <pre data-allow-copy="true" className="whitespace-pre-wrap bg-white dark:bg-gray-800 p-3 rounded border border-gray-200 dark:border-gray-700 text-sm overflow-auto max-h-96">{cleanedResults.output}</pre>
           </div>
       );
  }
  if (cleanedResults.phases && cleanedResults.phases.length > 0) {
    return (<div className="mt-4"><ExecutionPhases phases={cleanedResults.phases} /></div>);
  }
  return <div className="text-gray-500">No detailed results or output available</div>;
});

const cleanStudentCode = (code: string): string => {
  let cleanedCode = code.trim();
  const importLines: string[] = [];
  const codeLines = cleanedCode.split('\n');
  const remainingLines: string[] = [];

  codeLines.forEach(line => {
    const trimmedLine = line.trim();
    if (trimmedLine.startsWith('import ') || trimmedLine.startsWith('from ')) {
      importLines.push(line);
    } else {
      remainingLines.push(line);
    }
  });

  const uniqueImportLines = Array.from(new Set(importLines));
  cleanedCode = [...uniqueImportLines, '', ...remainingLines].join('\n');
  cleanedCode = cleanedCode.trim();

  return cleanedCode;
};

const reportStudentActivity = async (
  questionId: number,
  questionType: string,
  solution: string,
  solved: boolean,
  questionData: AnyQuestion
) => {
  try {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const studentId = user.id;
    if (!studentId) {
      console.error('Cannot report activity: No student ID found');
      return;
    }
    let problemText = questionData.question.substring(0, 100);
    const reportData = {
      student_id: studentId,
      problem_id: questionId,
      problem_title: problemText,
      course: COURSE_CODE,
      topic: questionData.category,
      question_type: questionType,
      solution: solution,
      solved: solved,
      language: (questionData as any).language || 'N/A',
      raw_question_data: JSON.stringify(questionData),
    };
    console.log('Reporting student activity:', reportData);
    const result = await studentServices.saveReport(reportData);
    if (result.status === 'success') {
      console.log('Activity report success:', result.message);
    } else {
      console.warn('Activity report warning:', result.message);
    }
  } catch (error) {
    console.error('Error reporting student activity:', error);
  }
};

const ExamTest = () => {
  const { isAuthenticated } = useAuth();
  const [currentTestQuestions, setCurrentTestQuestions] = useState<AnyQuestion[]>([]);
  const [totalTestQuestions, setTotalTestQuestions] = useState(0);
  const [categoryOrder, setCategoryOrder] = useState<string[]>([]);

  const [userTextAnswers, setUserTextAnswers] = useState<{ [key: number]: string }>({});
  const [userCode, setUserCode] = useState<{ [key: number]: string }>({});
  const [compilerResults, setCompilerResults] = useState<{ [key: number]: CompilerResultState }>({});
  const [answeredQuestions, setAnsweredQuestions] = useState<Set<number>>(new Set());

  const [timeLeft, setTimeLeft] = useState(0);
  const [isTestActive, setIsTestActive] = useState(false);
  const [testFinished, setTestFinished] = useState(false);
  const [showExamAnalysis, setShowExamAnalysis] = useState(false);

  const [topicAnalysisData, setTopicAnalysisData] = useState<Array<{ topic: string; Correct: number; Incorrect: number; Unanswered: number; }>>([]);
  const [questionTypeAnalysisData, setQuestionTypeAnalysisData] = useState<Array<{ type: string; Correct: number; Incorrect: number; Unanswered: number; }>>([]);

  const [testGenerationError, setTestGenerationError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const navigate = useNavigate();

  const [showExplanations, setShowExplanations] = useState<{ [key: number]: boolean }>({});
  const [selectedLanguages, setSelectedLanguages] = useState<{ [key: number]: string }>({});
  const [openDropdowns, setOpenDropdowns] = useState<{ [key: number]: boolean }>({});
  const [isRunningCode, setIsRunningCode] = useState<{ [key: number]: boolean }>({});
  const [isSubmittingCode, setIsSubmittingCode] = useState<{ [key: number]: boolean }>({});

  const calculateExamAnalysis = useCallback(() => {
    const topicAnalysis: { [topic: string]: { Correct: number; Incorrect: number; Unanswered: number } } = {};
    const typeAnalysis: { [type: string]: { Correct: number; Incorrect: number; Unanswered: number } } = {};

    DISPLAY_TYPE_ORDER.forEach(typeKey => {
      typeAnalysis[typeKey] = { Correct: 0, Incorrect: 0, Unanswered: 0 };
    });

    const uniqueTopics = new Set<string>();

    currentTestQuestions.forEach(question => {
      const topic = question.category || 'Unknown Topic';
      const type = question.type;
      uniqueTopics.add(topic);

      if (!topicAnalysis[topic]) {
        topicAnalysis[topic] = { Correct: 0, Incorrect: 0, Unanswered: 0 };
      }
      if (!typeAnalysis[type]) {
        typeAnalysis[type] = { Correct: 0, Incorrect: 0, Unanswered: 0 };
      }

      const isAnswered = answeredQuestions.has(question.id);
      const result = compilerResults[question.id];

      if (!isAnswered) {
        topicAnalysis[topic].Unanswered++;
        typeAnalysis[type].Unanswered++;
      } else {
        let isCorrect = false;
        isCorrect = result?.status !== 'error' && result?.isCorrect === true;

        if (isCorrect) {
          topicAnalysis[topic].Correct++;
          typeAnalysis[type].Correct++;
        } else {
          topicAnalysis[topic].Incorrect++;
          typeAnalysis[type].Incorrect++;
        }
      }
    });

    const sortedTopics = Array.from(uniqueTopics).sort((a, b) => {
       const orderA = DISPLAY_CATEGORY_ORDER.indexOf(a);
       const orderB = DISPLAY_CATEGORY_ORDER.indexOf(b);
       if (orderA === -1 && orderB === -1) return a.localeCompare(b);
       if (orderA === -1) return 1;
       if (orderB === -1) return -1;
       return orderA - orderB;
    });

    const formattedTopicData = sortedTopics
      .filter(topic => topicAnalysis[topic])
      .map(topic => ({
        topic: topic,
        Correct: topicAnalysis[topic].Correct || 0,
        Incorrect: topicAnalysis[topic].Incorrect || 0,
        Unanswered: topicAnalysis[topic].Unanswered || 0,
      }));
    setTopicAnalysisData(formattedTopicData);

    const formattedTypeData = DISPLAY_TYPE_ORDER
      .map(typeKey => ({
        type: getQuestionTypeDisplayName(typeKey),
        Correct: typeAnalysis[typeKey]?.Correct || 0,
        Incorrect: typeAnalysis[typeKey]?.Incorrect || 0,
        Unanswered: typeAnalysis[typeKey]?.Unanswered || 0,
      }))
      .filter(data => data.Correct > 0 || data.Incorrect > 0 || data.Unanswered > 0);

    setQuestionTypeAnalysisData(formattedTypeData);
  }, [currentTestQuestions, answeredQuestions, compilerResults]);

  const finishTestSession = useCallback((timeout: boolean = false) => {
    setIsTestActive(false);
    setTestFinished(true);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    calculateExamAnalysis();
    const allExplanationsVisible: { [key: number]: boolean } = {};
     currentTestQuestions.forEach(q => {
       const hasResult = compilerResults[q.id] !== undefined || (q.type === 'mcq' && answeredQuestions.has(q.id));
       if (answeredQuestions.has(q.id) || hasResult) {
         allExplanationsVisible[q.id] = true;
       } else {
         allExplanationsVisible[q.id] = false;
       }
     });
    setShowExplanations(allExplanationsVisible);
  }, [calculateExamAnalysis, currentTestQuestions, answeredQuestions, compilerResults]);

  const handleFinalExamSubmit = () => {
    if (!isTestActive || testFinished) return;
    finishTestSession(false);
    setShowExamAnalysis(true);
    toast.success('Test submitted! Review your analysis below.', { icon: '🎉', duration: 5000 });
  };

  const fetchExam = async () => {
    setIsLoading(true);
    setTestGenerationError(null);
    try {
      const url = `http://localhost:5001/api/generate-test?courseId=${encodeURIComponent(COURSE_CODE)}`;
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        }
      });
      if (!response.ok) {
        let errorText = `Failed to fetch exam: HTTP status ${response.status}.`;
        try {
          const errorData = await response.json();
          errorText = errorData.message || errorData.error || errorText;
        } catch (jsonError) {
          console.error("Error parsing error response:", jsonError);
        }
        setTestGenerationError(errorText);
        setIsLoading(false);
        setIsTestActive(false);
        setTestFinished(true);
        return;
      }
      const data = await response.json();
      if (!data.questions || data.questions.length === 0) {
          setTestGenerationError("Backend generated an empty test. Please check question availability for this course.");
          setIsLoading(false);
          setIsTestActive(false);
          setTestFinished(true);
          return;
      }
      setCurrentTestQuestions(data.questions);
      setTotalTestQuestions(data.questions.length);
      const initialUserCode: { [key: number]: string } = {};
      const initialSelectedLanguages: { [key: number]: string } = {};
      const initialUserTextAnswers: { [key: number]: string } = {};
      data.questions.forEach((q: AnyQuestion) => {
           if (q.type === 'complete-code' || q.type === 'debug') {
               initialUserCode[q.id] = '';
               initialSelectedLanguages[q.id] = q.language || 'python';
           }
           if (q.type === 'trace' || q.type === 'mcq') {
               initialUserTextAnswers[q.id] = '';
           }
      });
      setUserCode(initialUserCode);
      setSelectedLanguages(initialSelectedLanguages);
      setUserTextAnswers(initialUserTextAnswers);
      setCompilerResults({});
      setAnsweredQuestions(new Set());
      setTimeLeft(data.totalTime || TOTAL_TIME_SECONDS);
      setIsTestActive(true);
      setTestFinished(false);
      setShowExamAnalysis(false);
      setIsLoading(false);
      setTestGenerationError(null);
    } catch (error) {
      console.error("Error fetching exam:", error);
      setTestGenerationError(`Failed to fetch exam: ${error instanceof Error ? error.message : String(error)}`);
      setIsLoading(false);
      setIsTestActive(false);
      setTestFinished(true);
    }
  };

  useEffect(() => {
     if (!isTestActive && currentTestQuestions.length === 0 && !testFinished && !isLoading) {
          setCurrentTestQuestions([]);
          setTotalTestQuestions(0);
          setUserTextAnswers({});
          setUserCode({});
          setCompilerResults({});
          setAnsweredQuestions(new Set());
          setTimeLeft(0);
          setTestFinished(false);
          setShowExamAnalysis(false);
          setShowExplanations({});
          setSelectedLanguages({});
          setOpenDropdowns({});
          setTopicAnalysisData([]);
          setQuestionTypeAnalysisData([]);
     }
  }, [isAuthenticated, isTestActive, currentTestQuestions.length, testFinished, isLoading]);

  const handleStartTest = async () => {
    if (!isAuthenticated) {
      toast('Please login to start the test');
      navigate('/login?redirect=/exam-test');
      return;
    }
    if (isTestActive) {
      toast('You are already in an active test');
      return;
    }
    setTestGenerationError(null);
    setIsLoading(true);
    setTestFinished(false);
    setShowExamAnalysis(false);
    setIsTestActive(false);
    setTopicAnalysisData([]);
    setQuestionTypeAnalysisData([]);
    await fetchExam();
    setIsLoading(false);
  };

  useEffect(() => {
    if (isTestActive && timeLeft > 0 && !testFinished) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prevTime) => prevTime - 1);
      }, 1000);
    } else if (timeLeft <= 0 && isTestActive && !testFinished) {
      finishTestSession(true);
      setShowExamAnalysis(true);
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isTestActive, timeLeft, testFinished, finishTestSession]);

  const handleTextAnswerChange = (questionId: number, text: string) => {
    if (!isTestActive || testFinished || answeredQuestions.has(questionId)) return;
    const question = currentTestQuestions.find(q => q.id === questionId);
    if (!question || (question.type !== 'trace' && question.type !== 'mcq')) return;
    setUserTextAnswers(prev => ({ ...prev, [questionId]: text }));
  };

  const handleSubmitAnswer = async (questionId: number) => {
    if (!isTestActive || testFinished || answeredQuestions.has(questionId)) return;
    const question = currentTestQuestions.find(q => q.id === questionId);
    if (!question || (question.type !== 'trace' && question.type !== 'mcq')) return;

    const userAnswer = userTextAnswers[question.id] || '';
    const cleanedUserAnswer = cleanString(userAnswer).trim();

    if (!cleanedUserAnswer) {
         toast.error("Please enter an answer before submitting.");
         return;
    }
    const toastId = `submit-${question.type}-${questionId}`;
    toast.loading(`Checking your ${question.type === 'trace' ? 'trace' : 'answer'}...`, { id: toastId });

    try {
         setCompilerResults(prev => ({
            ...prev,
            [questionId]: { status: 'submitting', summary: 'Submitting answer...', phases: [{ name: 'Submission', status: 'running', message: 'Sending answer to server...' }] } as CodeEvaluationResult
           }));

        if (question.type === 'trace') {
            const result = await studentServices.traceAnswer(questionId, cleanedUserAnswer);
            setCompilerResults(prev => ({ ...prev, [questionId]: result }));
            if (result.isCorrect) {
              toast.success("Correct answer!", { id: toastId });
            } else {
              toast.error("Incorrect answer. Try again!", { id: toastId });
            }
            setAnsweredQuestions(prev => new Set(prev).add(questionId));
            setShowExplanations(prev => ({ ...prev, [questionId]: true }));
            reportStudentActivity(questionId, question.type, userAnswer, result.isCorrect || false, question);
        } else if (question.type === 'mcq') {
          setCompilerResults(prev => ({ ...prev, [questionId]: { status: 'error', error: 'MCQ answer checking is not implemented.', phases: [{ name: 'Checking Answer', status: 'error', message: 'MCQ answer checking is not implemented.' }] } }));
          toast.error('MCQ answer checking is not implemented.', { id: toastId });
        }
    } catch (error: any) {
        console.error(`Error submitting answer for question ${questionId}:`, error);
        toast.error(`Error checking your answer: ${error instanceof Error ? error.message : String(error)}`, { id: toastId });
         setCompilerResults(prev => ({
           ...prev,
           [questionId]: { status: 'error', error: `Network or server error: ${error instanceof Error ? error.message : String(error)}`, phases: [{ name: 'Submission', status: 'error', message: `Failed: ${error instanceof Error ? error.message : String(error)}` }] } as CodeEvaluationResult
         }));
    }
  };

  const handleCodeChange = (questionId: number, code: string) => {
    const question = currentTestQuestions.find(q => q.id === questionId);
    const isDebug = question?.type === 'debug';
    const isAllowed = isTestActive && !testFinished && (isDebug ? true : !answeredQuestions.has(questionId));
    if (!isAllowed) return;
    if (!question || (question.type !== 'complete-code' && question.type !== 'debug')) return;
    setUserCode(prev => ({ ...prev, [questionId]: code }));
     if (!answeredQuestions.has(questionId) || isDebug) {
       setCompilerResults(prev => { const newResults = { ...prev }; delete newResults[questionId]; return newResults; });
    }
  };

  const handleLanguageChange = (questionId: number, language: string) => {
    if (!isTestActive || testFinished || answeredQuestions.has(questionId)) return;
    const question = currentTestQuestions.find(q => q.id === questionId);
    if (!question || question.type !== 'complete-code') { return; }

    if (question.language && question.language.toLowerCase() !== language.toLowerCase()) {
      setSelectedLanguages(prev => ({ ...prev, [question.id]: (question.language as string).toLowerCase() }));
      toast.error(`This question requires ${(question.language || '').toUpperCase()}.`);
      return;
    }
    setSelectedLanguages(prev => ({ ...prev, [question.id]: language.toLowerCase() }));
     if (!answeredQuestions.has(question.id)) {
       setCompilerResults(prev => { const newResults = { ...prev }; delete newResults[question.id]; return newResults; });
     }
  };

  const handleRunCode = async (questionId: number) => {
    if (!isTestActive || testFinished) return;
    const question = currentTestQuestions.find(q => q.id === questionId);
    if (!question || (question.type !== 'complete-code' && question.type !== 'debug')) return;
    const originalCode = userCode[question.id] || '';
    if (!originalCode.trim()) { toast.error('Please enter some code first.'); return; }

    const code = originalCode;
    const language = question.language || selectedLanguages[question.id] || 'python';
    const toastId = `run-${question.type}-${questionId}`;
    toast.loading(`Running ${question.type === 'debug' ? 'debug' : 'code'}...`, { id: toastId });

    try {
      setIsRunningCode(prev => ({ ...prev, [questionId]: true }));
      setCompilerResults(prev => ({ ...prev, [questionId]: { status: 'running', output: 'Running your code...', phases: [{name: 'Execution', status: 'running', message: 'Sending code to server for execution...'}]} as CodeEvaluationResult }));
      const results = await callBackendExecute('run', questionId, code, language, '');
      setCompilerResults(prev => ({ ...prev, [questionId]: results }));
      reportStudentActivity(questionId, question.type, originalCode, false, question);

      if (results.status === 'error') { toast.error(results.error || 'Error running code', { id: toastId }); }
      else if (results.status === 'compilation_error') { toast.error('Compilation Failed', { id: toastId }); }
      else if (results.status === 'runtime_error') { toast.error('Runtime Error', { id: toastId }); }
      else { toast.success('Code executed', { id: toastId }); }
    } catch (error: any) {
      console.error(`Exception during code execution (run mode) for question ${questionId}:`, error);
      toast.error(`Error: ${error.message || 'Unknown error'}`, { id: toastId });
       setCompilerResults(prev => ({ ...prev, [questionId]: { status: 'error', error: `Network or server error during run: ${error instanceof Error ? error.message : String(error)}`, phases: [{ name: 'Execution', status: 'error', message: `Failed: ${error instanceof Error ? error.message : String(error)}` }] } as CodeEvaluationResult }));
    } finally { setIsRunningCode(prev => ({ ...prev, [questionId]: false })); }
  };

  const handleSubmitCode = async (questionId: number) => {
    if (!isTestActive || testFinished) return;
    const question = currentTestQuestions.find(q => q.id === questionId);
    if (!question) { return; }
    const isDebug = question.type === 'debug';
    if (!isDebug && answeredQuestions.has(questionId)) { toast.error("You have already submitted a solution for this question."); return; }
    if (question.type !== 'complete-code' && question.type !== 'debug') { toast.error(`Cannot submit code for question type: ${question.type}`); return; }

    const code = userCode[question.id] || '';
    if (!code.trim()) { toast.error('Please enter some code first.'); return; }

    const language = question.language || selectedLanguages[question.id] || 'python';
    const toastId = `submit-${question.type}-${questionId}`;
    toast.loading(`Submitting ${question.type === 'debug' ? 'solution' : 'code'}...`, { id: toastId });

    try {
      setIsSubmittingCode(prev => ({ ...prev, [questionId]: true }));
        setCompilerResults(prev => ({ ...prev, [questionId]: { status: 'submitting', summary: 'Submitting solution...', phases: [{ name: 'Submission', status: 'running', message: 'Sending solution to server...'}]} as CodeEvaluationResult }));

      const codeToSubmit = code;
      let result: CodeEvaluationResult;

      if (question.type === 'debug') {
          result = await studentServices.debugSubmission(questionId, codeToSubmit, language);
      } else {
        result = await callBackendExecute('submit', questionId, codeToSubmit, language);
      }
      setCompilerResults(prev => ({ ...prev, [questionId]: result }));
      reportStudentActivity(questionId, question.type, code, result.isCorrect || false, question);
      toast.dismiss(toastId);

      if (result.status === 'success') {
         if (result.isCorrect) {
           toast.success(result.summary || 'Correct! All test cases passed.', { id: toastId });
           if (result.isCorrect || isDebug) {
               setAnsweredQuestions(prev => new Set(prev).add(questionId));
               setShowExplanations(prev => ({ ...prev, [questionId]: true }));
           }
         } else {
           toast.error(result.summary || 'Submission failed: Some test cases failed.', { id: toastId });
         }
      } else if (result.status === 'compilation_error') { toast.error(result.error || 'Compilation Failed', { id: toastId }); }
      else if (result.status === 'runtime_error') { toast.error(result.error || 'Runtime Error', { id: toastId }); }
      else { toast.error(result.error || 'Submission failed with an error.', { id: toastId }); }
    } catch (error: any) {
      console.error(`Exception during code submission for question ${questionId}:`, error);
      toast.dismiss(toastId);
      toast.error(`Error submitting code: ${error.message || 'Unknown error'}`, { id: toastId });
       setCompilerResults(prev => ({ ...prev, [questionId]: { status: 'error', error: `Network or server error during submission: ${error.message || String(error)}`, phases: [{ name: 'Submission', status: 'error', message: `Failed: ${error.message || String(error)}` }] } as CodeEvaluationResult }));
    } finally { setIsSubmittingCode(prev => ({ ...prev, [questionId]: false })); }
  };

  const formatTime = (seconds: number): string => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const timeProgress = timeLeft > 0 ? (timeLeft / TOTAL_TIME_SECONDS) * 100 : 0;

  const timeProgressColor = timeProgress > 50 ? '#10B981' : timeProgress > 25 ? '#F59E0B' : '#EF4444';

  const getEndMessage = (total: number, timeout: boolean, answered: number): string => {
    if (answered === 0 && total > 0) return "You didn't answer any questions. Keep practicing!";
     if (total === 0) return "No questions were available for this test.";
    if (timeout) return "Time's up! Review your performance to identify areas for improvement.";
    if (answered === total) return "Great job completing all questions! Your dedication to thorough work is commendable.";
    const percentage = Math.floor((answered / total) * 100);
    if (percentage >= 75) return "Excellent effort! You tackled most of the challenges in time.";
    else if (percentage >= 50) return "Good work! You completed over half the questions. Keep practicing!";
    else if (answered > 0) return "You've made a start. With more practice, you'll improve your speed and accuracy.";
     return "Test session ended.";
  };

  const toggleExplanation = (questionId: number) => {
    setShowExplanations(prev => ({ ...prev, [questionId]: !prev[questionId] }));
  };

  const handleTabKey = (e: React.KeyboardEvent, questionId: number) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.target as HTMLTextAreaElement;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const value = target.value;
      const newValue = value.substring(0, start) + '  ' + value.substring(end);
      const question = currentTestQuestions.find(q => q.id === questionId);
       if (question?.type === 'complete-code' || question?.type === 'debug') { handleCodeChange(questionId, newValue); }
       else if (question?.type === 'trace' || question?.type === 'mcq') { handleTextAnswerChange(questionId, newValue); }
      setTimeout(() => { target.selectionStart = start + 2; target.selectionEnd = start + 2; }, 0);
    }
  };

   const handleCopy = (e: React.ClipboardEvent) => {
       const target = e.target as HTMLElement;
       if (target.closest('[data-allow-copy="true"]')) { return; }
       if (isTestActive && !testFinished) { e.preventDefault(); toast.error('Copying is disabled during the test.', { id: 'copy-disabled', duration: 1000 }); }
   };

   const handlePaste = (e: React.ClipboardEvent) => {
       if (isTestActive && !testFinished) { e.preventDefault(); toast.error('Pasting is disabled during the test.', { id: 'paste-disabled', duration: 1000 }); }
   };

   const handleContextMenu = (e: React.MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-allow-copy="true"]')) { return; }
      if (isTestActive && !testFinished) { e.preventDefault(); toast.error('Right-clicking is disabled during the test.', { id: 'context-disabled', duration: 1000 }); }
   };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('[data-allow-shortcuts="true"]')) { return; }
    if (isTestActive && !testFinished) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'c' || e.key === 'v' || e.key === 'x' || e.key === 'a' || e.key === 'p' || e.key === 's' || e.key === 'z' || e.key === 'y'))
      {
          e.preventDefault();
           if(e.key === 'c') toast.error('Copying is disabled during the test.', { id: 'copy-disabled', duration: 1000 });
           else if(e.key === 'v') toast.error('Pasting is disabled during the test.', { id: 'paste-disabled', duration: 1000 });
           else if(e.key === 'x') toast.error('Cutting is disabled during the test.', { id: 'cut-disabled', duration: 1000 });
           else if(e.key === 'a') toast.error('Select All is disabled during the test.', { id: 'selectall-disabled', duration: 1000 });
           else if(e.key === 's') toast.error('Saving is not allowed during the test.', { id: 'save-disabled', duration: 1000 });
           else toast.error(`Keyboard shortcut Ctrl/Cmd+${e.key.toUpperCase()} is disabled.`, { id: 'shortcut-disabled', duration: 1000 });
      }
        if (e.key === 'F12') { e.preventDefault(); toast.error('Developer tools are disabled during the test.', { id: 'f12-disabled', duration: 1000 }); }
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'I' || e.key === 'J')) { e.preventDefault(); toast.error('Developer tools are disabled during the test.', { id: 'dev-tools-disabled', duration: 1000 }); }
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'C') { e.preventDefault(); toast.error('Developer tools (Inspect) are disabled during the test.', { id: 'inspect-disabled', duration: 1000 }); }
    }
  };

  const renderQuestionBlock = (question: AnyQuestion, index: number) => {
      const isSubmitted = answeredQuestions.has(question.id);
      const results = compilerResults[question.id];
      const isDebug = question.type === 'debug';
      const isInteractable = isTestActive && !testFinished && (isDebug ? true : !isSubmitted);
      const areButtonsDisabled = !isInteractable || ['running', 'submitting'].includes(results?.status || '');
      const isSubmitAnswerDisabled = !isInteractable || (userTextAnswers[question.id] ?? '').trim() === '';
      const questionSequentialNumber = index + 1;

       let headerColorClass = 'bg-gray-500 dark:bg-gray-700';
       if (isTestActive || testFinished) {
           if (isSubmitted) {
               const isCorrectSubmitted = results?.status !== 'error' && results?.isCorrect === true;
               headerColorClass = isCorrectSubmitted ? 'bg-green-600 dark:bg-green-700' : 'bg-red-600 dark:bg-red-700';
           } else {
                headerColorClass = 'bg-purple-600 dark:bg-purple-700';
           }
       }

      return (
         <div key={question.id} className="bg-white dark:bg-gray-800 rounded-xl shadow-lg overflow-hidden">
            <div className={`px-6 py-4 border-b-2 font-semibold text-white flex items-center justify-between ${headerColorClass}`}>
                  <h2 className="text-xl">
                    {questionSequentialNumber}. {question.course_id || 'Unknown Course'} - {question.category}
                  </h2>
                  {isSubmitted && (<span className="ml-3">{(results?.status !== 'error' && results?.isCorrect === true) ? <CheckCircle className="h-6 w-6 text-white" /> : <XCircle className="h-6 w-6 text-white" />}</span>)}
           </div>
            <div className="p-6 bg-white dark:bg-gray-800 rounded-b-xl">
                 {renderQuestionContent(question, isInteractable, areButtonsDisabled, isSubmitAnswerDisabled, results)}

                 {(isSubmitted || testFinished || showExamAnalysis || (results && results.status !== 'running' && results.status !== 'submitting')) && (
                   <button onClick={() => toggleExplanation(question.id)} className="mt-4 px-4 py-2 flex items-center rounded-full bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 font-semibold text-sm hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors">
                     <BookOpen className="h-4 w-4 mr-2" />
                     {showExplanations[question.id] ? 'Hide Reference Solution' : 'Show Reference Solution'}
                     <motion.div animate={{ rotate: showExplanations[question.id] ? 180 : 0 }} transition={{ duration: 0.3 }}><ChevronDown className="h-4 w-4 ml-2" /></motion.div>
                   </button>
                 )}

                 {(showExplanations && showExplanations[question.id]) && (
                   <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.3 }} className="mt-4 p-4 bg-gray-100 dark:bg-gray-700 rounded-lg border border-gray-200 dark:border-gray-600">
                      <h4 className="font-semibold text-gray-900 dark:text-white mb-3 flex items-center">Reference Solution:</h4>
                       {(question.type === 'complete-code' || question.type === 'debug') && (
                           <MarkdownRenderer content={(question as CompleteCodeQuestion).completeCodeSolution || (question as DebugQuestion).debugCorrectSolution || 'No solution available.'} language={question.language || 'python'} fontSize="medium" isCodeBlock={true} allowCopy={true} />
                       )}
                       {question.type === 'trace' && (
                           <MarkdownRenderer content={(question as TraceQuestion).traceFindOutputSolution || 'No solution available.'} language={question.language || 'python'} fontSize="medium" allowCopy={true} />
                       )}
                       {question.type === 'mcq' && (
                                 <MarkdownRenderer content={(question as MCQQuestion).answer || 'No solution available.'} fontSize="medium" allowCopy={true} />
                       )}
                       {isSubmitted && results && (<p className={`mt-3 font-semibold ${results.status !== 'error' && results.isCorrect === true ? 'text-green-700 dark:text-green-300' : 'text-red-700 dark:text-red-300'}`}>Your answer was evaluated as: {(results.status !== 'error' && results.isCorrect === true) ? 'CORRECT' : 'INCORRECT'}.</p>)}
                        {!isSubmitted && testFinished && (<p className="mt-3 font-semibold text-yellow-700 dark:text-yellow-300">This question was unanswered. Review the solution for practice.</p>)}
                   </motion.div>
                 )}
           </div>
        </div>
      );
  };

    const renderQuestionContent = (
       question: AnyQuestion,
       isInteractable: boolean,
       areButtonsDisabled: boolean,
       isSubmitAnswerDisabled: boolean,
       results: CodeEvaluationResult | undefined
    ) => {
        const selectedLanguage = selectedLanguages[question.id] || question.language || 'python';
        const showLanguageDropdown = question.type === 'complete-code' || question.type === 'debug';
        return (
            <>
                <div className="mb-6">
                   <div className="flex justify-between items-start">
                     <MarkdownRenderer content={question.question} language={selectedLanguage} fontSize="large" className="font-bold text-gray-900 dark:text-white" />
                      {showLanguageDropdown && (
                         <div className="relative inline-block text-left">
                           <button type="button" onClick={() => { if (isInteractable) setOpenDropdowns(prev => ({ ...prev, [question.id]: !prev[question.id] })); }} className={`flex items-center space-x-1 px-3 py-1.5 rounded-lg text-sm font-medium bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600`}>
                             <Languages className="w-4 h-4" /><span>{selectedLanguage.toUpperCase()}</span>{(question.language && question.language.toLowerCase() !== selectedLanguage) && <span className="ml-1 text-xs text-yellow-600 dark:text-yellow-400">(Required)</span>}{isInteractable && (openDropdowns[question.id] ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />)}
                           </button>
                           {isInteractable && openDropdowns[question.id] && (
                             <div className="absolute right-0 mt-1 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg z-10">
                               {[...new Set([...SUPPORTED_LANGUAGES, question.language || ''])].filter(Boolean).map(lang => (
                                 <button key={lang} onClick={() => { handleLanguageChange(question.id, lang); setOpenDropdowns(prev => ({ ...prev, [question.id]: false })); }} className={`block w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-600 ${selectedLanguage === lang ? 'bg-gray-100 dark:bg-gray-600' : ''} text-gray-800 dark:text-gray-200`}>{lang.toUpperCase()} {(question.language && question.language.toLowerCase() === lang) ? '(Required)' : ''}</button>
                               ))}
                             </div>
                           )}
                         </div>
                      )}
                   </div>
                 </div>
                 {question.type === 'complete-code' && renderCompleteCodeContent(question as CompleteCodeQuestion, selectedLanguage, isInteractable, areButtonsDisabled, results)}
                 {question.type === 'debug' && renderDebugCodeContent(question as DebugQuestion, selectedLanguage, isInteractable, areButtonsDisabled, results)}
                 {question.type === 'trace' && renderTraceContent(question as TraceQuestion, isInteractable, isSubmitAnswerDisabled, results)}
                 {question.type === 'mcq' && renderMcqContent(question as MCQQuestion, isInteractable, isSubmitAnswerDisabled, results)}
            </>
        );
    };

    const renderCompleteCodeContent = (question: CompleteCodeQuestion, selectedLanguage: string, isInteractable: boolean, areButtonsDisabled: boolean, results: CodeEvaluationResult | undefined) => {
        return (
            <>
               <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg mb-4">
                 <h4 className="font-medium text-gray-900 dark:text-white mb-2 flex items-center"><Code className="w-5 h-5 mr-2 text-blue-500" /> Starter Code:</h4>
                 <MarkdownRenderer content={question.completeCodeTask || ''} language={selectedLanguage} fontSize="medium" isCodeBlock={true} allowCopy={true} />
               </div>
              <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg mb-4">
                <div className="flex justify-between items-center mb-2"><h4 className="font-medium text-gray-900 dark:text-white">Your Code</h4></div>
                <div className="font-mono text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg">
                  <textarea value={userCode[question.id] ?? ''} onChange={(e) => handleCodeChange(question.id, e.target.value)} onKeyDown={(e) => handleTabKey(e, question.id)} className={`w-full h-96 p-4 font-mono text-sm bg-white dark:bg-gray-800 border-0 rounded-lg focus:ring-0 resize-none overflow-y-scroll ${isInteractable ? '' : 'cursor-not-allowed'}`} placeholder={`Write your ${selectedLanguage.toUpperCase()} code here...`} spellCheck="false" onCopy={handleCopy} onPaste={handlePaste} onContextMenu={handleContextMenu} disabled={!isInteractable} />
                </div>
              </div>
             {!(testFinished && showExamAnalysis) && (
                 <div className="flex flex-wrap gap-2">
                   <button onClick={() => handleRunCode(question.id)} className="flex items-center justify-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed" disabled={areButtonsDisabled || !userCode[question.id]}>
                     {isRunningCode[question.id] || (results?.status === 'running' && results?.phases?.[0]?.name === 'Execution') ? (<><div className="animate-spin h-5 w-5 mr-2 border-2 border-white border-t-transparent rounded-full"></div> Running...</>) : (<><Play className="w-4 h-4 mr-2" /> Run Code</>)}
                   </button>
                   <button onClick={() => handleSubmitCode(question.id)} className="flex items-center justify-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed" disabled={areButtonsDisabled || !userCode[question.id]}>
                     {isSubmittingCode[question.id] || results?.status === 'submitting' ? (<><div className="animate-spin h-5 w-5 mr-2 border-2 border-white border-t-transparent rounded-full"></div> Submitting...</>) : (<><Send className="w-4 h-4 mr-2" /> Submit</>)}
                   </button>
                 </div>
             )}
             {results && (results.status !== 'running' && results.status !== 'submitting' || results.output || (results.testResults && results.testResults.length > 0)) && (<div className="mt-4"><TestResultsDisplay results={results} /></div>)}
             {results && (results.status === 'running' || results.status === 'submitting') && !results?.output && !(results.testResults && results.testResults.length > 0) && (<div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border-2 border-blue-300 dark:border-blue-700"><p className="text-blue-700 dark:text-blue-300 animate-pulse flex items-center"><div className="animate-spin h-5 w-5 mr-2 border-2 border-blue-600 dark:border-blue-400 border-t-transparent rounded-full"></div>{results.status === 'submitting' ? 'Submitting...' : 'Running...'}</p></div>)}
           </>
        );
    };

     const renderDebugCodeContent = (question: DebugQuestion, selectedLanguage: string, isInteractable: boolean, areButtonsDisabled: boolean, results: CodeEvaluationResult | undefined) => {
         return (
            <>
              <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg mb-4">
                <div className="flex justify-between items-center mb-2"><h4 className="font-medium text-gray-900 dark:text-white flex items-center"><Code className="w-5 h-5 mr-2 text-red-500" /> Code with Bugs:</h4></div>
                <MarkdownRenderer content={question.debugCorrectTask || ''} language={selectedLanguage} fontSize="medium" isCodeBlock={true} allowCopy={true} />
              </div>
              <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg mb-4">
                <div className="flex justify-between items-center mb-2"><h4 className="font-medium text-gray-900 dark:text-white">Your Fixed Solution</h4></div>
                <div className="font-mono text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg">
                  <textarea value={userCode[question.id] ?? ''} onChange={(e) => handleCodeChange(question.id, e.target.value)} onKeyDown={(e) => handleTabKey(e, question.id)} className={`w-full h-96 p-4 font-mono text-sm bg-white dark:bg-gray-800 border-0 rounded-lg focus:ring-0 resize-none overflow-y-scroll ${isInteractable ? '' : 'cursor-not-allowed'}`} placeholder={`Fix the bugs in the code above...`} spellCheck="false" onCopy={handleCopy} onPaste={handlePaste} onContextMenu={handleContextMenu} disabled={!isInteractable} />
                </div>
              </div>
              {!(testFinished && showExamAnalysis) && (
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => handleRunCode(question.id)} className="flex items-center justify-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed" disabled={areButtonsDisabled || !userCode[question.id]}>
                      {isRunningCode[question.id] || (results?.status === 'running' && results?.phases?.[0]?.name === 'Execution') ? (<><div className="animate-spin h-5 w-5 mr-2 border-2 border-white border-t-transparent rounded-full"></div> Running...</>) : (<><Play className="w-4 h-4 mr-2" /> Run Code</>)}
                    </button>
                    <button onClick={() => handleSubmitCode(question.id)} className="flex items-center justify-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed" disabled={areButtonsDisabled || !userCode[question.id]}>
                      {isSubmittingCode[question.id] || results?.status === 'submitting' ? (<><div className="animate-spin h-5 w-5 mr-2 border-2 border-white border-t-transparent rounded-full"></div> Submitting...</>) : (<><Send className="w-4 h-4 mr-2" /> Submit</>)}
                    </button>
                  </div>
              )}
             {results && (results.status !== 'running' && results.status !== 'submitting' || results.output || (results.testResults && results.testResults.length > 0)) && (<div className="mt-4"><TestResultsDisplay results={results} /></div>)}
             {results && (results.status === 'running' || results.status === 'submitting') && !results?.output && !(results.testResults && results.testResults.length > 0) && (<div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border-2 border-blue-300 dark:border-blue-700"><p className="text-blue-700 dark:text-blue-300 animate-pulse flex items-center"><div className="animate-spin h-5 w-5 mr-2 border-2 border-blue-600 dark:border-blue-400 border-t-transparent rounded-full"></div>{results.status === 'submitting' ? 'Submitting...' : 'Running...'}</p></div>)}
          </>
          );
     };

     const renderTraceContent = (question: TraceQuestion, isInteractable: boolean, isSubmitAnswerDisabled: boolean, results: CodeEvaluationResult | undefined) => {
          return (
               <>
                 <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg mb-4">
                   <h4 className="font-medium text-gray-900 dark:text-white mb-4">Code to Analyze:</h4>
                   <MarkdownRenderer content={question.traceFindOutputTask || ''} language={question.language || 'python'} fontSize="medium" isCodeBlock={true} allowCopy={true} />
                 </div>
                 <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg mb-4">
                   <h4 className="font-medium text-gray-900 dark:text-white mb-2 flex items-center"><Terminal className="w-4 h-4 mr-2" /> Expected Output:</h4>
                   <textarea value={userTextAnswers[question.id] ?? ''} onChange={(e) => handleTextAnswerChange(question.id, e.target.value)} onKeyDown={(e) => handleTabKey(e, question.id)} className={`w-full h-16 p-4 font-mono text-base border border-gray-300 dark:border-gray-600 rounded bg-gray-100 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-purple-500 focus:border-purple-500 resize-none ${isInteractable ? '' : 'cursor-not-allowed'}`} placeholder="Type the exact final output value here..." spellCheck="false" onCopy={handleCopy} onPaste={handlePaste} onContextMenu={handleContextMenu} disabled={!isInteractable} />
                   <p className="mt-2 text-sm text-gray-500 dark:text-gray-400"><Info className="inline-block w-4 h-4 mr-1"/> Enter only the final output value that would be produced by the code. Make sure to match the exact format (spacing, capitalization, etc).</p>
                 </div>
                 {!(testFinished && showExamAnalysis) && (
                     <div className="flex flex-wrap gap-2">
                       <button onClick={() => handleSubmitAnswer(question.id)} className={`flex items-center justify-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed`} disabled={isSubmitAnswerDisabled || results?.status === 'submitting'}>
                         {results?.status === 'submitting' ? (<><div className="animate-spin h-5 w-5 mr-2 border-2 border-white border-t-transparent rounded-full"></div> Submitting...</>) : (<><Send className="w-4 h-4 mr-2" /> Submit Answer</>)}
                       </button>
                     </div>
                 )}
                 {results && (results.status !== 'running' && results.status !== 'submitting' || results.output || (results.testResults && results.testResults.length > 0)) && (<div className="mt-4"><TestResultsDisplay results={results} /></div>)}
                 {results && (results.status === 'running' || results.status === 'submitting') && !results?.output && !(results.testResults && results.testResults.length > 0) && (<div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border-2 border-blue-300 dark:border-blue-700"><p className="text-blue-700 dark:text-blue-300 animate-pulse flex items-center"><div className="animate-spin h-5 w-5 mr-2 border-2 border-blue-600 dark:border-blue-400 border-t-transparent rounded-full"></div>{results.status === 'submitting' ? 'Submitting...' : 'Running trace check...'}</p></div>)}
               </>
          );
     };

     const renderMcqContent = (question: MCQQuestion, isInteractable: boolean, isSubmitAnswerDisabled: boolean, results: CodeEvaluationResult | undefined) => {
        const mcqResults = compilerResults[question.id];
         return (
            <>
                 <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg mb-4">
                   <h4 className="font-medium text-gray-900 dark:text-white mb-2">Your Answer:</h4>
                    <textarea className={`w-full h-20 p-4 font-mono text-base border border-gray-300 dark:border-gray-600 rounded bg-gray-100 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-purple-500 focus:border-purple-500 resize-none ${isInteractable ? '' : 'cursor-not-allowed'}`} value={userTextAnswers[question.id] ?? ''} onChange={(e) => handleTextAnswerChange(question.id, e.target.value)} onKeyDown={(e) => handleTabKey(e, question.id)} placeholder="Enter your answer here (e.g., '8', or 'Option A')..." spellCheck="false" onCopy={handleCopy} onPaste={handlePaste} onContextMenu={handleContextMenu} disabled={!isInteractable} />
                 </div>
               {!(testFinished && showExamAnalysis) && (
                   <div className="flex flex-wrap gap-2">
                     <button onClick={() => handleSubmitAnswer(question.id)} className={`flex items-center justify-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed`} disabled={isSubmitAnswerDisabled || mcqResults?.status === 'submitting'}>
                         {mcqResults?.status === 'submitting' ? (<><div className="animate-spin h-5 w-5 mr-2 border-2 border-white border-t-transparent rounded-full"></div> Submitting...</>) : (<><Send className="w-4 h-4 mr-2" /> Submit Answer</>)}
                     </button>
                   </div>
               )}
                {mcqResults && (mcqResults.status !== 'running' && mcqResults.status !== 'submitting' || mcqResults.summary) && (
                   <div className="mt-4">
                       <div className={`p-4 rounded-lg ${mcqResults?.isCorrect ? 'bg-green-100 dark:bg-green-900/20 text-green-800 dark:text-green-200' : 'bg-red-100 dark:bg-red-900/20 text-red-800 dark:text-red-200'}`}>
                           <p className="font-semibold flex items-center">{mcqResults?.isCorrect ? <CheckCircle className="h-5 w-5 mr-2" /> : <XCircle className="h-5 w-5 mr-2" />}{mcqResults?.summary || (mcqResults?.isCorrect ? 'Correct' : 'Incorrect')}</p>
                            {mcqResults?.error && (<p className="mt-2 text-sm text-red-600 dark:text-red-400">Error: {mcqResults.error}</p>)}
                       </div>
                   </div>
                )}
                 {mcqResults && (mcqResults.status === 'running' || mcqResults.status === 'submitting') && !mcqResults?.summary && (<div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border-2 border-blue-300 dark:border-blue-700"><p className="text-blue-700 dark:text-blue-300 animate-pulse flex items-center"><div className="animate-spin h-5 w-5 mr-2 border-2 border-blue-600 dark:border-blue-400 border-t-transparent rounded-full"></div>Checking answer...</p></div>)}
            </>
           );
     };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 pb-12 select-none" onCopy={handleCopy} onPaste={handlePaste} onContextMenu={handleContextMenu} onKeyDown={handleKeyDown}>
      <AnimatePresence>
        <motion.div initial={{ y: -100 }} animate={{ y: 0 }} exit={{ y: -100 }} transition={{ duration: 0.3 }} className={`fixed top-0 left-0 right-0 z-50 shadow-lg ${isTestActive || testFinished ? 'bg-purple-700 text-white' : 'bg-gray-200 text-gray-800 dark:bg-gray-800 dark:text-gray-200'}`}>
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-around gap-4">
            {(!isTestActive && !isLoading && !testFinished && !testGenerationError) ? (
                <motion.button key="start-button" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3 }} onClick={handleStartTest} className={`px-8 py-2 bg-white text-purple-700 font-bold rounded-full text-lg transition-colors focus:outline-none focus:ring-2 focus:ring-white focus:ring-opacity-50 ${isLoading ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-200 cursor-pointer'}`} disabled={isLoading || !isAuthenticated}>
                   {!isAuthenticated ? 'Please Login to Start' : 'Start Test!'}
               </motion.button>
             ) : (
                <div key="status-text" className="px-8 py-2 text-white font-bold text-lg">
                    {isLoading ? 'Generating Test...' : isTestActive ? 'Test in Progress' : testFinished ? 'Test Finished' : testGenerationError ? 'Test Failed' : ''}
                </div>
            )}
            {(isTestActive || testFinished || showExamAnalysis) && totalTestQuestions > 0 && (
              <>
                <div className="flex items-center text-xl font-semibold"><Clock className="h-6 w-6 mr-2 text-blue-300" /> Time: {formatTime(timeLeft)}</div>
                <div className="flex items-center text-xl font-semibold"><CheckCircle className="h-6 w-6 mr-2 text-green-300" /> Answered: {answeredQuestions.size} / {totalTestQuestions}</div>
              </>
            )}
             {testFinished && !isLoading && (
                <motion.button key="start-new-button" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3 }} onClick={handleStartTest} className={`px-8 py-2 bg-white text-purple-700 font-bold rounded-full text-lg transition-colors focus:outline-none focus:ring-2 focus:ring-white focus:ring-opacity-50 ${isLoading ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-200 cursor-pointer'}`} disabled={isLoading || !isAuthenticated}>
                   Start New Test!
               </motion.button>
             )}
          </div>
          {(isTestActive || testFinished) && totalTestQuestions > 0 && (
            <div className="w-full h-1 bg-gray-400 dark:bg-gray-600 overflow-hidden">
              <motion.div className="h-full" initial={{ width: '100%' }} animate={{ width: `${timeProgress}%` }} transition={isTestActive ? { duration: timeLeft, ease: "linear" } : { duration: 0.5, ease: "easeOut" }} style={{ width: `${timeProgress}%`, backgroundColor: timeProgressColor }}></motion.div>
            </div>
          )}
           {isLoading && totalTestQuestions === 0 && (
               <div className="w-full h-1 bg-gray-400 dark:bg-gray-600 overflow-hidden">
                   <div className="h-full w-full bg-blue-500 dark:bg-blue-400 animate-pulse"></div>
               </div>
           )}
        </motion.div>
      </AnimatePresence>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-24">
        {!isTestActive && !testFinished && !testGenerationError && !isLoading && !showExamAnalysis && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.3 }} className="mb-8 p-6 bg-white dark:bg-gray-800 rounded-xl shadow-lg text-gray-700 dark:text-gray-300 prose dark:prose-invert max-w-none">
            <h3 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">Instructions:</h3>
            <ul className="list-disc list-inside space-y-2">
              <li>Click "**Start Test!**" in the bar above to generate a new exam and start the **{formatTime(TOTAL_TIME_SECONDS)}** timer.</li>
              <li>For **Complete Code** and **Debug and Correct** questions: Write your code in the editor. Click "**Run Code**" to execute your code once (useful for basic syntax checks or simple output). Click "**Submit**" to run against the test cases, see detailed results, and mark the question as answered.</li>
              <li>For **Trace and Find Output** and **Multiple Choice** questions: Analyze the provided code/scenario and type your answer in the text box. Click "**Submit Answer**" to check your output guess against the expected output or correct answer and mark the question as answered.</li>
              <li>Click the "**Show Reference Solution**" button below each question to view the correct answer or solution code after you have submitted your answer for that question, or after the test finishes.</li>
              <li>Basic copy/paste (including Ctrl+C/V, Cmd+C/V on Mac) and right-click are disabled during the test to prevent distraction and maintain exam integrity.</li>
              <li>Click "**Submit Exam**" at the bottom to end the test and see your analysis. The test will also end automatically when time runs out.</li>
            </ul>
            <p className="mt-4 text-sm text-gray-500 dark:text-gray-400 italic">Keep Focus! :)</p>
          </motion.div>
        )}
        {testGenerationError && !isLoading && !showExamAnalysis && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="mb-8 p-6 bg-red-100 dark:bg-red-900 rounded-xl shadow-lg text-red-800 dark:text-red-200">
            <h3 className="text-2xl font-semibold mb-4">Test Generation Failed</h3>
            <p>{testGenerationError}</p>
            <p className="mt-4 text-sm">Ensure the backend server is running, database is initialized, and enough questions for all topics/types exist for course "{COURSE_CODE}".</p>
          </motion.div>
        )}

        {testFinished && showExamAnalysis && totalTestQuestions > 0 && (
          <motion.div initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="text-center p-10 mb-8 bg-white dark:bg-gray-800 rounded-xl shadow-lg">
            <h2 className="text-3xl font-bold text-purple-600 dark:text-purple-400 mb-4 flex items-center justify-center"><BarChart2 className="h-8 w-8 mr-3" /> Exam Analysis</h2>
            <p className="text-xl text-gray-700 dark:text-gray-300 mb-6">You answered <span className="font-bold">{answeredQuestions.size}</span> out of <span className="font-bold">{totalTestQuestions}</span> questions.</p>
            <div className="mt-8 space-y-12">
              <div className="w-full max-w-xl mx-auto">
                  <h3 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">Performance by Topic</h3>
                 <TopicAnalysisChart data={topicAnalysisData} chartType="bar" />
               </div>
               <div className="w-full max-w-xl mx-auto">
                   <h3 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">Performance by Question Type</h3>
                   <QuestionTypeAnalysisChart data={questionTypeAnalysisData} />
               </div>
               <div className="w-full max-w-sm mx-auto pt-8">
                  <h3 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">Topic Distribution (Radar)</h3>
                 <TopicAnalysisChart data={topicAnalysisData} chartType="radar" />
               </div>
            </div>
            <p className="text-xl font-semibold text-gray-600 dark:text-gray-400 mt-8 italic">"{getEndMessage(totalTestQuestions, timeLeft <= 0 && isTestActive, answeredQuestions.size)}"</p>
          </motion.div>
        )}
         {testFinished && totalTestQuestions === 0 && !isLoading && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="text-center p-10 mb-8 bg-orange-100 dark:bg-orange-900 rounded-xl shadow-lg text-orange-800 dark:text-orange-200">
               <h3 className="text-2xl font-semibold mb-4">Test Session Ended</h3>
               <p>The test session has ended. No questions were available or generated.</p>
               <p className="mt-4 text-sm">You can try starting a new test.</p>
            </motion.div>
         )}

        {isLoading && !showExamAnalysis && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="text-center p-10 mb-8 bg-white dark:bg-gray-800 rounded-xl shadow-lg text-gray-800 dark:text-gray-200">
            <div className="flex justify-center items-center mb-4">
              <svg className="animate-spin h-8 w-8 text-purple-600 dark:text-purple-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l2.062-2.647zm10 0l2.062 2.647A7.962 7.962 0 0120 12h-4zm-2-10.709V0c4.627 0 10 5.373 10 12h-4c0-3.042-1.135-5.824-3-7.938z"></path></svg>
            </div>
            <p className="text-xl font-semibold">Generating test, please wait...</p>
          </motion.div>
        )}

        {(isTestActive || (testFinished && !showExamAnalysis)) && currentTestQuestions.length > 0 && (
          <div className="space-y-8">
            {currentTestQuestions.map((question, index) => (
                 renderQuestionBlock(question, index)
            ))}
          </div>
        )}

        {isTestActive && !testFinished && (
          <div className="text-center mt-12 mb-8">
            <motion.button initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.5 }} onClick={handleFinalExamSubmit} className={`px-12 py-4 bg-green-600 text-white font-bold rounded-full text-xl transition-colors shadow-lg hover:bg-green-700 focus:outline-none focus:ring-4 focus:ring-green-500 focus:ring-opacity-50 ${answeredQuestions.size === 0 && totalTestQuestions > 0 ? 'opacity-70 cursor-not-allowed' : ''}`} disabled={answeredQuestions.size === 0 && totalTestQuestions > 0}>
              <Send className="inline-block h-6 w-6 mr-3" /> Submit Exam
            </motion.button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ExamTest;