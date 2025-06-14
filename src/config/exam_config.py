from typing import Dict, List

# Exam Configuration
EXAM_DURATION_MINUTES = 80
QUESTIONS_PER_EXAM = 10

# Question Types
QUESTION_TYPES = {
    'COMPLETE_CODE': 'Complete Code Task',
    'DEBUG': 'Debug and Correct Task',
    'TRACE': 'Trace and Find Output Task',
    'MCQ': 'Multiple Choice Question'
}

# Topics Order (for display and organization)
TOPIC_ORDER = [
    "Introduction to Python",
    "Making Choices",
    "Iterations and Lists",
    "Computing with Strings",
    "Functions",
    "File Processing",
    "Data Collections"
]

# Language Settings
SUPPORTED_LANGUAGES = {
    'python': {
        'name': 'Python',
        'file_extension': '.py',
        'compile_command': None,  # Python doesn't need compilation
        'run_command': 'python'
    },
    'java': {
        'name': 'Java',
        'file_extension': '.java',
        'compile_command': 'javac',
        'run_command': 'java'
    },
    'cpp': {
        'name': 'C++',
        'file_extension': '.cpp',
        'compile_command': 'g++',
        'run_command': './'
    }
}

# Question Distribution Settings
QUESTION_DISTRIBUTION: Dict[str, int] = {
    'Complete Code Task': 3,
    'Debug and Correct Task': 2,
    'Trace and Find Output Task': 3,
    'Multiple Choice Question': 2
}

# Topic Distribution (percentage of questions from each topic)
TOPIC_DISTRIBUTION: Dict[str, float] = {
    "Introduction to Python": 0.2,
    "Making Choices": 0.15,
    "Iterations and Lists": 0.15,
    "Computing with Strings": 0.15,
    "Functions": 0.15,
    "File Processing": 0.1,
    "Data Collections": 0.1
}

# Validation Settings
MAX_CODE_LENGTH = 50000  # Maximum allowed code length in characters
FORBIDDEN_IMPORTS = [
    'os',
    'subprocess',
    'sys',
    'shutil',
    'socket'
]

# Security Settings
SANDBOX_TIMEOUT = 20  # seconds
MAX_MEMORY = 512  # MB
MAX_OUTPUT_SIZE = 10 * 1024  # 10 KB 