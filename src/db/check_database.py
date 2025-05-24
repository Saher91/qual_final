#!/usr/bin/env python3
import os
import sqlite3
import sys

def check_database(db_path="src/db/exam_questions.sqlite"):
    """Check the database status and print information about the questions."""
    print(f"Checking database at {db_path}...")
    
    # Check if file exists
    if not os.path.exists(db_path):
        print(f"Error: Database file not found at {db_path}")
        print("Please run src/db/init_database.py first to create the database.")
        return False
        
    # Try to connect
    try:
        conn = sqlite3.connect(db_path)
        conn.row_factory = sqlite3.Row  # Use row factory for named columns
        cursor = conn.cursor()
        
        # Check if the questions table exists
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='questions'")
        if cursor.fetchone() is None:
            print("Error: 'questions' table not found in the database.")
            print("Please run src/db/init_database.py to create the database schema.")
            return False
            
        # Get question count
        cursor.execute("SELECT COUNT(*) as count FROM questions")
        question_count = cursor.fetchone()['count']
        print(f"Total questions in database: {question_count}")
        
        if question_count == 0:
            print("Warning: The database is empty. No questions found.")
            print("Please run src/db/init_database.py to import questions from CSV files.")
            return False
            
        # Get course IDs
        cursor.execute("SELECT DISTINCT course_id FROM questions")
        courses = [row['course_id'] for row in cursor.fetchall()]
        print(f"Courses: {', '.join(courses)}")
        
        # Get topics (descriptions)
        cursor.execute("SELECT description, COUNT(*) as count FROM questions GROUP BY description ORDER BY count DESC")
        topics = cursor.fetchall()
        print("\nTopics:")
        for topic in topics:
            print(f"  {topic['description']}: {topic['count']} questions")
            
        # Get question types
        cursor.execute("SELECT question_type, COUNT(*) as count FROM questions GROUP BY question_type ORDER BY count DESC")
        types = cursor.fetchall()
        print("\nQuestion Types:")
        for qtype in types:
            print(f"  {qtype['question_type']}: {qtype['count']} questions")
            
        # Get distribution by course and type
        print("\nDistribution by Course and Type:")
        for course in courses:
            print(f"\n  {course}:")
            cursor.execute(
                "SELECT question_type, COUNT(*) as count FROM questions WHERE course_id = ? GROUP BY question_type",
                (course,)
            )
            course_types = cursor.fetchall()
            for ctype in course_types:
                print(f"    {ctype['question_type']}: {ctype['count']} questions")
                
        # Get a sample question
        cursor.execute("SELECT * FROM questions LIMIT 1")
        sample = cursor.fetchone()
        print("\nSample Question:")
        print(f"  ID: {sample['id']}")
        print(f"  Course: {sample['course_id']}")
        print(f"  Topic: {sample['description']}")
        print(f"  Type: {sample['question_type']}")
        print(f"  Language: {sample['language']}")
        print(f"  Question: {sample['question'][:100]}..." if len(sample['question']) > 100 else f"  Question: {sample['question']}")
        
        print("\nDatabase check completed successfully. The database is ready to use.")
        return True
        
    except sqlite3.Error as e:
        print(f"SQLite error during database check: {e}")
        return False
    except Exception as e:
        print(f"Unexpected error during database check: {e}")
        return False
    finally:
        if 'conn' in locals():
            conn.close()

if __name__ == "__main__":
    # Use the provided path or the default
    db_path = sys.argv[1] if len(sys.argv) > 1 else "src/db/exam_questions.sqlite"
    success = check_database(db_path)
    
    # Set exit code based on success
    sys.exit(0 if success else 1) 