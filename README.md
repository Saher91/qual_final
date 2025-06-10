# EduVibe Learning Platform

## Application Flow and Architecture

### Overview
EduVibe is a comprehensive programming exam platform consisting of three interconnected components:

1. **React Frontend** (Vite + TypeScript)
   - Provides user interface for students and administrators
   - Handles state management and API communication
   - Renders exam questions, code editor, and results

2. **Express.js Backend** (Node.js)
   - Manages authentication and user sessions
   - Issues JWT tokens for authenticated users
   - Connects to MySQL for user data storage

3. **Flask Backend** (Python)
   - Executes and evaluates student code submissions
   - Generates exams with appropriate question distribution
   - Manages course and question data
   - Stores student performance statistics

### Why Two Backend Servers?
The system uses two separate backend servers for specialized purposes:

- **Express.js Server** (server/index.js):
  - Optimized for authentication and session management
  - Provides standard web API functionality
  - Directly interacts with the MySQL user tables
  
- **Flask Server** (src/pages/app.py):
  - Specialized for code execution in multiple languages
  - Implements secure sandboxing for student code
  - Handles complex exam generation logic
  - Manages test case validation

### Component Interaction Flow

```
┌─────────────┐      JWT Auth      ┌────────────────┐
│             │◄────────────────►  │                │
│   React     │   User API Calls   │   Express.js   │
│  Frontend   │◄────────────────►  │    Server      │
│             │                    │                │
└─────┬───────┘                    └────────┬───────┘
      │                                     │
      │ Code Execution                      │
      │ Test Generation                     │
      │ Question Management                 │ User Authentication
      ▼                                     │ User Management
┌─────────────┐                    ┌────────▼───────┐
│             │                    │                │
│   Flask     │◄───────────────────┤     MySQL     │
│   Server    │   Database Access  │    Database    │
│             │                    │                │
└─────────────┘                    └────────────────┘
```

### Detailed Authentication Flow

```
┌──────────┐         ┌──────────┐          ┌──────────┐         ┌──────────┐
│          │ 1. Login │          │ 2. Query │          │ 3. Verify│          │
│  Browser │────────► │ Express  │─────────►│  MySQL   │◄────────┤ Express  │
│          │          │  Server  │          │ Database │          │  Server  │
└──────────┘          └──────────┘          └──────────┘          └──────────┘
      ▲                     │                                           │
      │                     │ 4. Generate                               │
      │                     │    JWT Token                              │
      │                     ▼                                           │
      │                ┌──────────┐                                     │
      │                │          │                                     │
      │                │  Token   │                                     │
      │                │ Creation │                                     │
      │                │          │                                     │
      │                └──────────┘                                     │
      │                     │                                           │
      │                     │ 5. Return                                 │
      │                     │    Token                                  │
      │                     ▼                                           │
      │                ┌──────────┐         6. Store Token              │
      │                │          │            in localStorage          │
      └────────────────┤ Browser  │◄────────────────────────────────────┘
                       │          │
                       └──────────┘
```

### Code Execution Flow

```
┌──────────┐         ┌──────────┐         ┌──────────┐         ┌──────────┐
│          │ 1. Submit│          │ 2. Code │          │ 3. Run  │          │
│  Browser │────────► │  Flask   │────────►│ Temporary│────────►│ Compiler/│
│          │   Code   │  Server  │  Files  │ Directory│         │Interpreter│
└──────────┘          └──────────┘         └──────────┘         └──────────┘
      ▲                     │                                         │
      │                     │                                         │
      │                     │                            4. Output    │
      │                     │                               Results   │
      │                     │                                         ▼
      │                     │                                    ┌──────────┐
      │                     │ 5. Process                         │          │
      │                     │    Results                         │ Execution│
      │                     │                                    │ Results  │
      │                     │                                    │          │
      │                     │                                    └──────────┘
      │                     │                                         │
      │                     │◄────────────────────────────────────────┘
      │                     │
      │ 7. Display Results  │ 6. Format & Return
      └─────────────────────┘    Results
```

## Database Schema

### MySQL Database Structure

All data is stored in a single MySQL database named `eduvibe` with the following tables:

1. **users** - Authentication and role management
   - `id`: User ID (AUTO_INCREMENT PRIMARY KEY)
   - `full_name`: User's full name (VARCHAR)
   - `email`: User's email (VARCHAR, UNIQUE)
   - `password`: User's password (VARCHAR)
   - `role`: User role - 'student' or 'admin' (VARCHAR)

2. **students_reports** - Student submissions and performance tracking
   - `id`: Report ID (AUTO_INCREMENT PRIMARY KEY)
   - `student_id`: Reference to users.id (INT)
   - `problem_id`: Question ID (INT)
   - `question_type`: Type of question (VARCHAR)
   - `solution`: Student's submitted solution (TEXT)
   - `runs`: Number of test cases passed (INT)
   - `num_runs`: Total number of test cases (INT)
   - `solved`: Whether solved correctly (TINYINT)
   - `created_at`: Submission timestamp (TIMESTAMP)

3. **questions** - Question bank
   - `id`: Question ID (AUTO_INCREMENT PRIMARY KEY)
   - `course`: Course code (VARCHAR)
   - `topic`: Topic category (VARCHAR)
   - `question_type`: Question type (VARCHAR)
   - `problem_title`: Title of problem (TEXT)
   - `description`: Question description (TEXT)
   - `question`: Question content/code (TEXT)
   - `solution`: Expected solution (TEXT)
   - `language`: Programming language (VARCHAR)
   - `exam_id`: Reference to exams.exam_id (INT)
   - `time`: Estimated completion time in minutes (INT)
   - `test_case_1` to `test_case_4`: Test cases for evaluation (TEXT)

4. **exams** - Exam configurations
   - `exam_id`: Exam ID (AUTO_INCREMENT PRIMARY KEY)
   - `exam_name`: Name of exam (VARCHAR)
   - `description`: Exam description (TEXT)
   - `total_time`: Total time allowed in minutes (INT)
   - `estimated_time`: Estimated completion time (INT)
   - `actual_time`: Actual time based on questions (INT)
   - `created_at`: Creation timestamp (TIMESTAMP)

### Database Schema Visualization

```
┌────────────────────┐       ┌───────────────────────┐
│       users        │       │    students_reports   │
├────────────────────┤       ├───────────────────────┤
│ id (PK)            │       │ id (PK)               │
│ full_name          │       │ student_id (FK)───────┼───┐
│ email              │       │ problem_id (FK)───────┼───┼─┐
│ password           │       │ question_type         │   │ │
│ role               │       │ solution              │   │ │
└────────────────────┘       │ runs                  │   │ │
                             │ num_runs              │   │ │
                             │ solved                │   │ │
                             │ created_at            │   │ │
                             └───────────────────────┘   │ │
                                                         │ │
┌────────────────────┐       ┌───────────────────────┐   │ │
│       exams        │       │      questions        │   │ │
├────────────────────┤       ├───────────────────────┤   │ │
│ exam_id (PK)       │◄──────┤ id (PK)               │◄──┘ │
│ exam_name          │       │ course                │     │
│ description        │       │ topic                 │     │
│ total_time         │       │ question_type         │     │
│ estimated_time     │       │ problem_title         │     │
│ actual_time        │       │ description           │     │
│ created_at         │       │ question              │     │
└────────────────────┘       │ solution              │     │
                             │ language              │     │
                             │ exam_id (FK)          │     │
                             │ time                  │     │
                             │ test_case_1           │     │
                             │ test_case_2           │     │
                             │ test_case_3           │     │
                             │ test_case_4           │     │
                             └───────────────────────┘     │
                                      ▲                    │
                                      └────────────────────┘
```

## API Routes and Functionality

### Authentication API (Express.js Server)

**Location: `server/index.js`**

| Endpoint | Method | Description | Request Body | Response | Implementation |
|----------|--------|-------------|--------------|----------|----------------|
| `/api/auth/login` | POST | User login | `{email, password}` | `{token, user}` | Lines 185-258 in server/index.js |
| `/api/auth/register` | POST | User registration | `{full_name, email, password}` | `{token, user}` | Lines 132-183 in server/index.js |
| `/api/user/profile` | GET | Get user profile | - | User data | Lines 272-292 in server/index.js |
| `/api/chat` | POST | Chatbot support | `{message}` | `{response}` | Lines 259-271 in server/index.js |
| `/api/test-db` | GET | Test database connection | - | Status | Lines 232-240 in server/index.js |

**Authentication Process Details:**
1. Client sends credentials to `/api/auth/login` or `/api/auth/register`
2. Server validates credentials against MySQL database
3. If valid, a JWT token is generated with the user's ID, email, and role
4. Token is returned to client along with user details
5. Client stores token in localStorage for subsequent requests
6. User is redirected based on role (admin/dashboard or exam-test)

**User Authentication Flow:**
- Authentication is managed by the `AuthContext.tsx` provider (src/contexts/AuthContext.tsx)
- Login requests go through Express.js server at port 5000/5001
- JWT token includes user role for role-based access control
- Token expiration is set to 24 hours
- All subsequent API requests include the JWT token in the Authorization header

### Exam System API (Flask Server)

**Location: `src/pages/app.py`**

#### Authentication Proxy
| Endpoint | Method | Description | Implementation |
|----------|--------|-------------|----------------|
| `/api/auth/<subpath>` | ANY | Proxies requests to Express.js server | Lines 648-680 in app.py |

#### Code Execution
| Endpoint | Method | Description | Request Body | Implementation |
|----------|--------|-------------|--------------|----------------|
| `/api/execute-code` | POST | Executes student code | `{code, language, mode, input?, questionId?, student_id?}` | Lines 879-1004 in app.py |
| `/api/debug-student-submission` | POST | Evaluates debug submissions | `{code, language, questionId, student_id?}` | Lines 1005-1108 in app.py |
| `/api/check-mcq-answer` | POST | Checks multiple choice answers | `{answer, questionId, student_id?}` | Lines 1109-1227 in app.py |
| `/api/check-trace-answer` | POST | Checks trace output answers | `{answer, questionId, student_id?}` | Lines 1950-2084 in app.py |
| `/api/save-student-report` | POST | Saves student submissions | `{student_id, problem_id, solution, solved, ...}` | Lines 1860-1949 in app.py |

**Code Execution Process:**
1. Client submits code via the React frontend's code editor component
2. Request is sent to `/api/execute-code` with code, language, and mode
3. Flask backend creates a temporary directory for execution
4. Code is checked for security issues (function: `basic_code_sanity_check()`)
5. Code is compiled/interpreted in the sandbox environment
6. Results are captured, formatted, and returned to the client
7. Temporary files and processes are cleaned up

#### Exam Management
| Endpoint | Method | Description | Response | Implementation |
|----------|--------|-------------|----------|----------------|
| `/api/generate-test` | GET | Generates a new test | Array of questions | Lines 773-878 in app.py |
| `/api/check-db` | GET | Verifies database connection | Status | Lines 682-752 in app.py |
| `/api/check-questions` | GET | Checks question availability | Status + counts | Lines 753-772 in app.py |

**Exam Generation Process:**
1. Client requests an exam via `/api/generate-test`
2. Flask backend selects questions from the database based on configured distribution
3. Questions are formatted for the frontend (function: `format_question_for_frontend()`)
4. Questions are grouped by type and topic for the exam
5. Total exam time is calculated based on individual question times
6. Formatted exam data is returned to the client

#### Admin Endpoints
| Endpoint | Method | Description | Request/Response | Implementation |
|----------|--------|-------------|------------------|----------------|
| `/api/admin/courses` | GET | Gets all courses | List of courses | Lines 1350-1466 in app.py |
| `/api/admin/course-questions` | GET | Gets questions for a course | List of questions | Lines 1228-1349 in app.py |
| `/api/admin/question` | POST | Creates a new question | Question data | Lines 1716-1859 in app.py |
| `/api/admin/question/<id>` | GET/PUT/DELETE | Manages a question | Question data | Lines 1467-1715 in app.py |
| `/api/admin/compile` | POST | Tests solution with test cases | Execution results | Lines 2332-2404 in app.py |
| `/api/admin/exams` | GET/POST | Lists/creates exams | Exam data | Lines 2405-2516 in app.py |
| `/api/admin/exams/<id>` | GET/PUT/DELETE | Manages an exam | Exam data | Lines 2516-2723 in app.py |
| `/api/admin/exams/<id>/questions` | POST | Adds question to exam | Updated exam | Lines 2724-2803 in app.py |
| `/api/admin/exams/<id>/generate-test` | GET | Generates test from exam | Test questions | Lines 2859-2979 in app.py |

## User Workflows

### Login and Registration Workflow

**Login Process:**
1. User navigates to `/login` (src/pages/auth/Login.tsx)
2. User enters email and password
3. Frontend sends credentials to Express backend via `AuthContext.login()` (src/contexts/AuthContext.tsx)
4. Express backend validates against MySQL database (server/index.js)
5. On success, JWT token is returned and stored in localStorage
6. Role is checked from token payload
7. User is redirected to appropriate dashboard based on role

**Registration Process:**
1. User navigates to `/register` (src/pages/auth/Register.tsx)
2. User enters full name, email, and password
3. Frontend validates form data (checks email format, password length)
4. Data is sent to Express backend via `AuthContext.register()` (src/contexts/AuthContext.tsx)
5. Express backend checks if email already exists
6. On success, user is created, JWT token is generated and returned
7. User is redirected to exam page

### Student Exam Workflow

**Taking an Exam:**
1. Student navigates to `/exam-test` (src/pages/ExamTest.tsx)
2. ExamTest component checks authentication status via `useAuth()`
3. Component calls `/api/generate-test` to get questions (function: `fetchExam()`)
4. Test timer is started and questions are displayed
5. For each question:
   - For coding questions, student can write and test code before submitting
   - For MCQ, student selects an answer and submits
   - For trace questions, student provides expected output
6. Student can run code with `handleRunCode()` which calls `/api/execute-code` with mode='run'
7. Student submits answers with `handleSubmitAnswer()` or `handleSubmitCode()` which call respective API endpoints
8. Results are saved to database via `/api/save-student-report`
9. At the end of the exam, final results are displayed and timer stops

**Code Execution:**
1. Student writes code in the code editor (component: `SolutionTextarea`)
2. Student clicks "Run" button, triggering `handleRunCode()` function
3. Code is sent to Flask backend via `/api/execute-code` with mode='run'
4. Flask backend executes code and returns results
5. Results are displayed to student, showing output or errors
6. Student can modify code and re-run until satisfied
7. On submission (`handleSubmitCode()`), code is sent with mode='submit'
8. Flask backend checks against test cases and returns pass/fail status
9. Results are saved to database and displayed to student

### Admin Dashboard Workflow

**Admin Login:**
1. Admin navigates to `/admin/login` (src/pages/admin/AdminLogin.tsx)
2. Admin enters credentials
3. Same login process as regular users, but role is checked
4. If role is 'admin', `adminAuthenticated` flag is set in localStorage
5. Admin is redirected to `/admin/dashboard` (src/pages/admin/AdminDashboard.tsx)

**Managing Questions:**
1. Admin views course list on dashboard
2. Admin selects a course to view/manage questions
3. Admin is taken to `/admin/courses/:courseId` (src/pages/admin/CourseQuestions.tsx)
4. Admin can view, add, edit, or delete questions via API calls to `/api/admin/question`
5. When editing a question, admin uses `/api/admin/compile` to test solution code

**Creating/Managing Exams:**
1. Admin navigates to `/admin/exams` (src/pages/admin/exams/ExamList.tsx)
2. Admin can create a new exam via form which calls `/api/admin/exams` POST
3. Admin can view/edit existing exams
4. For each exam, admin can add/remove questions via `/api/admin/exams/:id/questions`
5. Admin can generate a test from an exam via `/api/admin/exams/:id/generate-test`

## Project Structure

```
├── server/                   # Express.js backend server
│   ├── index.js              # Main server with MySQL auth
│   └── package.json          # Backend dependencies
├── src/                      # Frontend and Flask backend
│   ├── App.tsx               # Main React component
│   ├── main.tsx              # Application entry point
│   ├── components/           # React UI components
│   │   ├── layout/           # Layout components (Navbar, Footer)
│   │   ├── ChatBot.tsx       # Chat assistant component
│   │   └── AdminLayout.tsx   # Admin dashboard layout
│   ├── contexts/             # React context providers
│   │   ├── AuthContext.tsx   # Authentication context
│   │   └── ThemeContext.tsx  # Theme management
│   ├── config/               # Configuration files
│   │   └── db_config.py      # MySQL configuration
│   ├── pages/                # Application pages
│   │   ├── admin/            # Admin dashboard pages
│   │   │   ├── AdminDashboard.tsx  # Main admin dashboard
│   │   │   ├── AdminLogin.tsx      # Admin login page
│   │   │   ├── CourseQuestions.tsx # Course questions management
│   │   │   ├── QuestionEditor.tsx  # Question creation/editing
│   │   │   ├── QuestionReview.tsx  # Question review
│   │   │   ├── exams/              # Exam management components
│   │   │   └── AllStatsView.tsx    # Statistics dashboard
│   │   ├── auth/             # Authentication pages
│   │   │   ├── Login.tsx     # User login page
│   │   │   └── Register.tsx  # User registration page
│   │   ├── ExamTest.tsx      # Main exam page
│   │   └── app.py            # Flask API server
│   ├── services/             # API services
│   │   ├── ExamGenerator.py  # Exam generation service
│   │   ├── QuestionService.py # Question management
│   │   └── api.ts            # Frontend API client
│   └── styles/               # CSS styles
├── package.json              # Frontend dependencies
└── vite.config.ts            # Vite configuration
```

## Key Components and Their Functions

### Frontend Components

1. **AuthContext.tsx** (src/contexts/AuthContext.tsx)
   - Manages authentication state across the application
   - Provides login, register, and logout functions
   - Stores and retrieves JWT token from localStorage
   - Sets up axios interceptors for API requests

2. **ExamTest.tsx** (src/pages/ExamTest.tsx)
   - Main exam-taking interface
   - Fetches exam questions from API
   - Manages exam timer and question navigation
   - Handles code execution and submission
   - Provides different interfaces for different question types
   - Displays results and feedback

3. **AdminDashboard.tsx** (src/pages/admin/AdminDashboard.tsx)
   - Main admin interface
   - Shows course statistics and management options
   - Provides navigation to course-specific pages
   - Displays question distribution by type and topic

4. **CourseQuestions.tsx** (src/pages/admin/CourseQuestions.tsx)
   - Lists all questions for a specific course
   - Provides filtering and sorting options
   - Allows creation, editing, and deletion of questions

### Backend Components

1. **index.js** (server/index.js)
   - Express.js server for authentication
   - Handles user registration and login
   - Manages JWT token generation and validation
   - Provides user profile API endpoints
   - Connects to MySQL database for user data

2. **app.py** (src/pages/app.py)
   - Flask server for exam management and code execution
   - Provides exam generation and management
   - Handles secure code execution in sandbox
   - Manages question evaluation against test cases
   - Connects to MySQL database for question and exam data

3. **ExamGenerator.py** (src/services/ExamGenerator.py)
   - Service for generating balanced exams
   - Selects questions based on type and topic distribution
   - Ensures appropriate difficulty level
   - Manages exam timing calculations

4. **QuestionService.py** (src/services/QuestionService.py)
   - Service for question CRUD operations
   - Handles question formatting and validation
   - Manages test case processing
   - Provides question search and filtering

## Setup and Deployment

### Prerequisites
- Node.js (v14+)
- Python (v3.6+)
- MySQL Server
- npm or yarn

### Database Setup
```sql
-- Create database
CREATE DATABASE eduvibe;

-- Create users table
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'student'
);

-- Create students_reports table
CREATE TABLE students_reports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT,
  problem_id INT,
  question_type VARCHAR(50),
  solution TEXT,
  runs INT DEFAULT 0,
  num_runs INT DEFAULT 0,
  solved TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create questions table
CREATE TABLE questions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  course VARCHAR(50),
  topic VARCHAR(100),
  question_type VARCHAR(50),
  problem_title TEXT,
  description TEXT,
  question TEXT,
  solution TEXT,
  language VARCHAR(50),
  exam_id INT NULL,
  time INT DEFAULT 2,
  test_case_1 TEXT,
  test_case_2 TEXT,
  test_case_3 TEXT,
  test_case_4 TEXT
);

-- Create exams table
CREATE TABLE exams (
  exam_id INT AUTO_INCREMENT PRIMARY KEY,
  exam_name VARCHAR(255) NOT NULL,
  description TEXT,
  total_time INT DEFAULT 60,
  estimated_time INT DEFAULT 60,
  actual_time INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert sample users
INSERT INTO users (full_name, email, password, role) 
VALUES 
('Saher Student', 'saher@saher.edu.eg', 'sahersaher', 'student'),
('Saher Student 2', 'saher2@saher.edu.eg', 'sahersaher', 'student'),
('Saher Admin', 'saheradmin@saher.edu.eg', 'sahersaher', 'admin');
```

### Installation and Running

**All Commands in One Place:**

1. **Clone and install dependencies:**
```bash
# Install frontend dependencies
npm install

# Install Express backend dependencies
cd server
npm install
cd ..
```

2. **Configure database connection:**
   - Express backend: Update database settings in `server/index.js`
   ```javascript
   // Database connection in server/index.js
   const pool = mysql.createPool({
     host: process.env.DB_HOST || 'localhost',
     user: process.env.DB_USER || 'root',
     password: process.env.DB_PASSWORD || '',
     database: process.env.DB_NAME || 'eduvibe',
     waitForConnections: true,
     connectionLimit: 10,
     queueLimit: 0
   });
   ```
   
   - Flask backend: Update database settings in `src/config/db_config.py`
   ```python
   # Database configuration in src/config/db_config.py
   DB_CONFIG = {
       'host': '127.0.0.1',
       'user': 'root',
       'password': '',
       'database': 'eduvibe',
       'port': 3306,
       'charset': 'utf8mb4',
       'autocommit': True
   }
   ```

3. **Start all components (requires 3 terminal windows):**
```bash
# Terminal 1: Start React frontend
npm run dev

# Terminal 2: Start Express backend
cd server
npm start

# Terminal 3: Start Flask backend
cd src/pages
python app.py
```

4. **Access the application:**
   - Frontend: http://localhost:5173
   - Express API: http://localhost:5000/api
   - Flask API: http://localhost:5001/api

### Production Deployment

1. **Build the frontend:**
```bash
npm run build
```

2. **Set environment variables:**
```
# Express backend
DB_HOST=your-db-host
DB_USER=your-db-user
DB_PASSWORD=your-db-password
DB_NAME=eduvibe
PORT=5000
JWT_SECRET=your-secure-secret-key

# Flask backend
FLASK_ENV=production
```

3. **Deploy components:**
   - Serve the frontend build using a static file server (Nginx, Apache)
   - Run the Express backend using PM2 or similar process manager
   - Run the Flask backend using Gunicorn or similar WSGI server

4. **Configure a reverse proxy:**
   - Set up Nginx or similar to route requests to the appropriate backend
   - Configure CORS headers for cross-domain requests
   - Set up SSL certificates for secure connections

## UI-to-API Mapping

This section outlines how the user interface components interact with the backend API endpoints, detailing which buttons or actions trigger specific API calls.

### Student Exam Interface (ExamTest.tsx)

| UI Button/Action | Description | API Endpoint | Backend Location |
|------------------|-------------|--------------|------------------|
| **Start Test** | Begins a new exam with random questions | `GET /api/generate-test` | app.py (lines 773-878) |
| **Run Code** | Executes code without validating against test cases | `POST /api/execute-code` with mode='run' | app.py (lines 879-1004) |
| **Submit Code** | Submits code solution to be evaluated against test cases | `POST /api/execute-code` with mode='submit' | app.py (lines 879-1004) |
| **Submit Answer** (Trace Questions) | Validates traced output against expected output | `POST /api/check-trace-answer` | app.py (lines 1950-2084) |
| **Submit Answer** (MCQ) | Validates multiple choice selection | `POST /api/check-mcq-answer` | app.py (lines 1109-1227) |
| **Submit Debug** | Evaluates debugging solution against test cases | `POST /api/debug-student-submission` | app.py (lines 1005-1108) |
| **Final Submit** | Completes the exam and saves all responses | `POST /api/save-student-report` | app.py (lines 1860-1949) |

### Admin Dashboard Interface

| UI Button/Action | Description | API Endpoint | Backend Location |
|------------------|-------------|--------------|------------------|
| **Login (Admin)** | Authenticates as administrator | `POST /api/auth/login` | server/index.js (lines 185-258) |
| **View Courses** | Fetches all available courses | `GET /api/admin/courses` | app.py (lines 1350-1466) |
| **View Course Questions** | Gets questions for a specific course | `GET /api/admin/course-questions` | app.py (lines 1228-1349) |
| **Run All** | Tests all code solutions against their test cases | `POST /api/execute-code` with mode='submit' | app.py (lines 879-1004) |
| **Create Question** | Creates a new question | `POST /api/admin/question` | app.py (lines 1716-1859) |
| **Edit Question** | Updates an existing question | `PUT /api/admin/question/<id>` | app.py (lines 1467-1715) |
| **Delete Question** | Removes a question | `DELETE /api/admin/question/<id>` | app.py (lines 1467-1715) |
| **Change Question Status** | Updates review status | `PUT /api/admin/question/<id>/review` | app.py (lines 2093-2130) |

### Exam Management Interface

| UI Button/Action | Description | API Endpoint | Backend Location |
|------------------|-------------|--------------|------------------|
| **Create Exam** | Creates a new exam | `POST /api/admin/exams` | app.py (lines 2471-2516) |
| **View Exam Details** | Gets details of a specific exam | `GET /api/admin/exams/<id>` | app.py (lines 2516-2622) |
| **Edit Exam** | Updates exam information | `PUT /api/admin/exams/<id>` | app.py (lines 2622-2693) |
| **Delete Exam** | Removes an exam | `DELETE /api/admin/exams/<id>` | app.py (lines 2693-2724) |
| **Add Question to Exam** | Adds a question to an exam | `POST /api/admin/exams/<id>/questions` | app.py (lines 2724-2803) |
| **Remove Question from Exam** | Removes a question from an exam | `DELETE /api/admin/exams/<id>/questions/<q_id>` | app.py (lines 2804-2859) |
| **Generate Test from Exam** | Creates a test from an exam's questions | `GET /api/admin/exams/<id>/generate-test` | app.py (lines 2859-2979) |

### Authentication Flow

| Action | API Endpoint | Process |
|--------|--------------|---------|
| **Student Login** | `POST /api/auth/login` | Authenticates user, returns JWT token, redirects to exam page |
| **Admin Login** | `POST /api/auth/login` | Authenticates user, checks for admin role, sets adminAuthenticated flag, redirects to admin dashboard |
| **Registration** | `POST /api/auth/register` | Creates new user account with student role, returns JWT token |
| **JWT Verification** | Used in all protected routes | Validates token from Authorization header before allowing access |

## Code Execution System Enhancements

### Interactive Code Execution with Input Support

The code execution system has been enhanced to support interactive programs that require user input. This is particularly important for educational programming exercises where students need to practice with programs that read from standard input.

**Key Features:**
- **Input Detection**: The system automatically detects when a program is waiting for input and pauses execution.
- **Interactive Input Field**: When a program is waiting for input, a special input field is displayed to the user.
- **Execution Continuation**: After the user provides input, execution continues from where it left off.
- **Multiple Input Cycles**: Programs can request input multiple times during a single execution.

### Code Execution Modes

The `/api/execute-code` endpoint supports multiple execution modes:

| Mode | Description | Usage |
|------|-------------|-------|
| `run` | Executes code once without validation | For testing and debugging code |
| `submit` | Executes code against test cases | For final submission and grading |
| `continue` | Continues execution with provided input | For interactive programs |

**Execution Flow with Input:**
1. Student submits code via `handleRunCode()` which calls `/api/execute-code` with mode='run'
2. If the program requires input, the backend detects this and returns status='awaiting_input'
3. Frontend displays an input field to the student via the `InputField` component
4. Student enters input and submits via `handleInputSubmit()`
5. Frontend sends the input back to `/api/execute-code` with the same execution_id
6. Backend continues execution with the provided input
7. This cycle repeats until program completion or error

### Execution Result Handling

The system provides detailed feedback on code execution:

- **Compilation Errors**: Detailed error messages for syntax issues
- **Runtime Errors**: Exception details and stack traces
- **Test Case Results**: For each test case, shows:
  - Input provided
  - Expected output
  - Actual output
  - Difference highlighting
  - Execution time

### Security Enhancements

The code execution system includes several security features:

- **Code Sanitization**: `basic_code_sanity_check()` function scans for potentially harmful operations
- **Execution Timeouts**: Prevents infinite loops and resource exhaustion
- **Sandboxed Environment**: Code runs in isolated temporary directories
- **Resource Limits**: CPU and memory usage are restricted
- **Process Cleanup**: All spawned processes are properly terminated after execution
