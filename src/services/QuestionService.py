import os
import mysql.connector
from typing import List, Dict, Optional, Any
from dataclasses import dataclass
import sys

# Add parent directory to path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
from config.db_config import DB_CONFIG

@dataclass
class Question:
    id: int
    course_id: str
    language: str
    topic: str
    description: str
    question_type: str
    question: str
    solution: str
    test_case_1: Optional[str] = None
    test_case_2: Optional[str] = None
    test_case_3: Optional[str] = None
    test_case_4: Optional[str] = None
    status: Optional[str] = None
    level: Optional[str] = None
    time: Optional[int] = 2  # Default to 2 minutes

class QuestionService:
    def __init__(self, db_path: str = None):
        """Initialize the question service with MySQL database connection."""
        self.questions: List[Question] = []
        self.questions_loaded = False  # Flag to track if questions are loaded
        
        # Database connection settings are in config
        self.db_config = DB_CONFIG
        
        # Try to connect to the database to check if it exists
        self.db_exists = self._test_database_connection()
        self.db_status_message = "Database connection successful" if self.db_exists else "Database connection failed"
        if not self.db_exists:
            print("Warning: Cannot connect to MySQL database")
            print("Please ensure MySQL is running and the database is initialized.")

    def _test_database_connection(self) -> bool:
        """Test connection to the MySQL database."""
        try:
            conn = mysql.connector.connect(
                host=self.db_config['host'],
                user=self.db_config['user'],
                password=self.db_config['password'],
                database=self.db_config['database'],
                port=self.db_config['port']
            )
            conn.close()
            return True
        except mysql.connector.Error as e:
            print(f"Error connecting to database: {e}")
            return False

    def _get_connection(self) -> Optional[mysql.connector.connection.MySQLConnection]:
        """Get a connection to the MySQL database."""
        if not self.db_exists:
            print(f"Error: Cannot connect to MySQL database")
            return None
            
        try:
            conn = mysql.connector.connect(
                host=self.db_config['host'],
                user=self.db_config['user'],
                password=self.db_config['password'],
                database=self.db_config['database'],
                port=self.db_config['port']
            )
            return conn
        except mysql.connector.Error as e:
            print(f"Error connecting to database: {e}")
            return None

    def load_questions(self, topic: Optional[str] = None) -> List[Question]:
        """
        Load questions from the database. If topic is specified, load only that topic's questions.
        Otherwise, load all questions.
        """
        self.questions = []
        conn = self._get_connection()
        if not conn:
            return []
            
        try:
            cursor = conn.cursor(dictionary=True)
            
            if topic:
                cursor.execute(
                    "SELECT * FROM questions WHERE topic = %s",
                    (topic,)
                )
            else:
                cursor.execute("SELECT * FROM questions")
                
            rows = cursor.fetchall()
            
            self.questions = [
                Question(
                    id=row['id'],
                    course_id=row['course_id'],
                    language=row['language'],
                    topic=row['topic'],
                    description=row['description'],
                    question_type=row['question_type'],
                    question=row['question'],
                    solution=row['solution'],
                    test_case_1=row.get('test_case_1'),
                    test_case_2=row.get('test_case_2'),
                    test_case_3=row.get('test_case_3'),
                    test_case_4=row.get('test_case_4'),
                    status=row.get('status'),
                    level=row.get('level'),
                    time=row.get('time', 2)  # Get time from database with default of 2
                )
                for row in rows
            ]
            
            self.questions_loaded = True
            print(f"Loaded {len(self.questions)} questions from database.")
            return self.questions
            
        except mysql.connector.Error as e:
            print(f"Database error loading questions: {e}")
            return []
        finally:
            cursor.close()
            conn.close()

    def get_questions_by_type(self, question_type: str) -> List[Question]:
        """Get questions filtered by type."""
        if not self.questions_loaded:
            conn = self._get_connection()
            if not conn:
                return []
                
            try:
                cursor = conn.cursor(dictionary=True)
                cursor.execute(
                    "SELECT * FROM questions WHERE question_type = %s",
                    (question_type,)
                )
                rows = cursor.fetchall()
                
                return [
                    Question(
                        id=row['id'],
                        course_id=row['course_id'],
                        language=row['language'],
                        topic=row['topic'],
                        description=row['description'],
                        question_type=row['question_type'],
                        question=row['question'],
                        solution=row['solution'],
                        test_case_1=row.get('test_case_1'),
                        test_case_2=row.get('test_case_2'),
                        test_case_3=row.get('test_case_3'),
                        test_case_4=row.get('test_case_4'),
                        status=row.get('status'),
                        level=row.get('level'),
                        time=row.get('time', 2)  # Get time from database with default of 2
                    )
                    for row in rows
                ]
            except mysql.connector.Error as e:
                print(f"Database error getting questions by type: {e}")
                return []
            finally:
                cursor.close()
                conn.close()
        else:
            return [q for q in self.questions if q.question_type == question_type]

    def get_questions_by_topic(self, topic: str) -> List[Question]:
        """Get questions filtered by topic."""
        if not self.questions_loaded:
            conn = self._get_connection()
            if not conn:
                return []
                
            try:
                cursor = conn.cursor(dictionary=True)
                cursor.execute(
                    "SELECT * FROM questions WHERE topic = %s",
                    (topic,)
                )
                rows = cursor.fetchall()
                
                return [
                    Question(
                        id=row['id'],
                        course_id=row['course_id'],
                        language=row['language'],
                        topic=row['topic'],
                        description=row['description'],
                        question_type=row['question_type'],
                        question=row['question'],
                        solution=row['solution'],
                        test_case_1=row.get('test_case_1'),
                        test_case_2=row.get('test_case_2'),
                        test_case_3=row.get('test_case_3'),
                        test_case_4=row.get('test_case_4'),
                        status=row.get('status'),
                        level=row.get('level'),
                        time=row.get('time', 2)  # Get time from database with default of 2
                    )
                    for row in rows
                ]
            except mysql.connector.Error as e:
                print(f"Database error getting questions by topic: {e}")
                return []
            finally:
                cursor.close()
                conn.close()
        else:
            return [q for q in self.questions if q.topic == topic]

    def get_questions_by_course(self, course_id: str) -> List[Question]:
        """Get questions filtered by course ID."""
        conn = self._get_connection()
        if not conn:
            return []
            
        try:
            cursor = conn.cursor(dictionary=True)
            cursor.execute(
                "SELECT * FROM questions WHERE course_id = %s",
                (course_id,)
            )
            rows = cursor.fetchall()
            
            return [
                Question(
                    id=row['id'],
                    course_id=row['course_id'],
                    language=row['language'],
                    topic=row['topic'],
                    description=row['description'],
                    question_type=row['question_type'],
                    question=row['question'],
                    solution=row['solution'],
                    test_case_1=row.get('test_case_1'),
                    test_case_2=row.get('test_case_2'),
                    test_case_3=row.get('test_case_3'),
                    test_case_4=row.get('test_case_4'),
                    status=row.get('status'),
                    level=row.get('level'),
                    time=row.get('time', 2)  # Get time from database with default of 2
                )
                for row in rows
            ]
        except mysql.connector.Error as e:
            print(f"Database error getting questions by course: {e}")
            return []
        finally:
            cursor.close()
            conn.close()
            
    def get_questions_from_all_courses(self, course_ids: List[str]) -> List[Question]:
        """Get questions from multiple courses."""
        conn = self._get_connection()
        if not conn:
            return []
            
        all_questions = []
        try:
            for course_id in course_ids:
                try:
                    cursor = conn.cursor(dictionary=True)
                    cursor.execute(
                        "SELECT * FROM questions WHERE course_id = %s",
                        (course_id,)
                    )
                    rows = cursor.fetchall()
                    
                    course_questions = [
                        Question(
                            id=row['id'],
                            course_id=row['course_id'],
                            language=row['language'],
                            topic=row['topic'],
                            description=row['description'],
                            question_type=row['question_type'],
                            question=row['question'],
                            solution=row['solution'],
                            test_case_1=row.get('test_case_1'),
                            test_case_2=row.get('test_case_2'),
                            test_case_3=row.get('test_case_3'),
                            test_case_4=row.get('test_case_4'),
                            status=row.get('status'),
                            level=row.get('level'),
                            time=row.get('time', 2)  # Get time from database with default of 2
                        )
                        for row in rows
                    ]
                    all_questions.extend(course_questions)
                    cursor.close()
                except mysql.connector.Error as e:
                    print(f"Database error getting questions for course {course_id}: {e}")
                    if 'cursor' in locals():
                        cursor.close()
                    continue
        finally:
            conn.close()
                
        return all_questions

    def get_random_questions(self, count: int = 10) -> List[Question]:
        """Get a random selection of questions."""
        conn = self._get_connection()
        if not conn:
            return []
            
        try:
            cursor = conn.cursor(dictionary=True)
            cursor.execute(f"SELECT * FROM questions ORDER BY {SQL_CONFIG['random_function']} LIMIT {count}")
            rows = cursor.fetchall()
            
            return [
                Question(
                    id=row['id'],
                    course_id=row['course_id'],
                    language=row['language'],
                    topic=row['topic'],
                    description=row['description'],
                    question_type=row['question_type'],
                    question=row['question'],
                    solution=row['solution'],
                    test_case_1=row.get('test_case_1'),
                    test_case_2=row.get('test_case_2'),
                    test_case_3=row.get('test_case_3'),
                    test_case_4=row.get('test_case_4'),
                    status=row.get('status'),
                    level=row.get('level'),
                    time=row.get('time', 2)  # Get time from database with default of 2
                )
                for row in rows
            ]
        except mysql.connector.Error as e:
            print(f"Database error getting random questions: {e}")
            return []
        finally:
            cursor.close()
            conn.close()

    def get_question_by_id(self, question_id: int) -> Optional[Question]:
        """Get a specific question by ID."""
        if self.questions_loaded:
            for q in self.questions:
                if q.id == question_id:
                    return q
        
        conn = self._get_connection()
        if not conn:
            return None
            
        try:
            cursor = conn.cursor(dictionary=True)
            cursor.execute(
                "SELECT * FROM questions WHERE id = %s",
                (question_id,)
            )
            row = cursor.fetchone()
            
            if not row:
                return None
                
            return Question(
                id=row['id'],
                course_id=row['course_id'],
                language=row['language'],
                topic=row['topic'],
                description=row['description'],
                question_type=row['question_type'],
                question=row['question'],
                solution=row['solution'],
                test_case_1=row.get('test_case_1'),
                test_case_2=row.get('test_case_2'),
                test_case_3=row.get('test_case_3'),
                test_case_4=row.get('test_case_4'),
                status=row.get('status'),
                level=row.get('level'),
                time=row.get('time', 2)  # Get time from database with default of 2
            )
        except mysql.connector.Error as e:
            print(f"Database error getting question by ID: {e}")
            return None
        finally:
            cursor.close()
            conn.close()

    def get_topics(self) -> List[str]:
        """Get all unique topics in the database."""
        conn = self._get_connection()
        if not conn:
            return []
            
        try:
            cursor = conn.cursor(dictionary=True)
            cursor.execute("SELECT DISTINCT topic FROM questions")
            rows = cursor.fetchall()
            
            return [row['topic'] for row in rows]
        except mysql.connector.Error as e:
            print(f"Database error getting topics: {e}")
            return []
        finally:
            cursor.close()
            conn.close()

    def get_question_types(self) -> List[str]:
        """Get all unique question types in the database."""
        conn = self._get_connection()
        if not conn:
            return []
            
        try:
            cursor = conn.cursor(dictionary=True)
            cursor.execute("SELECT DISTINCT question_type FROM questions")
            rows = cursor.fetchall()
            
            return [row['question_type'] for row in rows]
        except mysql.connector.Error as e:
            print(f"Database error getting question types: {e}")
            return []
        finally:
            cursor.close()
            conn.close()

    def get_database_status(self) -> Dict[str, Any]:
        """Get status information about the database connection and content."""
        status = {
            "database_exists": False,
            "database_connected": False,
            "table_exists": False,
            "total_questions_in_db": 0,
            "topics_in_db": [],
            "question_types_in_db": []
        }
        
        # First check if we can connect to the database
        status["database_exists"] = self.db_exists
        if not self.db_exists:
            return status
            
        conn = self._get_connection()
        if not conn:
            return status
            
        status["database_connected"] = True
        
        try:
            cursor = conn.cursor(dictionary=True)
            
            # Check if questions table exists
            cursor.execute("SHOW TABLES LIKE 'questions'")
            status["table_exists"] = cursor.fetchone() is not None
            
            if not status["table_exists"]:
                return status
                
            # Get total question count
            cursor.execute("SELECT COUNT(*) as count FROM questions")
            result = cursor.fetchone()
            status["total_questions_in_db"] = result['count'] if result else 0
            
            # Get topics
            cursor.execute("SELECT DISTINCT topic FROM questions")
            status["topics_in_db"] = [row['topic'] for row in cursor.fetchall()]
            
            # Get question types
            cursor.execute("SELECT DISTINCT question_type FROM questions")
            status["question_types_in_db"] = [row['question_type'] for row in cursor.fetchall()]
            
            return status
        except mysql.connector.Error as e:
            print(f"Database error getting status: {e}")
            return status
        finally:
            cursor.close()
            conn.close()

    def ensure_questions_loaded(self) -> bool:
        """Ensure questions are loaded into memory if not already loaded."""
        if not self.questions_loaded:
            try:
                self.questions = self.load_questions()
                self.questions_loaded = len(self.questions) > 0
            except Exception as e:
                print(f"Error loading questions: {e}")
                self.questions_loaded = False
        
        return self.questions_loaded

    def check_questions_status(self) -> Dict[str, Any]:
        """Get status information about loaded questions."""
        if not self.questions_loaded:
            # Try to load questions if not already loaded
            self.ensure_questions_loaded()
        
        # Get statistics about loaded questions
        stats = self.get_topic_statistics()
        
        total_loaded = len(self.questions)
        
        return {
            "questionsLoaded": self.questions_loaded,
            "totalQuestionsLoaded": total_loaded,
            "statistics": stats,
            "message": f"{total_loaded} questions loaded successfully" if self.questions_loaded else "No questions loaded",
            "canGenerateExam": total_loaded >= 5  # Minimum threshold for exam generation
        }

    def get_topic_statistics(self) -> Dict[str, Any]:
        """Get statistics about topics and question types in loaded questions."""
        if not self.questions_loaded:
            # Try to load questions if not already loaded
            self.ensure_questions_loaded()
        
        # Helper function to map DB question types to frontend types (copied from app.py)
        def local_map_db_type_to_frontend(db_question_type):
            """Maps database question types to frontend question types."""
            db_type_lower = db_question_type.lower()
            if 'debug' in db_type_lower:
                return 'debug'
            elif 'trace' in db_type_lower or 'output' in db_type_lower:
                return 'trace'
            elif 'complete code' in db_type_lower or 'snippet' in db_type_lower or 'problem' in db_type_lower:
                return 'complete-code'
            elif 'mcq' in db_type_lower or 'multiple choice' in db_type_lower:
                return 'mcq'
            return 'other'  # Catch-all for types not explicitly handled
        
        # Default empty stats
        stats = {
            "topic_count": 0,
            "type_count": 0,
            "topic_distribution": {},
            "type_distribution": {},
            "type_distribution_frontend": {},
            "languages": []
        }
        
        if not self.questions_loaded:
            return stats
            
        # Calculate statistics from loaded questions
        topics = {}
        types = {}
        frontend_types = {}
        languages = set()
        
        # Group by topic and type
        for question in self.questions:
            # Topics
            topic = question.topic.strip()
            if topic not in topics:
                topics[topic] = {}
            
            # Types
            q_type = question.question_type.strip()
            if q_type not in topics[topic]:
                topics[topic][q_type] = 0
            topics[topic][q_type] += 1
            
            # Question types aggregation
            if q_type not in types:
                types[q_type] = 0
            types[q_type] += 1
            
            # Frontend types mapping
            frontend_type = local_map_db_type_to_frontend(q_type)
            if frontend_type not in frontend_types:
                frontend_types[frontend_type] = 0
            frontend_types[frontend_type] += 1
            
            # Languages
            if question.language:
                languages.add(question.language.lower())
        
        # Fill in statistics
        stats["topic_count"] = len(topics)
        stats["type_count"] = len(types)
        stats["topic_distribution"] = topics
        stats["type_distribution"] = types
        stats["type_distribution_frontend"] = frontend_types
        stats["languages"] = sorted(list(languages))
        
        return stats 

    def force_reload(self):
        """Force the service to reload questions from the database on next access."""
        self.questions_loaded = False
        self.questions = [] 