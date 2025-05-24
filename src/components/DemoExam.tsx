import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, ArrowRight, ArrowLeft, X, Code, FileText, Shield, AlertTriangle } from 'lucide-react';

interface Question {
  id: number;
  type: 'mcq' | 'coding' | 'written';
  question: string;
  options?: string[];
  correct?: string;
  explanation?: string;
  codeTemplate?: string;
  testCases?: { input: string; output: string }[];
}

const questions: Question[] = [
  {
    id: 1,
    type: 'mcq',
    question: "What is the output of print(type([]))?",
    options: ["<class 'list'>", "<class 'array'>", "<class 'tuple'>", "<class 'set'>"],
    correct: "<class 'list'>",
    explanation: "In Python, [] creates an empty list. The type() function returns the type of an object, which for a list is <class 'list'>."
  },
  {
    id: 2,
    type: 'mcq',
    question: "Which of the following is a valid Python decorator syntax?",
    options: ["@decorator", "#decorator", "$decorator", "&decorator"],
    correct: "@decorator",
    explanation: "In Python, decorators are defined using the @ symbol followed by the decorator name."
  },
  {
    id: 3,
    type: 'coding',
    question: "Write a function that returns the factorial of a number using recursion.",
    codeTemplate: `def factorial(n):
    # Your code here
    pass

# Example usage:
# factorial(5) should return 120`,
    testCases: [
      { input: "factorial(5)", output: "120" },
      { input: "factorial(0)", output: "1" }
    ]
  },
  {
    id: 4,
    type: 'written',
    question: "Explain the concept of Python's Global Interpreter Lock (GIL) and its impact on multi-threaded applications.",
  },
  {
    id: 5,
    type: 'mcq',
    question: "What is the time complexity of searching an element in a Python dictionary?",
    options: ["O(1) average case", "O(n)", "O(log n)", "O(n log n)"],
    correct: "O(1) average case",
    explanation: "Python dictionaries are implemented as hash tables, providing constant-time O(1) lookup on average."
  }
];

interface DemoExamProps {
  onClose: () => void;
}

const DemoExam: React.FC<DemoExamProps> = ({ onClose }) => {
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [timeLeft, setTimeLeft] = useState(1800); // 30 minutes
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [showResults, setShowResults] = useState(false);
  const [codeAnswer, setCodeAnswer] = useState('');
  const [writtenAnswer, setWrittenAnswer] = useState('');
  const [securityViolation, setSecurityViolation] = useState(false);
  const [examId] = useState(`EXAM-${Math.random().toString(36).substr(2, 9)}`);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setShowResults(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const handleKeyDown = (e: KeyboardEvent) => {
      // Prevent keyboard shortcuts
      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key === 'c' || e.key === 'v' || e.key === 'x' || e.key === 'a')
      ) {
        e.preventDefault();
        setSecurityViolation(true);
        return false;
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      return false;
    };

    const handleSelectionChange = () => {
      const selection = window.getSelection();
      if (selection) selection.removeAllRanges();
    };

    // Add event listeners
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('selectionchange', handleSelectionChange);
    
    // Disable drag and drop
    document.addEventListener('dragstart', (e) => e.preventDefault());
    document.addEventListener('drop', (e) => e.preventDefault());

    return () => {
      clearInterval(timer);
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('selectionchange', handleSelectionChange);
    };
  }, []);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleAnswer = (answer: string) => {
    setAnswers({ ...answers, [questions[currentQuestion].id]: answer });
  };

  const handleNext = () => {
    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion(prev => prev + 1);
    } else {
      setShowResults(true);
    }
  };

  const handlePrevious = () => {
    if (currentQuestion > 0) {
      setCurrentQuestion(prev => prev - 1);
    }
  };

  const calculateScore = () => {
    let correct = 0;
    questions.forEach(q => {
      if (q.type === 'mcq' && q.correct === answers[q.id]) {
        correct++;
      }
    });
    return (correct / questions.filter(q => q.type === 'mcq').length) * 100;
  };

  const renderQuestion = () => {
    const question = questions[currentQuestion];

    switch (question.type) {
      case 'mcq':
        return (
          <div className="space-y-4">
            <p className="text-lg font-medium text-gray-900 dark:text-white select-none">
              {question.question}
            </p>
            <div className="space-y-3">
              {question.options?.map((option, index) => (
                <button
                  key={index}
                  onClick={() => handleAnswer(option)}
                  className={`w-full p-4 text-left rounded-xl border-2 transition-all select-none
                    ${answers[question.id] === option
                      ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                      : 'border-gray-200 dark:border-gray-700 hover:border-indigo-300 dark:hover:border-indigo-600'
                    }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        );

      case 'coding':
        return (
          <div className="space-y-4">
            <p className="text-lg font-medium text-gray-900 dark:text-white select-none">
              {question.question}
            </p>
            <div className="bg-gray-900 rounded-xl p-4">
              <textarea
                value={codeAnswer}
                onChange={(e) => setCodeAnswer(e.target.value)}
                className="w-full h-64 bg-gray-800 text-white font-mono p-4 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="Write your code here..."
                spellCheck="false"
              />
            </div>
            {question.testCases && (
              <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-xl select-none">
                <h4 className="font-medium text-gray-900 dark:text-white mb-2">Test Cases:</h4>
                {question.testCases.map((test, index) => (
                  <div key={index} className="text-sm text-gray-600 dark:text-gray-400">
                    <span className="font-mono">Input: {test.input}</span>
                    <span className="font-mono ml-4">Expected Output: {test.output}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );

      case 'written':
        return (
          <div className="space-y-4">
            <p className="text-lg font-medium text-gray-900 dark:text-white select-none">
              {question.question}
            </p>
            <textarea
              value={writtenAnswer}
              onChange={(e) => setWrittenAnswer(e.target.value)}
              className="w-full h-64 border-2 border-gray-200 dark:border-gray-700 rounded-xl p-4 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              placeholder="Write your answer here..."
            />
          </div>
        );

      default:
        return null;
    }
  };

  if (securityViolation) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white dark:bg-gray-800 rounded-xl p-8 max-w-md text-center">
          <AlertTriangle className="h-16 w-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
            Security Violation Detected
          </h2>
          <p className="text-gray-600 dark:text-gray-400 mb-6">
            Attempting to copy, paste, or use keyboard shortcuts is not allowed during the exam.
          </p>
          <button
            onClick={onClose}
            className="bg-red-500 text-white px-6 py-2 rounded-lg hover:bg-red-600 transition-colors"
          >
            Close Exam
          </button>
        </div>
      </div>
    );
  }

  if (showResults) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white dark:bg-gray-800 rounded-xl p-8 max-w-2xl w-full">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Demo Exam Results</h2>
            <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
              <X className="h-6 w-6" />
            </button>
          </div>

          <div className="space-y-6">
            <div className="bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-indigo-900/20 dark:to-purple-900/20 rounded-xl p-6">
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                Multiple Choice Questions
              </h3>
              <p className="text-3xl font-bold text-indigo-600 dark:text-indigo-400">
                {calculateScore()}%
              </p>
              <p className="text-gray-600 dark:text-gray-400">Score on MCQ section</p>
            </div>

            <div className="bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-indigo-900/20 dark:to-purple-900/20 rounded-xl p-6">
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                Coding Challenge
              </h3>
              <p className="text-gray-600 dark:text-gray-400">Your solution has been recorded</p>
              <pre className="mt-2 bg-gray-800 text-white p-4 rounded-lg overflow-x-auto">
                {codeAnswer || "No solution submitted"}
              </pre>
            </div>

            <div className="bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-indigo-900/20 dark:to-purple-900/20 rounded-xl p-6">
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                Written Response
              </h3>
              <p className="text-gray-600 dark:text-gray-400">Your explanation has been recorded</p>
              <div className="mt-2 bg-gray-50 dark:bg-gray-900 p-4 rounded-lg">
                {writtenAnswer || "No response submitted"}
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white py-3 px-6 rounded-xl hover:from-indigo-700 hover:to-purple-700 transition-all"
            >
              Close Demo
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-4xl overflow-hidden relative select-none"
        >
          <div className="sticky top-0 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 p-4 z-10">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">Demo Exam</h2>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Question {currentQuestion + 1} of {questions.length}
                </p>
              </div>
              <div className="flex items-center space-x-4">
                <div className="bg-indigo-50 dark:bg-indigo-900/20 px-4 py-2 rounded-lg">
                  <Clock className="h-5 w-5 text-indigo-600 dark:text-indigo-400 inline mr-2" />
                  <span className="font-mono text-indigo-600 dark:text-indigo-400">
                    {formatTime(timeLeft)}
                  </span>
                </div>
                <button
                  onClick={onClose}
                  className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex gap-2 mt-4 overflow-x-auto pb-2">
              {questions.map((_, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentQuestion(index)}
                  className={`min-w-[2rem] h-8 rounded-lg flex items-center justify-center text-sm
                    ${currentQuestion === index
                      ? 'bg-indigo-600 text-white'
                      : answers[questions[index].id]
                      ? 'bg-green-100 dark:bg-green-900/20 text-green-600 dark:text-green-400'
                      : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
                    }`}
                >
                  {index + 1}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 sm:p-6">
            {renderQuestion()}

            <div className="flex justify-between mt-8">
              <button
                onClick={handlePrevious}
                className={`flex items-center px-4 py-2 rounded-lg transition-colors
                  ${currentQuestion > 0
                    ? 'bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600'
                    : 'opacity-50 cursor-not-allowed bg-gray-100 dark:bg-gray-700'
                  }`}
                disabled={currentQuestion === 0}
              >
                <ArrowLeft className="h-5 w-5 mr-2" />
                Previous
              </button>
              <button
                onClick={handleNext}
                className="flex items-center px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
              >
                {currentQuestion === questions.length - 1 ? 'Finish' : 'Next'}
                <ArrowRight className="h-5 w-5 ml-2" />
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default DemoExam;