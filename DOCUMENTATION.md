# Programming Exam Application Documentation

## Overview

The Programming Exam Application is a streamlined web-based system for creating, managing, and executing programming exams. It provides a RESTful API for executing code in various programming languages, generating test exams, and evaluating student submissions against test cases.

## Architecture

The application uses Flask for the backend with MySQL for storing questions, exams, and student performance data. It supports Python, Java, C++, and C code execution in isolated environments.

### Key Components

1. **Question Service**: Manages the loading and retrieval of questions from the database
2. **Exam Generator**: Creates exams with selected question types and topics
3. **Code Execution Engine**: Securely compiles and executes student code
4. **API Layer**: RESTful endpoints for the frontend application

## Database Schema

The application uses three main tables:

1. **questions**: Stores programming questions with metadata, test cases, and solutions
2. **exams**: Stores exam configurations and metadata
3. **students_reports**: Tracks student submissions and performance

### Key Database Fields

#### questions table
- `id`: Unique identifier
- `question_type`: Type of question (CODE, DEBUG, TRACE, MCQ)
- `topic`: Subject area or topic
- `description`: Question text shown to students
- `question`: Code snippet for the question
- `solution`: Expected answer or solution code
- `language`: Programming language
- `test_case_1` through `test_case_4`: Test cases for evaluation

## API Endpoints

### Code Execution

- **`/api/execute-code`** (POST): Executes student code with input
- **`/api/debug-student-submission`** (POST): Evaluates debugging submissions
- **`/api/check-mcq-answer`** (POST): Validates multiple-choice answers
- **`/api/check-trace-answer`** (POST): Validates trace/output answers

### Exam Management

- **`/api/generate-test`** (GET): Generates a new test with selected questions
- **`/api/check-db`** (GET): Verifies database connection
- **`/api/check-questions`** (GET): Checks availability of questions

### Admin Endpoints

- **`/api/admin/courses`** (GET): Retrieves all available courses
- **`/api/admin/course-questions`** (GET): Gets questions for a course
- **`/api/admin/question`** (POST): Creates a new question
- **`/api/admin/question/:id`** (GET, PUT, DELETE): Manages questions
- **`/api/admin/compile`** (POST): Tests solution code with test cases
- **`/api/admin/exams`** (GET, POST): Manages exam configurations
- **`/api/admin/exams/:id`** (GET, PUT, DELETE): Manages exams
- **`/api/admin/exams/:id/questions`** (POST): Adds a question to an exam
- **`/api/admin/exams/:id/generate-test`** (GET): Generates a test from an exam

## Code Execution Process

The application executes student code in a secure environment:

1. **Validation**: Code is checked for security issues and size limits
2. **Isolation**: A unique directory is created for each execution
3. **Language-Specific Processing**:
   - Python: Handles imports and generates test harnesses
   - Java: Compiles and executes with class handling
   - C/C++: Compiles with appropriate flags and executes
4. **Output Capture**: stdout and stderr are captured with limits
5. **Cleanup**: All processes are terminated and directories removed

## Security Features

1. **Sandboxing**: Execution in isolated directories
2. **Resource Limits**: Constraints on time and memory usage
3. **Blocked Operations**: System calls and dangerous operations are prevented
4. **Size Limits**: Prevents excessive output or resource consumption

## Optimizations

The current codebase is optimized for:

1. **Minimal Code**: Removed redundant logic and debug statements
2. **Standardized Responses**: Consistent error handling
3. **Efficient Execution**: Streamlined language processing
4. **Reduced Memory Usage**: Optimized data structures and processing

## Usage Examples

### Running Python Code

```json
POST /api/execute-code
{
  "code": "print('Hello, World!')",
  "language": "python",
  "mode": "run",
  "input": ""
}
```

### Submitting a Solution

```json
POST /api/execute-code
{
  "code": "def sum(a, b):\n  return a + b",
  "language": "python",
  "mode": "submit",
  "questionId": 123,
  "student_id": "student001"
}
```

## Configuration

The application is configured through:

1. **db_config.py**: Database connection parameters
2. **exam_config.py**: Execution environment settings

## Extension Points

To extend the application:

1. **New question types**: Update `map_db_type_to_frontend` and formatting logic
2. **New languages**: Extend `execute_student_code` with language-specific logic
3. **New assessment types**: Add API endpoints following existing patterns 