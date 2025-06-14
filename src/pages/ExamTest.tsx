import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ChevronDown, ChevronUp, BookOpen, CheckCircle, XCircle, 
  Info, Clock, Award, Flame, Code, Play, Send, Terminal, 
  Languages, BarChart2, HelpCircle
} from 'lucide-react';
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
import { solarizedlight, dracula } from 'react-syntax-highlighter/dist/esm/styles/prism';

// Supported programming languages
const SUPPORTED_LANGUAGES = ['python', 'java', 'cpp', 'c'];

interface MarkdownRendererProps {
  content: string;
  language?: string;
  fontSize?: 'small' | 'medium' | 'large';
  isCodeBlock?: boolean;
  allowCopy?: boolean;
  className?: string;
  isQuestion?: boolean;
}

// Updated SolutionTextarea memoized component to manage its own state
const SolutionTextarea = React.memo(({ value: initialValue, onChange, disabled, placeholder, className, style, ...props }: any) => {
  const [localValue, setLocalValue] = useState(initialValue);

  // Keep local state in sync with initialValue prop when it changes externally
  useEffect(() => {
    setLocalValue(initialValue);
  }, [initialValue]);

  const handleLocalChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setLocalValue(e.target.value);
    // Do NOT call parent onChange here to prevent frequent re-renders
  };

  const handleBlur = () => {
    // Update parent state only when textarea loses focus and value has changed
    if (onChange && localValue !== initialValue) {
      onChange(localValue);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Handle Tab for indentation internally
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.target as HTMLTextAreaElement;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const value = target.value;
      const newValue = value.substring(0, start) + '  ' + value.substring(end);
      setLocalValue(newValue);
      // Manually update cursor position after state update
      // Needs a slight delay to allow state to update in some cases
      setTimeout(() => { target.selectionStart = start + 2; target.selectionEnd = start + 2; }, 0);
    }
    // Do NOT call parent onKeyDown for standard keys to prevent frequent re-renders
    // Only handle specific keys like Tab if needed internally.
  };

  return (
    <textarea
      value={localValue}
      onChange={handleLocalChange}
      onKeyDown={handleKeyDown} // Use internal keydown handler
      onBlur={handleBlur} // Add onBlur handler
      className={className}
      placeholder={placeholder}
      spellCheck="false"
      disabled={disabled}
      // Add wrapping styles directly to the textarea
      style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all', overflowWrap: 'anywhere', ...style }}
      {...props} // Pass any other props
    />
  );
});

const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, language = 'python', fontSize = 'medium', isCodeBlock = false, allowCopy = false, className, isQuestion }) => {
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
             className={`!bg-gray-100 dark:!bg-gray-800 !p-4 !rounded-lg ${allowCopy ? 'data-[allow-copy=true]' : ''} overflow-x-auto`}
             data-allow-copy={allowCopy ? "true" : undefined}
             wrapLongLines={true}
             customStyle={{
               whiteSpace: 'pre-wrap',
               wordBreak: 'break-word',
               overflowWrap: 'anywhere',
               height: 'auto',
               maxHeight: 'none',
             }}
           >
             {codeContent}
           </SyntaxHighlighter>
        );
      }

      return (
        // Keep inline code wrapping if desired, or adjust as needed
        <code className={`bg-gray-200 dark:bg-gray-700 px-1 py-0.5 rounded ${fontSizeClass}`} style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', overflowWrap: 'anywhere' }} {...props}>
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

  // Special handling for isCodeBlock case to ensure proper wrapping
  if (isCodeBlock) {
       const codeContent = String(content).replace(/\n$/, '');
        return (
          <div className="w-full overflow-hidden">
             <SyntaxHighlighter
                style={getSyntaxHighlighterStyle()}
                language={language}
                PreTag="pre"
                className={`!bg-gray-100 dark:!bg-gray-800 !p-4 !rounded-lg font-mono text-sm ${allowCopy ? 'data-[allow-copy=true]' : ''} ${className || ''} !overflow-hidden`}
                data-allow-copy={allowCopy ? "true" : undefined}
                wrapLongLines={true}
                showLineNumbers={false}
                customStyle={{
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  overflowWrap: 'anywhere',
                  height: 'auto',
                  maxHeight: 'none',
                  overflow: 'visible',
                  width: '100%',
                  margin: 0,
                  padding: '1rem',
                }}
             >
               {codeContent}
             </SyntaxHighlighter>
          </div>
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
  status: 'success' | 'failed' | 'error' | 'compilation_error' | 'runtime_error' | 'running' | 'submitting' | 'awaiting_input';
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
  execution_id?: string;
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
    // Send raw code directly to the server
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

  // Always prioritize showing the input field if status is awaiting_input
  if (cleanedResults.status === 'awaiting_input') {
    return (
      <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border-2 border-blue-300 dark:border-blue-700">
        <h4 className="font-medium text-blue-800 dark:text-blue-300 mb-2 flex items-center">
          <Info className="w-5 h-5 mr-2" /> Waiting for input:
        </h4>
        <div className="bg-white dark:bg-gray-800 p-3 rounded border border-blue-200 dark:border-blue-800">
          <pre data-allow-copy="true" className="whitespace-pre-wrap text-sm overflow-auto max-h-96">{cleanedResults.output || 'Program is waiting for input...'}</pre>
        </div>
        <p className="mt-2 text-sm text-blue-600 dark:text-blue-400">
          Please provide input in the field below to continue execution.
        </p>
      </div>
    );
  }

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

// Input field component for code execution
const InputField = React.memo(({ onSubmit }: { onSubmit: (input: string) => void }) => {
  const [input, setInput] = useState('');
  
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(input);
    setInput('');
  };
  
  return (
    <form onSubmit={handleSubmit} className="mt-4 bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg border-2 border-blue-300 dark:border-blue-700">
      <div className="flex flex-col space-y-2">
        <label htmlFor="code-input" className="font-medium text-blue-800 dark:text-blue-300 flex items-center">
          <Info className="w-4 h-4 mr-2" /> Program is waiting for input:
        </label>
        <textarea
          id="code-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="w-full p-2 border border-blue-300 dark:border-blue-600 rounded bg-white dark:bg-gray-800 font-mono focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          rows={3}
          placeholder="Enter your input here..."
          autoFocus
        />
        <div className="flex justify-end">
          <button
            type="submit"
            className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg font-medium flex items-center transition-colors"
          >
            <Send className="w-4 h-4 mr-2" /> Submit Input
          </button>
        </div>
      </div>
    </form>
  );
});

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

      // Sort questions to put CSCI 102 first
      const sortedQuestions = [...data.questions].sort((a, b) => {
        if (a.course_id === COURSE_CODE && b.course_id !== COURSE_CODE) return -1;
        if (a.course_id !== COURSE_CODE && b.course_id === COURSE_CODE) return 1;
        return 0;
      });

      setCurrentTestQuestions(sortedQuestions);
      setTotalTestQuestions(sortedQuestions.length);
      const initialUserCode: { [key: number]: string } = {};
      const initialSelectedLanguages: { [key: number]: string } = {};
      const initialUserTextAnswers: { [key: number]: string } = {};
      
      sortedQuestions.forEach((q: AnyQuestion) => {
           if (q.type === 'complete-code') {
               initialUserCode[q.id] = '';
               initialSelectedLanguages[q.id] = q.language || 'python';
           } else if (q.type === 'debug') {
               // For debug questions, extract the buggy code and set it as initial code
               const debugQuestion = q as DebugQuestion;
               let extractedCode = '';
               
              // Enhanced regex patterns to extract buggy code from various formats
              const buggyCodePatterns = [
                /(?:Incorrect\s*Code:|Buggy\s*Code:)\s*(.*?)(?:\n\s*\n|Input\s*Format:|Input:|Output\s*Format:|Output:|Example:|Constraints:|$)/is,
                /(?:Code\s*with\s*Bugs?:|Faulty\s*Code:|Wrong\s*Code:)\s*(.*?)(?:\n\s*\n|Input\s*Format:|Input:|Output\s*Format:|Output:|Example:|Constraints:|$)/is,
                /^\*\*(?:Incorrect\s*Code|Buggy\s*Code)\*\*:?\s*(.*?)(?:\n\s*\n|Input\s*Format:|Input:|Output\s*Format:|Output:|Example:|Constraints:|$)/is,
                // Look for code blocks anywhere in the content
                /```[\w]*\s*\n(.*?)\n```/s,
                // Look for content with specific headers
                /(?:The\s*following\s*code|Given\s*code|Code\s*to\s*fix):\s*(.*?)(?:\n\s*\n|Input\s*Format:|Input:|Output\s*Format:|Output:|Example:|Constraints:|$)/is
              ];
              
              // Try each pattern until we find code
              for (const pattern of buggyCodePatterns) {
                const match = debugQuestion.debugCorrectTask.match(pattern);
                if (match && match[1] && match[1].trim()) {
                  let codeContent = match[1].trim();
                  
                  // Clean up markdown code blocks and extra formatting
                  codeContent = codeContent
                    .replace(/^```[\w]*\s*\n?/gm, '')
                    .replace(/\n?```$/gm, '')
                    .replace(/^\*\*.*?\*\*:?\s*/gm, '')
                    .trim();
                  
                  if (codeContent.length > 10) { // Only accept if we have substantial code
                    extractedCode = codeContent;
                    break;
                  }
                }
              }
              
              // Debugging for development
              if (process.env.NODE_ENV === 'development') {
                console.log('Debug question buggy code extraction:', {
                  found: !!extractedCode,
                  codeLength: extractedCode.length,
                  preview: extractedCode.substring(0, 100) + '...'
                });
               }
               
               initialUserCode[q.id] = extractedCode;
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
            const result = await studentServices.mcqAnswer(questionId, cleanedUserAnswer);
            setCompilerResults(prev => ({ ...prev, [questionId]: result }));
            if (result.isCorrect) {
              toast.success("Correct answer!", { id: toastId });
            } else {
              toast.error("Incorrect answer.", { id: toastId });
            }
            setAnsweredQuestions(prev => new Set(prev).add(questionId));
            setShowExplanations(prev => ({ ...prev, [questionId]: true }));
            reportStudentActivity(questionId, question.type, userAnswer, result.isCorrect || false, question);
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

  const handleRunCode = async (questionId: number, userInput?: string) => {
    if (!isTestActive || testFinished) return;
    const question = currentTestQuestions.find(q => q.id === questionId);
    if (!question || (question.type !== 'complete-code' && question.type !== 'debug')) return;
    
    const rawCode = userCode[question.id] || '';
    if (!rawCode.trim() && !userInput) { toast.error('Please enter some code first.'); return; }

    const language = question.language || selectedLanguages[question.id] || 'python';
    const toastId = `run-${question.type}-${questionId}`;
    
    // Get the current result to check if we're continuing execution
    const currentResult = compilerResults[questionId];
    const isAwaitingInput = currentResult?.status === 'awaiting_input';
    
    // If we're not providing input to an awaiting execution, show loading toast
    if (!isAwaitingInput || !userInput) {
      toast.loading(`Running ${question.type === 'debug' ? 'debug' : 'code'}...`, { id: toastId });
    }

    try {
      setIsRunningCode(prev => ({ ...prev, [questionId]: true }));
      
      // If we're not continuing execution, update the UI to show running state
      if (!isAwaitingInput || !userInput) {
        setCompilerResults(prev => ({ 
          ...prev, 
          [questionId]: { 
            status: 'running', 
            output: 'Running your code...', 
            phases: [{name: 'Execution', status: 'running', message: 'Sending code to server for execution...'}]
          } as CodeEvaluationResult 
        }));
      }
      
      // Execute the code, either fresh or continuing with input
      const executionResult = await studentServices.executeCode(
        'run', 
        questionId, 
        rawCode, 
        language, 
        userInput || '', 
        isAwaitingInput && userInput ? currentResult.execution_id : undefined
      );
      
      // Check if the error might actually be an input request
      if (executionResult.status === 'error' && executionResult.error) {
        const errorMsg = executionResult.error.toLowerCase();
        if (errorMsg.includes('eof') || 
            errorMsg.includes('end of file') || 
            errorMsg.includes('no input') || 
            errorMsg.includes('waiting for input') ||
            errorMsg.includes('input expected')) {
          
          // Convert this to an awaiting_input status
          executionResult.status = 'awaiting_input';
          executionResult.error = null;
          
          // Update phases if they exist
          if (executionResult.phases && executionResult.phases.length > 0) {
            const executionPhase = executionResult.phases.find((p: { name: string; status: string; message: string }) => p.name === 'Execution');
            if (executionPhase) {
              executionPhase.status = 'running';
              executionPhase.message = 'Waiting for input...';
            }
          }
          
          toast.success('Code is waiting for input...', { id: toastId });
        }
      }
      
      setCompilerResults(prev => ({ ...prev, [questionId]: executionResult }));
      
      // Only report activity if this is a fresh execution, not input continuation
      if (!isAwaitingInput || !userInput) {
        reportStudentActivity(questionId, question.type, rawCode, false, question);
      }

      if (executionResult.status === 'error') { 
        toast.error(executionResult.error || 'Error running code', { id: toastId }); 
      } else if (executionResult.status === 'compilation_error') { 
        toast.error('Compilation Failed', { id: toastId }); 
      } else if (executionResult.status === 'runtime_error') { 
        toast.error('Runtime Error', { id: toastId }); 
      } else if (executionResult.status === 'awaiting_input') {
        toast.success('Code is waiting for input...', { id: toastId });
      } else { 
        toast.success('Code executed', { id: toastId }); 
      }
    } catch (error: any) {
      console.error(`Exception during code execution (run mode) for question ${questionId}:`, error);
      toast.error(`Error: ${error.message || 'Unknown error'}`, { id: toastId });
      setCompilerResults(prev => ({ 
        ...prev, 
        [questionId]: { 
          status: 'error', 
          error: `Network or server error during run: ${error instanceof Error ? error.message : String(error)}`, 
          phases: [{ 
            name: 'Execution', 
            status: 'error', 
            message: `Failed: ${error instanceof Error ? error.message : String(error)}` 
          }] 
        } as CodeEvaluationResult 
      }));
    } finally { 
      setIsRunningCode(prev => ({ ...prev, [questionId]: false })); 
    }
  };
  
  const handleInputSubmit = (questionId: number, input: string) => {
    if (!input.trim()) {
      toast.error('Please enter input before submitting');
      return;
    }
    
    // Add a newline to the input if it doesn't have one
    const formattedInput = input.endsWith('\n') ? input : input + '\n';
    
    // Get the current result to append the input to the output
    const currentResult = compilerResults[questionId];
    if (currentResult?.status === 'awaiting_input') {
      // Update the UI to show the input in the output
      setCompilerResults(prev => {
        const updatedResult = { ...prev[questionId] } as CodeEvaluationResult;
        updatedResult.output = (updatedResult.output || '') + formattedInput;
        return { ...prev, [questionId]: updatedResult };
      });
      
      // Continue execution with the input
      handleRunCode(questionId, formattedInput);
    }
  };

  const handleSubmitCode = async (questionId: number) => {
    if (!isTestActive || testFinished) return;
    const question = currentTestQuestions.find(q => q.id === questionId);
    if (!question) { return; }
    const isDebug = question.type === 'debug';
    if (!isDebug && answeredQuestions.has(questionId)) { toast.error("You have already submitted a solution for this question."); return; }
    if (question.type !== 'complete-code' && question.type !== 'debug') { toast.error(`Cannot submit code for question type: ${question.type}`); return; }

    const rawCode = userCode[question.id] || '';
    if (!rawCode.trim()) { toast.error('Please enter some code first.'); return; }

    const language = question.language || selectedLanguages[question.id] || 'python';
    const toastId = `submit-${question.type}-${questionId}`;
    toast.loading(`Submitting ${question.type === 'debug' ? 'solution' : 'code'}...`, { id: toastId });

    try {
      setIsSubmittingCode(prev => ({ ...prev, [questionId]: true }));
      setCompilerResults(prev => ({ ...prev, [questionId]: { status: 'submitting', summary: 'Submitting solution...', phases: [{ name: 'Submission', status: 'running', message: 'Sending solution to server...'}]} as CodeEvaluationResult }));

      let result: CodeEvaluationResult;

      if (question.type === 'debug') {
          // For debug questions, send raw code directly to debug submission
          result = await studentServices.debugSubmission(questionId, rawCode, language);
      } else {
        // For other questions, send raw code directly to execute with 'submit' mode
        result = await studentServices.executeCode('submit', questionId, rawCode, language);
      }
      setCompilerResults(prev => ({ ...prev, [questionId]: result }));
      reportStudentActivity(questionId, question.type, rawCode, result.isCorrect || false, question);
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

  // Modify security-related useEffect
  useEffect(() => {
    if (isTestActive && !testFinished) {
      // Prevent opening developer tools
      const preventDevTools = (e: KeyboardEvent) => {
        if (
          (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'i' || e.key === 'J' || e.key === 'j')) ||
          (e.ctrlKey && e.shiftKey && e.key === 'C') ||
          (e.key === 'F12') ||
          (e.ctrlKey && e.shiftKey && e.key === 'K')
        ) {
          e.preventDefault();
          e.stopPropagation();
          return false;
        }
      };

      // Prevent right-click
      const preventContextMenu = (e: MouseEvent) => {
        const target = e.target as HTMLElement;
        if (!target.closest('[data-allow-copy="true"]')) {
          e.preventDefault();
          e.stopPropagation();
          return false;
        }
      };

      // Prevent copy/paste
      const preventCopyPaste = (e: ClipboardEvent) => {
        const target = e.target as HTMLElement;
        if (!target.closest('[data-allow-copy="true"]')) {
          e.preventDefault();
          e.stopPropagation();
          return false;
        }
      };

      // Add event listeners with capture phase
      document.addEventListener('keydown', preventDevTools, true);
      document.addEventListener('contextmenu', preventContextMenu, true);
      document.addEventListener('copy', preventCopyPaste, true);
      document.addEventListener('paste', preventCopyPaste, true);
      document.addEventListener('cut', preventCopyPaste, true);

      // Cleanup function
      return () => {
        document.removeEventListener('keydown', preventDevTools, true);
        document.removeEventListener('contextmenu', preventContextMenu, true);
        document.removeEventListener('copy', preventCopyPaste, true);
        document.removeEventListener('paste', preventCopyPaste, true);
        document.removeEventListener('cut', preventCopyPaste, true);
      };
    }
  }, [isTestActive, testFinished]);

  // Modify handleKeyDown to be more strict
  const handleKeyDown = (e: React.KeyboardEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('[data-allow-shortcuts="true"]')) { return; }
    if (isTestActive && !testFinished) {
      if (
        (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'i' || e.key === 'J' || e.key === 'j')) ||
        (e.ctrlKey && e.shiftKey && e.key === 'C') ||
        (e.key === 'F12') ||
        (e.ctrlKey && e.shiftKey && e.key === 'K') ||
        ((e.ctrlKey || e.metaKey) && (e.key === 'c' || e.key === 'v' || e.key === 'x' || e.key === 'a' || e.key === 'p' || e.key === 's' || e.key === 'z' || e.key === 'y'))
      ) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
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

      // Sort course_id to prioritize CSCI 102
      const courseId = question.course_id || 'Unknown Course';
      const displayCourseId = courseId === 'CSCI 102' ? courseId : `Other - ${courseId}`;

      return (
         <div key={question.id} className="bg-white dark:bg-gray-800 rounded-xl shadow-lg overflow-hidden w-full">
            <div className={`px-6 py-4 border-b-2 font-semibold text-white flex items-center justify-between ${headerColorClass}`}>
                  <h2 className="text-xl">
                    {questionSequentialNumber}. {displayCourseId} - {question.category}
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
                <div className="mb-8">
                    <div className="flex justify-between items-start">
                        <div className="flex-1 mr-4">
                          {/* Enhanced question display with better formatting */}
                          <div className="bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-lg p-6">
                            <h3 className="font-bold text-indigo-800 dark:text-indigo-200 text-xl mb-4 flex items-center">
                              <HelpCircle className="w-6 h-6 mr-2" />
                              Question
                            </h3>
                            <div className="text-indigo-700 dark:text-indigo-300 leading-relaxed whitespace-pre-line text-lg">
                              {question.question}
                            </div>
                          </div>
                        </div>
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
        // Parse the complete code task content to separate description and format info
        const parseCompleteCodeContent = (content: string) => {
          if (!content) return { title: '', description: '', inputFormat: '', outputFormat: '', example: '', constraints: '', originalContent: content };
          
          // More comprehensive regex patterns with case insensitivity and flexible formatting
          const titlePatterns = [
            /^Title:\s*(.+?)(?:\n|$)/im,
            /^Problem:\s*(.+?)(?:\n|$)/im,
            /^Question:\s*(.+?)(?:\n|$)/im,
            /^\*\*Title\*\*:?\s*(.+?)(?:\n|$)/im,
            /^\*\*Problem\*\*:?\s*(.+?)(?:\n|$)/im
          ];
          
          const descriptionPatterns = [
            /Description:\s*(.*?)(?:\n\s*\n|Input\s*Format:|Input:|Output\s*Format:|Output:|Example:|Constraints:|$)/is,
            /Problem\s*Description:\s*(.*?)(?:\n\s*\n|Input\s*Format:|Input:|Output\s*Format:|Output:|Example:|Constraints:|$)/is,
            /^\*\*Description\*\*:?\s*(.*?)(?:\n\s*\n|Input\s*Format:|Input:|Output\s*Format:|Output:|Example:|Constraints:|$)/is,
            /Task:\s*(.*?)(?:\n\s*\n|Input\s*Format:|Input:|Output\s*Format:|Output:|Example:|Constraints:|$)/is,
            // Fallback: content from start until first major section
            /^(.*?)(?:\n\s*\n|Input\s*Format:|Input:|Output\s*Format:|Output:|Example:|Constraints:|$)/is
          ];
          
          const inputFormatPatterns = [
            /Input\s*Format:\s*(.*?)(?:\n\s*\n|Output\s*Format:|Output:|Example:|Constraints:|$)/is,
            /Input:\s*(.*?)(?:\n\s*\n|Output\s*Format:|Output:|Example:|Constraints:|$)/is,
            /^\*\*Input\s*Format\*\*:?\s*(.*?)(?:\n\s*\n|Output\s*Format:|Output:|Example:|Constraints:|$)/is,
            /^\*\*Input\*\*:?\s*(.*?)(?:\n\s*\n|Output\s*Format:|Output:|Example:|Constraints:|$)/is
          ];
          
          const outputFormatPatterns = [
            /Output\s*Format:\s*(.*?)(?:\n\s*\n|Example:|Constraints:|$)/is,
            /Output:\s*(.*?)(?:\n\s*\n|Example:|Constraints:|$)/is,
            /^\*\*Output\s*Format\*\*:?\s*(.*?)(?:\n\s*\n|Example:|Constraints:|$)/is,
            /^\*\*Output\*\*:?\s*(.*?)(?:\n\s*\n|Example:|Constraints:|$)/is
          ];
          
          const examplePatterns = [
            /Example:\s*(.*?)(?:\n\s*\n|Constraints:|$)/is,
            /Examples:\s*(.*?)(?:\n\s*\n|Constraints:|$)/is,
            /Sample\s*Input\s*and\s*Output:\s*(.*?)(?:\n\s*\n|Constraints:|$)/is,
            /^\*\*Example\*\*:?\s*(.*?)(?:\n\s*\n|Constraints:|$)/is,
            /^\*\*Examples\*\*:?\s*(.*?)(?:\n\s*\n|Constraints:|$)/is,
            /Test\s*Case:\s*(.*?)(?:\n\s*\n|Constraints:|$)/is
          ];
          
          const constraintsPatterns = [
            /Constraints:\s*(.*?)$/is,
            /Constraint:\s*(.*?)$/is,
            /^\*\*Constraints\*\*:?\s*(.*?)$/is,
            /^\*\*Constraint\*\*:?\s*(.*?)$/is,
            /Limitations:\s*(.*?)$/is,
            /Note:\s*(.*?)$/is,
            /Notes:\s*(.*?)$/is
          ];
          
          // Helper function to find first match from multiple patterns
          const findMatch = (patterns: RegExp[]) => {
            for (const pattern of patterns) {
              const match = content.match(pattern);
              if (match && match[1] && match[1].trim()) {
                return match[1].trim();
              }
            }
            return '';
          };
          
          // Add debugging for development
          if (process.env.NODE_ENV === 'development') {
            console.log('Parsing complete-code question content:', content.substring(0, 200) + '...');
          }
          
          return {
            title: findMatch(titlePatterns),
            description: findMatch(descriptionPatterns),
            inputFormat: findMatch(inputFormatPatterns),
            outputFormat: findMatch(outputFormatPatterns),
            example: findMatch(examplePatterns),
            constraints: findMatch(constraintsPatterns),
            originalContent: content
          };
        };
        
        const { title, description, inputFormat, outputFormat, example, constraints, originalContent } = parseCompleteCodeContent(question.completeCodeTask || '');
        
        return (
            <>
                <div className="bg-gray-50 dark:bg-gray-900 p-8 rounded-lg mb-6 shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
                    <h4 className="font-medium text-gray-900 dark:text-white text-xl mb-6 flex items-center">
                      <Code className="w-6 h-6 mr-3 text-blue-500" /> Starter Code:
                    </h4>
                    
                    {/* Title */}
                    {title && (
                      <div className="mb-6">
                        <h5 className="font-bold text-gray-900 dark:text-white text-2xl mb-3">{title}</h5>
                      </div>
                    )}
                    
                    {/* Description - Enhanced */}
                    {description && (
                      <div className="mb-8">
                        <div className="text-gray-700 dark:text-gray-300 leading-relaxed text-lg whitespace-pre-line">
                          {description}
                        </div>
                      </div>
                    )}
                    
                    {/* Format Information Grid - Enhanced */}
                    {(inputFormat || outputFormat) && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                        {inputFormat && (
                          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-6">
                            <h6 className="font-bold text-blue-800 dark:text-blue-200 mb-3 text-lg">Input Format:</h6>
                            <div className="text-blue-700 dark:text-blue-300 text-base whitespace-pre-line leading-relaxed">
                              {inputFormat}
                            </div>
                          </div>
                        )}
                        
                        {outputFormat && (
                          <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-6">
                            <h6 className="font-bold text-green-800 dark:text-green-200 mb-3 text-lg">Output Format:</h6>
                            <div className="text-green-700 dark:text-green-300 text-base whitespace-pre-line leading-relaxed">
                              {outputFormat}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                    
                    {/* Example Section - Enhanced */}
                    {example && (
                      <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-6 mb-6">
                        <h6 className="font-bold text-yellow-800 dark:text-yellow-200 mb-3 text-lg">Example:</h6>
                        <div className="text-yellow-700 dark:text-yellow-300 text-base whitespace-pre-line leading-relaxed">
                          {example}
                        </div>
                      </div>
                    )}
                    
                    {/* Constraints Section - Enhanced */}
                    {constraints && (
                      <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg p-6 mb-6">
                        <h6 className="font-bold text-purple-800 dark:text-purple-200 mb-3 text-lg">Constraints:</h6>
                        <div className="text-purple-700 dark:text-purple-300 text-base whitespace-pre-line leading-relaxed">
                          {constraints}
                        </div>
                      </div>
                    )}
                    
                    {/* Fallback to original content if parsing fails */}
                    {!title && !description && !inputFormat && !outputFormat && !example && !constraints && (
                      <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-6">
                        <h6 className="font-bold text-yellow-800 dark:text-yellow-200 mb-3 text-lg flex items-center">
                          <Info className="w-5 h-5 mr-2" />
                          Complete Question Content:
                        </h6>
                      <MarkdownRenderer 
                          content={originalContent} 
                          language={selectedLanguage} 
                          fontSize="large" 
                          isCodeBlock={false} 
                          allowCopy={true}
                          isQuestion={true}
                            className="text-yellow-700 dark:text-yellow-300"
                        />
                      </div>
                    )}
                    
                    {/* Also show original content if some but not all sections are missing */}
                    {(title || description || inputFormat || outputFormat || example || constraints) && 
                     (!description || (!inputFormat && !outputFormat && !example)) && (
                      <div className="bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 rounded-lg p-4 mt-4">
                        <details className="cursor-pointer">
                          <summary className="font-medium text-gray-700 dark:text-gray-300 mb-2">
                            View Complete Original Content
                          </summary>
                          <MarkdownRenderer 
                              content={originalContent} 
                              language={selectedLanguage} 
                              fontSize="medium" 
                              isCodeBlock={false} 
                              allowCopy={true}
                              isQuestion={true}
                              className="text-gray-600 dark:text-gray-400 text-sm"
                          />
                        </details>
                      </div>
                    )}
                </div>
                <div className="bg-gray-50 dark:bg-gray-900 p-6 rounded-lg mb-6 shadow-sm border border-gray-200 dark:border-gray-700">
                    <div className="flex justify-between items-center mb-4"><h4 className="font-medium text-gray-900 dark:text-white text-lg">Your Code</h4></div>
                    <div className="font-mono text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg">
                        <SolutionTextarea
                          value={userCode[question.id] ?? ''}
                          onChange={(value: string) => handleCodeChange(question.id, value)}
                          className={`w-full h-96 p-4 font-mono text-sm bg-white dark:bg-gray-800 border-0 rounded-lg focus:ring-0 resize-none overflow-y-scroll ${isInteractable ? '' : 'cursor-not-allowed'}`}
                          placeholder={`Write your ${selectedLanguage.toUpperCase()} code here...`}
                          disabled={!isInteractable}
                        />
                    </div>
                </div>
                {!(testFinished && showExamAnalysis) && (
                    <div className="flex flex-wrap gap-2 mb-4">
                        <button onClick={() => handleRunCode(question.id)} className="flex items-center justify-center px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-base" disabled={areButtonsDisabled || !userCode[question.id]}>
                            {isRunningCode[question.id] || (results?.status === 'running' && results?.phases?.[0]?.name === 'Execution') ? (<><div className="animate-spin h-5 w-5 mr-2 border-2 border-white border-t-transparent rounded-full"></div> Running...</>) : (<><Play className="w-4 h-4 mr-2" /> Run Code</>)}
                        </button>
                        <button onClick={() => handleSubmitCode(question.id)} className="flex items-center justify-center px-5 py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-base" disabled={areButtonsDisabled || !userCode[question.id]}>
                            {isSubmittingCode[question.id] || results?.status === 'submitting' ? (<><div className="animate-spin h-5 w-5 mr-2 border-2 border-white border-t-transparent rounded-full"></div> Submitting...</>) : (<><Send className="w-4 h-4 mr-2" /> Submit</>)}
                        </button>
                    </div>
                )}
                {results && results.status === 'awaiting_input' && (
                    <InputField onSubmit={(input) => handleInputSubmit(question.id, input)} />
                )}
                {results && (results.status !== 'running' && results.status !== 'submitting' || results.output || (results.testResults && results.testResults.length > 0)) && (<div className="mt-6"><TestResultsDisplay results={results} /></div>)}
                {results && (results.status === 'running' || results.status === 'submitting') && !results?.output && !(results.testResults && results.testResults.length > 0) && (<div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border-2 border-blue-300 dark:border-blue-700"><p className="text-blue-700 dark:text-blue-300 animate-pulse flex items-center"><div className="animate-spin h-5 w-5 mr-2 border-2 border-blue-600 dark:border-blue-400 border-t-transparent rounded-full"></div>{results.status === 'submitting' ? 'Submitting...' : 'Running...'}</p></div>)}
            </>
        );
    };

     const renderDebugCodeContent = (question: DebugQuestion, selectedLanguage: string, isInteractable: boolean, areButtonsDisabled: boolean, results: CodeEvaluationResult | undefined) => {
        // Get the current code value (should already contain extracted buggy code from initialization)
        const codeValue = userCode[question.id] || '';
        
        // Enhanced parsing for debug content with better structure detection
        const parseDebugContent = (content: string) => {
          if (!content) return { title: '', description: '', buggyCode: '', inputFormat: '', outputFormat: '', example: '', constraints: '', originalContent: content };
          
          // More comprehensive regex patterns for debug questions
          const titlePatterns = [
            /^Title:\s*(.+?)(?:\n|$)/im,
            /^Problem:\s*(.+?)(?:\n|$)/im,
            /^Question:\s*(.+?)(?:\n|$)/im,
            /^\*\*Title\*\*:?\s*(.+?)(?:\n|$)/im,
            /^\*\*Problem\*\*:?\s*(.+?)(?:\n|$)/im,
            /^Debug\s*and\s*Correct:\s*(.+?)(?:\n|$)/im
          ];
          
          const descriptionPatterns = [
            /Description:\s*(.*?)(?:\n\s*\n|Incorrect\s*Code:|Buggy\s*Code:|Input\s*Format:|Input:|Output\s*Format:|Output:|Example:|Constraints:|```|$)/is,
            /Problem\s*Description:\s*(.*?)(?:\n\s*\n|Incorrect\s*Code:|Buggy\s*Code:|Input\s*Format:|Input:|Output\s*Format:|Output:|Example:|Constraints:|```|$)/is,
            /^\*\*Description\*\*:?\s*(.*?)(?:\n\s*\n|Incorrect\s*Code:|Buggy\s*Code:|Input\s*Format:|Input:|Output\s*Format:|Output:|Example:|Constraints:|```|$)/is,
            /Task:\s*(.*?)(?:\n\s*\n|Incorrect\s*Code:|Buggy\s*Code:|Input\s*Format:|Input:|Output\s*Format:|Output:|Example:|Constraints:|```|$)/is,
            // Fallback: content from start until code or major section
            /^(.*?)(?:\n\s*\n|Incorrect\s*Code:|Buggy\s*Code:|Input\s*Format:|Input:|Output\s*Format:|Output:|Example:|Constraints:|```|$)/is
          ];
          
          const buggyCodePatterns = [
            /(?:Incorrect\s*Code:|Buggy\s*Code:)\s*(.*?)(?:\n\s*\n|Input\s*Format:|Input:|Output\s*Format:|Output:|Example:|Constraints:|$)/is,
            /(?:Code\s*with\s*Bugs?:|Faulty\s*Code:|Wrong\s*Code:)\s*(.*?)(?:\n\s*\n|Input\s*Format:|Input:|Output\s*Format:|Output:|Example:|Constraints:|$)/is,
            /^\*\*(?:Incorrect\s*Code|Buggy\s*Code)\*\*:?\s*(.*?)(?:\n\s*\n|Input\s*Format:|Input:|Output\s*Format:|Output:|Example:|Constraints:|$)/is,
            // Look for code blocks near the beginning
            /```[\w]*\s*\n(.*?)\n```/s
          ];
          
          const inputFormatPatterns = [
            /Input\s*Format:\s*(.*?)(?:\n\s*\n|Output\s*Format:|Output:|Example:|Constraints:|$)/is,
            /Input:\s*(.*?)(?:\n\s*\n|Output\s*Format:|Output:|Example:|Constraints:|$)/is,
            /^\*\*Input\s*Format\*\*:?\s*(.*?)(?:\n\s*\n|Output\s*Format:|Output:|Example:|Constraints:|$)/is,
            /^\*\*Input\*\*:?\s*(.*?)(?:\n\s*\n|Output\s*Format:|Output:|Example:|Constraints:|$)/is
          ];
          
          const outputFormatPatterns = [
            /Output\s*Format:\s*(.*?)(?:\n\s*\n|Example:|Constraints:|$)/is,
            /Output:\s*(.*?)(?:\n\s*\n|Example:|Constraints:|$)/is,
            /^\*\*Output\s*Format\*\*:?\s*(.*?)(?:\n\s*\n|Example:|Constraints:|$)/is,
            /^\*\*Output\*\*:?\s*(.*?)(?:\n\s*\n|Example:|Constraints:|$)/is
          ];
          
          const examplePatterns = [
            /Example:\s*(.*?)(?:\n\s*\n|Constraints:|$)/is,
            /Examples:\s*(.*?)(?:\n\s*\n|Constraints:|$)/is,
            /Sample\s*Input\s*and\s*Output:\s*(.*?)(?:\n\s*\n|Constraints:|$)/is,
            /^\*\*Example\*\*:?\s*(.*?)(?:\n\s*\n|Constraints:|$)/is,
            /^\*\*Examples\*\*:?\s*(.*?)(?:\n\s*\n|Constraints:|$)/is,
            /Test\s*Case:\s*(.*?)(?:\n\s*\n|Constraints:|$)/is
          ];
          
          const constraintsPatterns = [
            /Constraints:\s*(.*?)$/is,
            /Constraint:\s*(.*?)$/is,
            /^\*\*Constraints\*\*:?\s*(.*?)$/is,
            /^\*\*Constraint\*\*:?\s*(.*?)$/is,
            /Limitations:\s*(.*?)$/is,
            /Note:\s*(.*?)$/is,
            /Notes:\s*(.*?)$/is
          ];
          
          // Helper function to find first match from multiple patterns
          const findMatch = (patterns: RegExp[]) => {
            for (const pattern of patterns) {
              const match = content.match(pattern);
              if (match && match[1] && match[1].trim()) {
                return match[1].trim();
              }
            }
            return '';
          };
          
          // Special handling for buggy code - clean markdown syntax
          const findBuggyCode = () => {
            const rawCode = findMatch(buggyCodePatterns);
            if (!rawCode) return '';
            
            // Clean up markdown code blocks and extra formatting
            return rawCode
              .replace(/^```[\w]*\s*\n?/gm, '')
              .replace(/\n?```$/gm, '')
              .replace(/^\*\*.*?\*\*:?\s*/gm, '')
              .trim();
          };
          
          // Add debugging for development
          if (process.env.NODE_ENV === 'development') {
            console.log('Parsing debug question content:', content.substring(0, 200) + '...');
          }
          
          return {
            title: findMatch(titlePatterns),
            description: findMatch(descriptionPatterns),
            buggyCode: findBuggyCode(),
            inputFormat: findMatch(inputFormatPatterns),
            outputFormat: findMatch(outputFormatPatterns),
            example: findMatch(examplePatterns),
            constraints: findMatch(constraintsPatterns),
            originalContent: content
          };
        };
        
        const { title, description, buggyCode, inputFormat, outputFormat, example, constraints, originalContent } = parseDebugContent(question.debugCorrectTask || '');
        
        return (
            <>
              <div className="bg-gray-50 dark:bg-gray-900 p-8 rounded-lg mb-6 shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
                <div className="flex justify-between items-center mb-6">
                  <h4 className="font-medium text-gray-900 dark:text-white text-xl flex items-center">
                    <Code className="w-6 h-6 mr-3 text-red-500" /> Code with Bugs:
                  </h4>
                </div>
                
                {/* Title */}
                {title && (
                  <div className="mb-6">
                    <h5 className="font-bold text-gray-900 dark:text-white text-2xl mb-3">{title}</h5>
                  </div>
                )}
                
                {/* Description Section - Enhanced */}
                {description && (
                  <div className="mb-8">
                    <div className="text-gray-700 dark:text-gray-300 leading-relaxed text-lg whitespace-pre-line">
                      {description}
                    </div>
                  </div>
                )}
                
                {/* Buggy Code Section - Enhanced */}
                {buggyCode && (
                  <div className="mb-6">
                    <h5 className="font-semibold text-red-800 dark:text-red-200 mb-4 text-lg flex items-center">
                      <XCircle className="w-5 h-5 mr-2" />
                      Incorrect Code:
                    </h5>
                    <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-6">
                      <MarkdownRenderer 
                          content={buggyCode} 
                          language={selectedLanguage} 
                          fontSize="medium" 
                          isCodeBlock={true} 
                          allowCopy={true}
                          isQuestion={true}
                          className="font-mono text-base"
                      />
                    </div>
                  </div>
                )}
                
                {/* Format Information Grid - Enhanced */}
                {(inputFormat || outputFormat) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                    {inputFormat && (
                      <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-6">
                        <h6 className="font-bold text-blue-800 dark:text-blue-200 mb-3 text-lg">Input Format:</h6>
                        <div className="text-blue-700 dark:text-blue-300 text-base whitespace-pre-line leading-relaxed">
                          {inputFormat}
                        </div>
                      </div>
                    )}
                    
                    {outputFormat && (
                      <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-6">
                        <h6 className="font-bold text-green-800 dark:text-green-200 mb-3 text-lg">Output Format:</h6>
                        <div className="text-green-700 dark:text-green-300 text-base whitespace-pre-line leading-relaxed">
                          {outputFormat}
                        </div>
                      </div>
                    )}
                  </div>
                )}
                
                {/* Example Section - Enhanced */}
                {example && (
                  <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-6 mb-6">
                    <h6 className="font-bold text-yellow-800 dark:text-yellow-200 mb-3 text-lg">Example:</h6>
                    <div className="text-yellow-700 dark:text-yellow-300 text-base whitespace-pre-line leading-relaxed">
                      {example}
                    </div>
                  </div>
                )}
                
                {/* Constraints Section - Enhanced */}
                {constraints && (
                  <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg p-6 mb-6">
                    <h6 className="font-bold text-purple-800 dark:text-purple-200 mb-3 text-lg">Constraints:</h6>
                    <div className="text-purple-700 dark:text-purple-300 text-base whitespace-pre-line leading-relaxed">
                      {constraints}
                    </div>
                  </div>
                )}
                
                {/* Fallback to original content if parsing fails */}
                {!title && !description && !buggyCode && !inputFormat && !outputFormat && !example && !constraints && (
                  <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-6">
                    <h6 className="font-bold text-yellow-800 dark:text-yellow-200 mb-3 text-lg flex items-center">
                      <Info className="w-5 h-5 mr-2" />
                      Complete Question Content:
                    </h6>
                  <MarkdownRenderer 
                      content={originalContent} 
                      language={selectedLanguage} 
                      fontSize="large" 
                      isCodeBlock={false} 
                      allowCopy={true}
                      isQuestion={true}
                        className="text-yellow-700 dark:text-yellow-300"
                    />
                  </div>
                )}
                
                {/* Also show original content if some but not all sections are missing */}
                {(title || description || buggyCode || inputFormat || outputFormat || example || constraints) && 
                 (!description || (!buggyCode && !inputFormat && !outputFormat && !example)) && (
                  <div className="bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 rounded-lg p-4 mt-4">
                    <details className="cursor-pointer">
                      <summary className="font-medium text-gray-700 dark:text-gray-300 mb-2">
                        View Complete Original Content
                      </summary>
                      <MarkdownRenderer 
                          content={originalContent} 
                          language={selectedLanguage} 
                          fontSize="medium" 
                          isCodeBlock={false} 
                          allowCopy={true}
                          isQuestion={true}
                          className="text-gray-600 dark:text-gray-400 text-sm"
                      />
                    </details>
                  </div>
                )}
              </div>
              <div className="bg-gray-50 dark:bg-gray-900 p-6 rounded-lg mb-6 shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
                <div className="flex justify-between items-center mb-4"><h4 className="font-medium text-gray-900 dark:text-white text-lg">Your Fixed Solution</h4></div>
                <div className="font-mono text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg">
                  <SolutionTextarea
                    value={codeValue}
                    onChange={(value: string) => handleCodeChange(question.id, value)}
                    className={`w-full h-96 p-4 font-mono text-sm bg-white dark:bg-gray-800 border-0 rounded-lg focus:ring-0 resize-none overflow-y-scroll ${isInteractable ? '' : 'cursor-not-allowed'}`}
                    placeholder={`Fix the bugs in the code above...`}
                    disabled={!isInteractable}
                  />
                </div>
              </div>
              {!(testFinished && showExamAnalysis) && (
                  <div className="flex flex-wrap gap-2 mb-4">
                    <button onClick={() => handleRunCode(question.id)} className="flex items-center justify-center px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-base" disabled={areButtonsDisabled || !codeValue}>
                      {isRunningCode[question.id] || (results?.status === 'running' && results?.phases?.[0]?.name === 'Execution') ? (<><div className="animate-spin h-5 w-5 mr-2 border-2 border-white border-t-transparent rounded-full"></div> Running...</>) : (<><Play className="w-4 h-4 mr-2" /> Run Code</>)}
                    </button>
                    <button onClick={() => handleSubmitCode(question.id)} className="flex items-center justify-center px-5 py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-base" disabled={areButtonsDisabled || !codeValue}>
                      {isSubmittingCode[question.id] || results?.status === 'submitting' ? (<><div className="animate-spin h-5 w-5 mr-2 border-2 border-white border-t-transparent rounded-full"></div> Submitting...</>) : (<><Send className="w-4 h-4 mr-2" /> Submit</>)}
                    </button>
                  </div>
              )}
              {results && results.status === 'awaiting_input' && (
                <InputField onSubmit={(input) => handleInputSubmit(question.id, input)} />
              )}
             {results && (results.status !== 'running' && results.status !== 'submitting' || results.output || (results.testResults && results.testResults.length > 0)) && (<div className="mt-6"><TestResultsDisplay results={results} /></div>)}
             {results && (results.status === 'running' || results.status === 'submitting') && !results?.output && !(results.testResults && results.testResults.length > 0) && (<div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border-2 border-blue-300 dark:border-blue-700"><p className="text-blue-700 dark:text-blue-300 animate-pulse flex items-center"><div className="animate-spin h-5 w-5 mr-2 border-2 border-blue-600 dark:border-blue-400 border-t-transparent rounded-full"></div>{results.status === 'submitting' ? 'Submitting...' : 'Running...'}</p></div>)}
          </>
          );
     };

     const renderTraceContent = (question: TraceQuestion, isInteractable: boolean, isSubmitAnswerDisabled: boolean, results: CodeEvaluationResult | undefined) => {
        // Enhanced parsing for trace content with better structure detection
        const parseTraceContent = (content: string) => {
          if (!content) return { title: '', description: '', code: '', inputFormat: '', outputFormat: '', example: '', originalContent: content };
          
          // More comprehensive regex patterns for trace questions
          const titlePatterns = [
            /^Title:\s*(.+?)(?:\n|$)/im,
            /^Problem:\s*(.+?)(?:\n|$)/im,
            /^Question:\s*(.+?)(?:\n|$)/im,
            /^\*\*Title\*\*:?\s*(.+?)(?:\n|$)/im,
            /^\*\*Problem\*\*:?\s*(.+?)(?:\n|$)/im,
            /^Trace\s*and\s*Find\s*Output:\s*(.+?)(?:\n|$)/im
          ];
          
          const descriptionPatterns = [
            /Description:\s*(.*?)(?:\n\s*\n|Code\s*to\s*trace:|Trace\s*the\s*following:|Given\s*code:|Input\s*Format:|Input:|Output\s*Format:|Output:|Example:|```|$)/is,
            /Problem\s*Description:\s*(.*?)(?:\n\s*\n|Code\s*to\s*trace:|Trace\s*the\s*following:|Given\s*code:|Input\s*Format:|Input:|Output\s*Format:|Output:|Example:|```|$)/is,
            /^\*\*Description\*\*:?\s*(.*?)(?:\n\s*\n|Code\s*to\s*trace:|Trace\s*the\s*following:|Given\s*code:|Input\s*Format:|Input:|Output\s*Format:|Output:|Example:|```|$)/is,
            /Task:\s*(.*?)(?:\n\s*\n|Code\s*to\s*trace:|Trace\s*the\s*following:|Given\s*code:|Input\s*Format:|Input:|Output\s*Format:|Output:|Example:|```|$)/is,
            /What\s*is\s*the\s*output\s*of\s*the\s*following\s*code[?:]?\s*(.*?)(?:\n\s*\n|Code\s*to\s*trace:|Trace\s*the\s*following:|Given\s*code:|Input\s*Format:|Input:|Output\s*Format:|Output:|Example:|```|$)/is,
            /What\s*is\s*the\s*output\s*of:\s*(.*?)(?:\n\s*\n|Code\s*to\s*trace:|Trace\s*the\s*following:|Given\s*code:|Input\s*Format:|Input:|Output\s*Format:|Output:|Example:|```|$)/is,
            // For questions that start with explanation/context before showing code
            /^([^`]*?)(?:\n\s*(?:Code\s*to\s*trace:|Trace\s*the\s*following:|Given\s*code:|```[\w]*\s*\n))/is,
            // Fallback: extract any meaningful text before code sections
            /^((?:(?!Code\s*to\s*trace:|Trace\s*the\s*following:|Given\s*code:|```[\w]*\s*\n).{10,})*?)(?:Code\s*to\s*trace:|Trace\s*the\s*following:|Given\s*code:|```[\w]*\s*\n|$)/is
          ];
          
          const codePatterns = [
            // Look for code blocks first (most specific)
            /```[\w]*\s*\n(.*?)\n```/gs,
            // Look for code after specific headers - don't stop at Input: if it's clearly part of code
            /(?:Code\s*to\s*trace:|Trace\s*the\s*following\s*code:|Given\s*code:)\s*\n?(.*?)(?:\n\s*\n(?:Output\s*Format:|Output:|Example:|Your\s*Answer:|$))/is,
            /^\*\*Code\s*to\s*trace\*\*:?\s*\n?(.*?)(?:\n\s*\n(?:Output\s*Format:|Output:|Example:|Your\s*Answer:|$))/is,
            /^\*\*Code\*\*:?\s*\n?(.*?)(?:\n\s*\n(?:Output\s*Format:|Output:|Example:|Your\s*Answer:|$))/is,
            // Look for indented code blocks (common in plain text)
            /\n(\s{4,}.*(?:\n\s{4,}.*)*)/s,
            // Look for code that appears to be Python/programming syntax - more comprehensive
            /((?:def\s+\w+|class\s+\w+|if\s+.*:|for\s+.*:|while\s+.*:|print\s*\(|input\s*\(|import\s+\w+|from\s+\w+|Node\*?|struct\s+\w+|int\s+\w+|void\s+\w+).*(?:\n.*)*?)(?:\n\s*\n(?:Output\s*Format:|Output:|Example:|Your\s*Answer:|$))/is,
            // Fallback: look for content between sections that looks like code
            /(?:Description:.*?)?\n\n((?:(?!Output\s*Format:|Output:|Example:|Your\s*Answer:).|\n)*?)(?:\n(?:Output\s*Format:|Output:|Example:|Your\s*Answer:|$))/is
          ];
          
          const inputFormatPatterns = [
            // Only match input sections that clearly describe input format, not code
            /Input\s*Format:\s*([^{};=\(\)\[\]]+?)(?:\n\s*\n|Output\s*Format:|Output:|Expected\s*Output:|Example:|$)/is,
            /^\*\*Input\s*Format\*\*:?\s*([^{};=\(\)\[\]]+?)(?:\n\s*\n|Output\s*Format:|Output:|Expected\s*Output:|Example:|$)/is,
            /Given\s*input:\s*([^{};=\(\)\[\]]+?)(?:\n\s*\n|Output\s*Format:|Output:|Expected\s*Output:|Example:|$)/is,
            // Match input values like "If x = 7" but not code
            /If\s+[\w_]+\s*=\s*([^{};=\(\)\[\]]+?)(?:\n|$)/im
          ];
          
          const outputFormatPatterns = [
            /Output\s*Format:\s*(.*?)(?:\n\s*\n|Example:|$)/is,
            /Output:\s*(.*?)(?:\n\s*\n|Example:|$)/is,
            /Expected\s*Output:\s*(.*?)(?:\n\s*\n|Example:|$)/is,
            /^\*\*Output\s*Format\*\*:?\s*(.*?)(?:\n\s*\n|Example:|$)/is,
            /^\*\*Output\*\*:?\s*(.*?)(?:\n\s*\n|Example:|$)/is,
            /^\*\*Expected\s*Output\*\*:?\s*(.*?)(?:\n\s*\n|Example:|$)/is
          ];
          
          const examplePatterns = [
            /Example:\s*(.*?)$/is,
            /Examples:\s*(.*?)$/is,
            /Sample\s*Input\s*and\s*Output:\s*(.*?)$/is,
            /^\*\*Example\*\*:?\s*(.*?)$/is,
            /^\*\*Examples\*\*:?\s*(.*?)$/is,
            /Test\s*Case:\s*(.*?)$/is,
            /Sample\s*Run:\s*(.*?)$/is
          ];
          
          // Helper function to find first match from multiple patterns
          const findMatch = (patterns: RegExp[]) => {
            for (const pattern of patterns) {
              const match = content.match(pattern);
              if (match && match[1] && match[1].trim()) {
                return match[1].trim();
              }
            }
            return '';
          };
          
          // Enhanced code extraction with better cleaning
          const findCode = () => {
            // Try patterns in order of specificity
            for (const pattern of codePatterns) {
              const match = content.match(pattern);
              if (match && match[1] && match[1].trim()) {
                let rawCode = match[1].trim();
                
                // Clean up markdown code blocks and extra formatting
                rawCode = rawCode
                  .replace(/^```[\w]*\s*\n?/gm, '')
                  .replace(/\n?```$/gm, '')
                  .replace(/^\*\*.*?\*\*:?\s*/gm, '')
                  .replace(/^Code\s*to\s*trace:\s*/gim, '')
                  .replace(/^Trace\s*the\s*following\s*code:\s*/gim, '')
                  .replace(/^Given\s*code:\s*/gim, '')
                  .trim();
                
                // If this looks like actual code (has programming keywords or structure), use it
                if (rawCode.length > 10 && (
                  /(?:def\s+\w+|class\s+\w+|if\s+.*:|for\s+.*:|while\s+.*:|print\s*\(|input\s*\(|import\s+\w+|from\s+\w+|=\s*.*|return\s+|#.*)/i.test(rawCode) ||
                  /^\s*[\w_]+\s*\(\s*.*\s*\)\s*$/m.test(rawCode) ||
                  /^\s*[\w_]+\s*=\s*.*$/m.test(rawCode)
                )) {
                  return rawCode;
                }
              }
            }
            
            // If no good code found, try to extract anything that looks code-like
            const lines = content.split('\n');
            const codeLines: string[] = [];
            let inCodeSection = false;
            
            for (const line of lines) {
              const trimmedLine = line.trim();
              
              // Start code section indicators
              if (/(?:code\s*to\s*trace|trace\s*the\s*following|given\s*code|^```)/i.test(trimmedLine)) {
                inCodeSection = true;
                continue;
              }
              
              // End code section indicators
              if (inCodeSection && (/^(?:input|output|example|```$)/i.test(trimmedLine) || (!trimmedLine && codeLines.length > 0))) {
                break;
              }
              
              // Collect code lines
              if (inCodeSection && trimmedLine) {
                codeLines.push(line);
              }
            }
            
            return codeLines.length > 0 ? codeLines.join('\n').trim() : '';
          };
          
          // Add debugging for development
          if (process.env.NODE_ENV === 'development') {
            console.log('Parsing trace question content:', content.substring(0, 200) + '...');
          }
          
          return {
            title: findMatch(titlePatterns),
            description: findMatch(descriptionPatterns),
            code: findCode(),
            inputFormat: findMatch(inputFormatPatterns),
            outputFormat: findMatch(outputFormatPatterns),
            example: findMatch(examplePatterns),
            originalContent: content
          };
        };
        
        const { title, description, code, inputFormat, outputFormat, example, originalContent } = parseTraceContent(question.traceFindOutputTask || '');
        
          return (
               <>
                 <div className="bg-gray-50 dark:bg-gray-900 p-8 rounded-lg mb-6 shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
                   <h4 className="font-medium text-gray-900 dark:text-white text-xl mb-6 flex items-center">
                     <Terminal className="w-6 h-6 mr-3 text-purple-500" /> Code to Analyze:
                   </h4>
                   
                   {/* Title */}
                   {title && (
                     <div className="mb-6">
                       <h5 className="font-bold text-gray-900 dark:text-white text-2xl mb-3">{title}</h5>
                     </div>
                   )}
                   
                   {/* Description - Enhanced */}
                   {description && (
                     <div className="mb-8">
                       <h5 className="font-bold text-gray-800 dark:text-gray-200 mb-4 text-xl">Description:</h5>
                       <div className="bg-gray-100 dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg p-6">
                         <div className="text-gray-700 dark:text-gray-300 leading-relaxed text-lg whitespace-pre-line">
                           {description}
                         </div>
                       </div>
                     </div>
                   )}
                   

                   
                   {/* Format Information Grid - Enhanced */}
                   {(inputFormat || outputFormat) && (
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                       {inputFormat && (
                         <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-6">
                           <h6 className="font-bold text-blue-800 dark:text-blue-200 mb-3 text-lg">Input:</h6>
                           <div className="text-blue-700 dark:text-blue-300 text-base whitespace-pre-line leading-relaxed">
                             {inputFormat}
                           </div>
                         </div>
                       )}
                       
                       {outputFormat && (
                         <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-6">
                           <h6 className="font-bold text-green-800 dark:text-green-200 mb-3 text-lg">Expected Output:</h6>
                           <div className="text-green-700 dark:text-green-300 text-base whitespace-pre-line leading-relaxed">
                             {outputFormat}
                           </div>
                         </div>
                       )}
                     </div>
                   )}
                   
                   {/* Example Section - Enhanced */}
                   {example && (
                     <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-6 mb-6">
                       <h6 className="font-bold text-yellow-800 dark:text-yellow-200 mb-3 text-lg">Example:</h6>
                       <div className="text-yellow-700 dark:text-yellow-300 text-base whitespace-pre-line leading-relaxed">
                         {example}
                       </div>
                     </div>
                   )}
                   
                   {/* Fallback to original content if parsing completely fails */}
                   {!title && !description && !code && !inputFormat && !outputFormat && !example && (
                     <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-6">
                       <h6 className="font-bold text-yellow-800 dark:text-yellow-200 mb-3 text-lg flex items-center">
                         <Info className="w-5 h-5 mr-2" />
                         Question Content:
                       </h6>
                     <MarkdownRenderer 
                         content={originalContent} 
                         language={question.language || 'python'} 
                         fontSize="large" 
                           isCodeBlock={false} 
                         allowCopy={true}
                         isQuestion={true}
                           className="text-yellow-700 dark:text-yellow-300"
                       />
                     </div>
                   )}
                 </div>
                 <div className="bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 p-8 rounded-xl mb-6 shadow-lg border-2 border-green-200 dark:border-green-700">
                   <h4 className="font-bold text-green-800 dark:text-green-200 text-xl mb-6 flex items-center">
                     <Terminal className="w-6 h-6 mr-3" /> Your Answer:
                   </h4>
                   <div className="bg-white dark:bg-gray-800 border-2 border-green-300 dark:border-green-600 rounded-xl shadow-inner">
                     <SolutionTextarea
                       value={userTextAnswers[question.id] ?? ''}
                       onChange={(value: string) => handleTextAnswerChange(question.id, value)}
                       className={`w-full h-24 p-6 font-mono text-xl border-0 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-4 focus:ring-green-500/50 resize-none ${isInteractable ? '' : 'cursor-not-allowed'}`}
                       placeholder="Type the exact final output value here..."
                       disabled={!isInteractable}
                     />
                   </div>
                   <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                     <p className="text-blue-700 dark:text-blue-300 text-base leading-relaxed">
                       <Info className="inline-block w-5 h-5 mr-2"/> 
                       <strong>Instructions:</strong> Enter only the final output value that would be produced by the code. 
                       Make sure to match the exact format including spacing, capitalization, and punctuation.
                     </p>
                   </div>
                 </div>
                 {!(testFinished && showExamAnalysis) && (
                     <div className="flex flex-wrap gap-2 mb-4">
                       <button onClick={() => handleSubmitAnswer(question.id)} className={`flex items-center justify-center px-5 py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-base`} disabled={isSubmitAnswerDisabled || results?.status === 'submitting'}>
                         {results?.status === 'submitting' ? (<><div className="animate-spin h-5 w-5 mr-2 border-2 border-white border-t-transparent rounded-full"></div> Submitting...</>) : (<><Send className="w-4 h-4 mr-2" /> Submit Answer</>)}
                       </button>
                     </div>
                 )}
                 {results && (results.status !== 'running' && results.status !== 'submitting' || results.output || (results.testResults && results.testResults.length > 0)) && (<div className="mt-6"><TestResultsDisplay results={results} /></div>)}
                 {results && (results.status === 'running' || results.status === 'submitting') && !results?.output && !(results.testResults && results.testResults.length > 0) && (<div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border-2 border-blue-300 dark:border-blue-700"><p className="text-blue-700 dark:text-blue-300 animate-pulse flex items-center"><div className="animate-spin h-5 w-5 mr-2 border-2 border-blue-600 dark:border-blue-400 border-t-transparent rounded-full"></div>{results.status === 'submitting' ? 'Submitting...' : 'Running trace check...'}</p></div>)}
               </>
          );
     };

     const renderMcqContent = (question: MCQQuestion, isInteractable: boolean, isSubmitAnswerDisabled: boolean, results: CodeEvaluationResult | undefined) => {
        const mcqResults = compilerResults[question.id];
        
        // Enhanced MCQ solution parsing with multiple format support
        const parseMcqSolution = (solution: string) => {
          if (!solution) return { options: [], correctAnswer: '', questionText: '' };
          
          // Try multiple parsing strategies
          
          // Strategy 1: "A) option1 | B) option2 | C) option3 | D) option4 answer:C"
          let parts = solution.split(/\s+answer:\s*/i);
          if (parts.length >= 2) {
            const optionsText = parts[0].trim();
            const correctAnswer = parts[1].trim();
            
            // Split options by "|" and clean them up
            const options = optionsText.split('|').map(option => option.trim()).filter(option => option.length > 0);
            
            if (options.length > 0) {
              return { options, correctAnswer, questionText: '' };
            }
          }
          
          // Strategy 2: Look for options without explicit "answer:" separator
          // Format: "A) option1 | B) option2 | C) option3 | D) option4"
          const pipeOptions = solution.split('|').map(option => option.trim()).filter(option => option.length > 0);
          if (pipeOptions.length >= 2) {
            // Try to extract answer from the last option or look for patterns
            const lastOption = pipeOptions[pipeOptions.length - 1];
            const answerMatch = lastOption.match(/answer:\s*([A-Z])/i);
            if (answerMatch) {
              const correctAnswer = answerMatch[1].toUpperCase();
              const cleanOptions = pipeOptions.slice(0, -1);
              cleanOptions.push(lastOption.replace(/\s*answer:\s*[A-Z]/i, '').trim());
              return { options: cleanOptions.filter(opt => opt.length > 0), correctAnswer, questionText: '' };
            }
            return { options: pipeOptions, correctAnswer: '', questionText: '' };
          }
          
          // Strategy 3: Look for newline-separated options
          const lineOptions = solution.split('\n').map(line => line.trim()).filter(line => line.length > 0 && /^[A-Z]\)/.test(line));
          if (lineOptions.length >= 2) {
            // Look for answer indication
            const answerMatch = solution.match(/answer:\s*([A-Z])/i) || solution.match(/correct:\s*([A-Z])/i);
            const correctAnswer = answerMatch ? answerMatch[1].toUpperCase() : '';
            return { options: lineOptions, correctAnswer, questionText: '' };
          }
          
          // Strategy 4: Fallback - no clear options found
          return { options: [], correctAnswer: '', questionText: '' };
        };
        
        const { options, correctAnswer } = parseMcqSolution(question.answer || '');
        const selectedAnswer = userTextAnswers[question.id] ?? '';
        
        // Get the actual question text - for MCQ, the question field contains the question
        const questionText = question.question || 'Question text not available';
        
        return (
            <>
                {/* Options Display */}
                {options.length > 0 ? (
                  <div className="bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 p-8 rounded-xl mb-6 shadow-lg border-2 border-purple-200 dark:border-purple-700">
                    <h4 className="font-bold text-purple-800 dark:text-purple-200 text-xl mb-6 flex items-center">
                      <HelpCircle className="w-6 h-6 mr-3" />
                      Select Your Answer:
                    </h4>
                    <div className="space-y-4">
                      {options.map((option, index) => {
                        const optionMatch = option.match(/^([A-Z])\)\s*(.+)$/);
                        const optionLetter = optionMatch ? optionMatch[1] : String.fromCharCode(65 + index);
                        const optionText = optionMatch ? optionMatch[2] : option.replace(/^[A-Z]\)\s*/, '');
                        const isSelected = selectedAnswer === optionLetter || selectedAnswer === optionLetter.toLowerCase();
                        
                        return (
                          <motion.button
                            key={index}
                            type="button"
                            onClick={() => isInteractable ? handleTextAnswerChange(question.id, optionLetter) : undefined}
                            disabled={!isInteractable}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.3, delay: index * 0.1 }}
                            className={`w-full p-5 text-left rounded-xl border-2 transition-all duration-200 text-base ${
                              isSelected
                                ? 'border-purple-500 bg-purple-100 dark:bg-purple-900/30 text-purple-800 dark:text-purple-200 shadow-md transform scale-[1.02]'
                                : isInteractable
                                  ? 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-purple-300 dark:hover:border-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/10 text-gray-700 dark:text-gray-300'
                                  : 'border-gray-200 dark:border-gray-700 bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500 cursor-not-allowed'
                            }`}
                          >
                            <div className="flex items-center">
                              <div className={`w-8 h-8 rounded-full border-2 mr-4 flex items-center justify-center text-sm font-bold ${
                                isSelected
                                  ? 'border-purple-500 bg-purple-500 text-white'
                                  : 'border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400'
                              }`}>
                                {isSelected ? '✓' : optionLetter}
                              </div>
                              <span className="flex-1 text-lg">{optionLetter}) {optionText}</span>
                            </div>
                          </motion.button>
                        );
                      })}
                    </div>
                    
                    {selectedAnswer && (
                      <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                        <p className="text-blue-700 dark:text-blue-300 text-base flex items-center">
                          <Info className="inline-block w-5 h-5 mr-2"/> 
                          <strong>Selected:</strong> {selectedAnswer}
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  // Fallback for questions without parsed options - show the raw data and allow manual input
                  <div className="bg-gray-50 dark:bg-gray-900 p-6 rounded-lg mb-6 shadow-sm border border-gray-200 dark:border-gray-700">
                    <h4 className="font-medium text-gray-900 dark:text-white text-lg mb-4">Multiple Choice Question</h4>
                    
                    {/* Show the raw answer data in a more readable format */}
                    <div className="mb-4 p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
                      <p className="text-yellow-700 dark:text-yellow-300 text-sm mb-2">
                        <Info className="inline-block w-4 h-4 mr-2"/> 
                        Options format not recognized. Raw solution data:
                      </p>
                      <div className="bg-white dark:bg-gray-800 p-3 rounded border border-yellow-300 dark:border-yellow-700 max-h-32 overflow-y-auto">
                        <pre className="text-xs text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                          {question.answer || 'No answer data available'}
                        </pre>
                      </div>
                      <p className="text-yellow-600 dark:text-yellow-400 text-xs mt-2">
                        Expected format: "A) option1 | B) option2 | C) option3 | D) option4 answer:C"
                      </p>
                    </div>
                    
                    <h5 className="font-medium text-gray-900 dark:text-white text-base mb-2">Your Answer:</h5>
                    <div className="font-mono text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg">
                      <SolutionTextarea
                        className={`w-full h-20 p-4 font-mono text-base border border-gray-300 dark:border-gray-600 rounded bg-gray-100 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-purple-500 focus:border-purple-500 resize-none ${isInteractable ? '' : 'cursor-not-allowed'}`}
                        value={userTextAnswers[question.id] ?? ''}
                        onChange={(value: string) => handleTextAnswerChange(question.id, value)}
                        placeholder="Enter your answer here (e.g., 'A', 'B', 'C', or 'D')..."
                        disabled={!isInteractable}
                      />
                    </div>
                  </div>
                )}

               {!(testFinished && showExamAnalysis) && (
                   <div className="flex flex-wrap gap-2 mb-4">
                     <button 
                       onClick={() => handleSubmitAnswer(question.id)} 
                       className={`flex items-center justify-center px-5 py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-base`} 
                       disabled={isSubmitAnswerDisabled || mcqResults?.status === 'submitting'}
                     >
                         {mcqResults?.status === 'submitting' ? (
                           <>
                             <div className="animate-spin h-5 w-5 mr-2 border-2 border-white border-t-transparent rounded-full"></div> 
                             Submitting...
                           </>
                         ) : (
                           <>
                             <Send className="w-4 h-4 mr-2" /> 
                             Submit Answer
                           </>
                         )}
                     </button>
                   </div>
               )}
               
                {mcqResults && (mcqResults.status !== 'running' && mcqResults.status !== 'submitting' || mcqResults.summary) && (
                   <div className="mt-6">
                       <div className={`p-4 rounded-lg border-2 ${mcqResults?.isCorrect ? 'bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-200 border-green-200 dark:border-green-700' : 'bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-200 border-red-200 dark:border-red-700'}`}>
                           <p className="font-semibold flex items-center mb-2">
                             {mcqResults?.isCorrect ? <CheckCircle className="h-5 w-5 mr-2" /> : <XCircle className="h-5 w-5 mr-2" />}
                             {mcqResults?.isCorrect ? 'Correct answer!' : 'Incorrect answer'}
                           </p>
                           {!mcqResults?.isCorrect && (
                             <div className="mt-2 text-sm">
                               <p><strong>Your Answer:</strong> {selectedAnswer || 'No answer selected'}</p>
                               {correctAnswer && (
                                 <p><strong>Correct Answer:</strong> {correctAnswer}</p>
                               )}
                               {!correctAnswer && question.answer && (
                                 <div className="mt-2">
                                   <p><strong>Solution Information:</strong></p>
                                   <div className="bg-gray-100 dark:bg-gray-800 p-2 rounded text-xs mt-1">
                                     {question.answer}
                                   </div>
                                 </div>
                               )}
                             </div>
                           )}
                           {mcqResults?.isCorrect && selectedAnswer && (
                             <p className="text-sm">
                               <strong>Your Answer:</strong> {selectedAnswer}
                             </p>
                           )}
                           {mcqResults?.error && (
                             <p className="mt-2 text-sm opacity-75">Error: {mcqResults.error}</p>
                           )}
                       </div>
                   </div>
                )}
                
                {mcqResults && (mcqResults.status === 'running' || mcqResults.status === 'submitting') && !mcqResults?.summary && (
                  <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border-2 border-blue-300 dark:border-blue-700">
                    <p className="text-blue-700 dark:text-blue-300 animate-pulse flex items-center">
                      <div className="animate-spin h-5 w-5 mr-2 border-2 border-blue-600 dark:border-blue-400 border-t-transparent rounded-full"></div>
                      Checking answer...
                    </p>
                  </div>
                )}
            </>
           );
     };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 pb-12 select-none custom-scrollbar" onCopy={handleCopy} onPaste={handlePaste} onContextMenu={handleContextMenu} onKeyDown={handleKeyDown}>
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

      <div className="max-w-6xl mx-auto px-2 sm:px-6 lg:px-12 pt-24">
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