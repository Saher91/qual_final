import os
import mysql.connector
import pandas as pd
import glob
from pathlib import Path
import sys
import platform
import time
import subprocess

# Add parent directory to path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
from config.db_config import DB_CONFIG

class DatabaseInitializer:
    def __init__(self, csv_dir="Final_data_qs"):
        """Initialize the database creator with paths to CSV files."""
        # Handle path resolution intelligently
        self.base_dir = os.path.dirname(os.path.abspath(__file__))
        
        # Try multiple potential paths for CSV directory
        potential_csv_dirs = [
            csv_dir,  # Use as-is (if absolute)
            os.path.join(self.base_dir, csv_dir),  # Relative to script location
            os.path.join(os.path.dirname(self.base_dir), "pages", csv_dir),  # Look in src/pages
            os.path.join(self.base_dir, "..", "pages", csv_dir),  # Another way to look in src/pages
            os.path.join(self.base_dir, "..", "..", csv_dir),  # Look in project root
        ]
        
        # Find the first directory that exists and contains CSV files
        self.csv_dir = None
        for path in potential_csv_dirs:
            abs_path = os.path.abspath(path)
            if os.path.exists(abs_path):
                if glob.glob(os.path.join(abs_path, "*.csv")):
                    self.csv_dir = abs_path
                    print(f"Found CSV directory: {self.csv_dir}")
                    break
                else:
                    print(f"Directory exists but contains no CSV files: {abs_path}")
        
        if not self.csv_dir:
            print("ERROR: Could not find a valid CSV directory. Searched in:")
            for path in potential_csv_dirs:
                print(f"  - {os.path.abspath(path)}")
            
            # Look for CSV files in any subdirectory as a last resort
            print("Searching for CSV files in any subdirectory...")
            for root, dirs, files in os.walk(self.base_dir):
                csv_files = [f for f in files if f.endswith('.csv')]
                if csv_files:
                    self.csv_dir = os.path.abspath(root)
                    print(f"Found CSV files in: {self.csv_dir}")
                    print(f"CSV files found: {csv_files}")
                    break
        
        self.conn = None
        self.cursor = None
        
        print(f"CSV directory: {self.csv_dir}")
        print(f"MySQL database: {DB_CONFIG['database']}")
        print(f"Running on: {platform.system()}")
        
        # Check if MySQL is installed
        if not self.is_mysql_available():
            print("\n" + "="*80)
            print("ERROR: MySQL is not installed or not running on your system!")
            print("Please install MySQL before continuing:")
            print("1. Download and install XAMPP from https://www.apachefriends.org/")
            print("   OR")
            print("2. Download MySQL directly from https://dev.mysql.com/downloads/installer/")
            print("\nAfter installation:")
            print("1. Start the MySQL service")
            print("2. Run this script again")
            print("="*80 + "\n")
            sys.exit(1)

    def is_mysql_available(self):
        """Check if MySQL is installed and running."""
        try:
            # Try to connect to MySQL server
            conn = mysql.connector.connect(
                host=DB_CONFIG['host'],
                user=DB_CONFIG['user'],
                password=DB_CONFIG['password'],
                port=DB_CONFIG['port'],
                use_pure=True,
                unix_socket=None,
                connection_timeout=5  # Short timeout for quick check
            )
            conn.close()
            return True
        except mysql.connector.Error as e:
            print(f"\nMySQL Connection Error: {e}")
            error_code = getattr(e, 'errno', None)
            
            # Handle specific error codes
            if error_code == 1045:  # Access denied
                print("Access denied - check your MySQL username and password in src/config/db_config.py")
            elif error_code == 2003:  # Can't connect
                print("Can't connect to MySQL server - make sure MySQL is installed and running")
            
            # Check if MySQL is installed (different methods by platform)
            if platform.system() == 'Windows':
                # Check for MySQL service on Windows
                try:
                    # Check using PowerShell (more reliable)
                    result = subprocess.run(
                        ["powershell", "-Command", "Get-Service -Name *mysql* | Where-Object {$_.Status -eq 'Running'}"],
                        capture_output=True, text=True, timeout=5
                    )
                    if result.stdout.strip():
                        print("MySQL service is running but connection failed. Check credentials in src/config/db_config.py")
                        return False
                    
                    # Check if service exists but is not running
                    result = subprocess.run(
                        ["powershell", "-Command", "Get-Service -Name *mysql*"],
                        capture_output=True, text=True, timeout=5
                    )
                    if result.stdout.strip():
                        print("MySQL service exists but is not running. Start the service and try again.")
                        return False
                    
                    # Check common installation paths
                    common_paths = [
                        r"C:\Program Files\MySQL",
                        r"C:\Program Files (x86)\MySQL",
                        r"C:\xampp\mysql",
                        r"C:\wamp\bin\mysql"
                    ]
                    for path in common_paths:
                        if os.path.exists(path):
                            print(f"MySQL installation found at {path} but service is not running.")
                            return False
                except Exception as check_error:
                    print(f"Error checking MySQL service: {check_error}")
            else:
                # Unix-like systems check
                try:
                    result = subprocess.run(["which", "mysql"], capture_output=True, text=True, timeout=5)
                    if result.stdout.strip():
                        print("MySQL client found but server is not running or not accessible.")
                        return False
                except Exception as check_error:
                    print(f"Error checking MySQL installation: {check_error}")
            
            return False

    def create_database_schema(self, force_recreate=False):
        """Create the database schema with required tables."""
        try:
            # Connect to MySQL server without specifying database name first
            # This makes sure we can create the database if it doesn't exist
            connection_params = {
                'host': DB_CONFIG['host'],
                'user': DB_CONFIG['user'],
                'password': DB_CONFIG['password'],
                'port': DB_CONFIG['port'],
                'use_pure': True,  # Always use TCP for Windows
                'unix_socket': None  # Disable socket connection
            }
            
            print(f"Connecting to MySQL server at {connection_params['host']}:{connection_params['port']} using TCP")
            
            # Try to connect with retries
            max_retries = 3
            retry_delay = 2
            last_error = None
            
            for attempt in range(1, max_retries + 1):
                try:
                    print(f"Connection attempt {attempt} of {max_retries}...")
                    self.conn = mysql.connector.connect(**connection_params)
                    break
                except mysql.connector.Error as e:
                    last_error = e
                    print(f"Connection attempt {attempt} failed: {e}")
                    if attempt < max_retries:
                        print(f"Retrying in {retry_delay} seconds...")
                        time.sleep(retry_delay)
                    else:
                        print("All connection attempts failed!")
                        raise
            
            if not self.conn:
                if last_error:
                    raise last_error
                else:
                    raise Exception("Failed to connect to MySQL server after multiple attempts")
                
            self.cursor = self.conn.cursor(dictionary=True)
            
            # Create database if it doesn't exist
            db_name = DB_CONFIG['database']
            print(f"Creating database '{db_name}' if it doesn't exist...")
            self.cursor.execute(f"CREATE DATABASE IF NOT EXISTS `{db_name}`")
            self.cursor.execute(f"USE `{db_name}`")
            
            # First verify if the table exists
            print("Checking if questions table exists...")
            self.cursor.execute("SHOW TABLES LIKE 'questions'")
            table_exists = self.cursor.fetchone() is not None
            
            if table_exists and force_recreate:
                print("Forcing recreation of questions table.")
                self.cursor.execute('DROP TABLE questions')
                table_exists = False
            
            if not table_exists or force_recreate:
                # Create the questions table with all the required columns
                print("Creating questions table...")
                self.cursor.execute('''
                    CREATE TABLE IF NOT EXISTS questions (
                        id INT AUTO_INCREMENT PRIMARY KEY,
                        course_id VARCHAR(50) NOT NULL,
                        language VARCHAR(50) NOT NULL,
                        topic VARCHAR(255) NOT NULL,
                        description TEXT NOT NULL,
                        question_type VARCHAR(100) NOT NULL,
                        question TEXT NOT NULL,
                        solution TEXT NOT NULL,
                        test_case_1 TEXT,
                        test_case_2 TEXT,
                        test_case_3 TEXT,
                        test_case_4 TEXT,
                        Level VARCHAR(50),
                        time INT DEFAULT 0
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
                ''')
                
                # Create index on common query fields for performance
                print("Creating indexes...")
                self.cursor.execute('CREATE INDEX idx_course_id ON questions (course_id)')
                self.cursor.execute('CREATE INDEX idx_topic ON questions (topic)')
                self.cursor.execute('CREATE INDEX idx_question_type ON questions (question_type)')
                
                print("Database schema created successfully.")
            else:
                print("Questions table already exists.")
            
            self.conn.commit()
                
        except mysql.connector.Error as e:
            print(f"MySQL error: {e}")
            if self.conn:
                self.conn.rollback()
            raise
        except Exception as e:
            print(f"Error creating database schema: {e}")
            if self.conn:
                self.conn.rollback()
            raise

    def import_csv_files(self):
        """Import all CSV files from the specified directory into the database."""
        if not self.csv_dir or not os.path.exists(self.csv_dir):
            print(f"ERROR: CSV directory not found: {self.csv_dir if self.csv_dir else 'None'}")
            raise FileNotFoundError(f"CSV directory not found: {self.csv_dir}")
            
        csv_files = glob.glob(os.path.join(self.csv_dir, "*.csv"))
        if not csv_files:
            print(f"ERROR: No CSV files found in {self.csv_dir}")
            print(f"Files in directory: {os.listdir(self.csv_dir) if os.path.exists(self.csv_dir) else 'Directory not found'}")
            raise FileNotFoundError(f"No CSV files found in {self.csv_dir}")
            
        print(f"Found {len(csv_files)} CSV files to import: {[os.path.basename(f) for f in csv_files]}")
        
        try:
            # Clear existing data if any
            print("Clearing existing data from questions table...")
            self.cursor.execute("DELETE FROM questions")
            self.conn.commit()
            print("Cleared existing data from questions table.")
            
            total_imported = 0
            error_count = 0
            
            for csv_file in csv_files:
                file_name = os.path.basename(csv_file)
                print(f"Importing {file_name}...")
                
                try:
                    print(f"Reading CSV file: {csv_file}")
                    # Added error handling for CSV reading
                    try:
                        df = pd.read_csv(csv_file, encoding='utf-8')
                    except UnicodeDecodeError:
                        print(f"Unicode decode error with utf-8, trying with latin-1 encoding...")
                        df = pd.read_csv(csv_file, encoding='latin-1')
                    
                    print(f"CSV columns: {df.columns.tolist()}")
                    print(f"CSV shape: {df.shape}")
                    
                    # Rename columns to standardized format if necessary
                    column_mapping = {
                        'CourseID': 'Course ID',
                        'Course_ID': 'Course ID',
                        'Language': 'Language', 
                        'Topic': 'Topic',
                        'Description': 'Description',
                        'QuestionType': 'Question Type',
                        'Question_Type': 'Question Type',
                        'Question': 'Question',
                        'Solution': 'Solution',
                        'TestCase1': 'Test Case 1',
                        'Test_Case_1': 'Test Case 1',
                        'TestCase2': 'Test Case 2',
                        'Test_Case_2': 'Test Case 2',
                        'TestCase3': 'Test Case 3',
                        'Test_Case_3': 'Test Case 3',
                        'TestCase4': 'Test Case 4',
                        'Test_Case_4': 'Test Case 4',
                        'Level': 'Level',
                        'Time': 'Time'
                    }
                    
                    # Standardize column names
                    df.rename(columns=column_mapping, inplace=True)
                    
                    # Check required columns
                    required_columns = ['Course ID', 'Language', 'Topic', 'Description', 'Question Type', 'Question', 'Solution', 'Level']
                    missing_columns = [col for col in required_columns if col not in df.columns]
                    
                    if missing_columns:
                        print(f"Warning: File {file_name} has missing columns: {', '.join(missing_columns)}")
                        print(f"Available columns: {', '.join(df.columns)}")
                        
                        # If Topic is missing but we have Description, use Description for Topic
                        if 'Topic' in missing_columns and 'Description' in df.columns:
                            print("Using 'Description' column as 'Topic'")
                            df['Topic'] = df['Description'].copy()
                            missing_columns.remove('Topic')
                        
                        # If Description is missing but we have Topic, use Topic for Description
                        if 'Description' in missing_columns and 'Topic' in df.columns:
                            print("Using 'Topic' column as 'Description'")
                            df['Description'] = df['Topic'].copy()
                            missing_columns.remove('Description')
                        
                        # If still missing columns, skip this file
                        if missing_columns:
                            print(f"Still missing required columns: {', '.join(missing_columns)}")
                            error_count += 1
                            continue
                    
                    # Add time column if it doesn't exist
                    if 'Time' not in df.columns:
                        print("Adding default 'Time' column with value 2")
                        df['Time'] = 2  # Set default time to 2 minutes
                    
                    # Ensure all required columns have values (non-empty)
                    for col in required_columns:
                        empty_rows = df[df[col].isna() | (df[col] == '')].index.tolist()
                        if empty_rows:
                            print(f"Warning: File {file_name} has {len(empty_rows)} rows with empty '{col}' values.")
                            print(f"Example row indices: {empty_rows[:5]}...")
                            # Fill empty values with a default
                            if col == 'Topic':
                                df[col].fillna('General', inplace=True)
                            elif col == 'Description':
                                df[col].fillna('No description provided', inplace=True)
                            else:
                                # Don't fill critical columns automatically
                                print(f"Critical column '{col}' has empty values. Please fix the CSV file.")
                                error_count += 1
                                continue
                    
                    # Import records in batches to avoid memory issues
                    batch_size = 100
                    success_count = 0
                    
                    for i in range(0, len(df), batch_size):
                        batch_df = df.iloc[i:i+batch_size]
                        batch_records = []
                        
                        for _, row in batch_df.iterrows():
                            # Handle optional test case columns
                            test_case_1 = row.get('Test Case 1', '') if 'Test Case 1' in df.columns else ''
                            test_case_2 = row.get('Test Case 2', '') if 'Test Case 2' in df.columns else ''
                            test_case_3 = row.get('Test Case 3', '') if 'Test Case 3' in df.columns else ''
                            test_case_4 = row.get('Test Case 4', '') if 'Test Case 4' in df.columns else ''
                            level = row.get('Level', '') if 'Level' in df.columns else ''
                            time = row.get('Time', 2) if 'Time' in df.columns else 2  # Default to 2 minutes if not specified
                            
                            # Insert into MySQL
                            try:
                                insert_query = """
                                    INSERT INTO questions 
                                    (course_id, language, topic, description, question_type, question, solution, 
                                     test_case_1, test_case_2, test_case_3, test_case_4, Level, time)
                                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                                """
                                
                                values = (
                                    str(row['Course ID']), 
                                    str(row['Language']),
                                    str(row['Topic']),
                                    str(row['Description']),
                                    str(row['Question Type']),
                                    str(row['Question']),
                                    str(row['Solution']),
                                    str(test_case_1) if test_case_1 else None,
                                    str(test_case_2) if test_case_2 else None,
                                    str(test_case_3) if test_case_3 else None,
                                    str(test_case_4) if test_case_4 else None,
                                    str(level) if level else None,
                                    int(time) if time else 2
                                )
                                
                                self.cursor.execute(insert_query, values)
                                success_count += 1
                            except mysql.connector.Error as e:
                                print(f"Error inserting row {i}: {e}")
                                error_count += 1
                        
                        # Commit after each batch
                        self.conn.commit()
                        print(f"Imported batch {i//batch_size + 1} ({min(i+batch_size, len(df))}/{len(df)} records)")
                        
                    total_imported += success_count
                    print(f"Successfully imported {success_count} records from {file_name}")
                    
                except Exception as e:
                    print(f"Error importing file {file_name}: {e}")
                    error_count += 1
                    continue
            
            print(f"Import summary: {total_imported} records imported successfully, {error_count} errors encountered")
            
        except mysql.connector.Error as e:
            print(f"MySQL error during import: {e}")
            if self.conn:
                self.conn.rollback()
            raise
        except Exception as e:
            print(f"Error importing CSV files: {e}")
            if self.conn:
                self.conn.rollback()
            raise
    
    def get_database_stats(self):
        """Get statistics about the database."""
        if not self.conn:
            print("No database connection.")
            return {
                "connected": False,
                "database_exists": False,
                "table_exists": False,
                "records_count": 0,
                "topics": [],
                "question_types": []
            }
            
        try:
            # Check if table exists
            self.cursor.execute("SHOW TABLES LIKE 'questions'")
            table_exists = self.cursor.fetchone() is not None
            
            if not table_exists:
                return {
                    "connected": True,
                    "database_exists": True,
                    "table_exists": False,
                    "records_count": 0,
                    "topics": [],
                    "question_types": []
                }
                
            # Get record count
            self.cursor.execute("SELECT COUNT(*) as count FROM questions")
            count_result = self.cursor.fetchone()
            records_count = count_result['count'] if count_result else 0
            
            # Get unique topics
            self.cursor.execute("SELECT DISTINCT topic FROM questions")
            topics = [row['topic'] for row in self.cursor.fetchall()]
            
            # Get unique question types
            self.cursor.execute("SELECT DISTINCT question_type FROM questions")
            question_types = [row['question_type'] for row in self.cursor.fetchall()]
            
            return {
                "connected": True,
                "database_exists": True,
                "table_exists": True,
                "records_count": records_count,
                "topics": topics,
                "question_types": question_types
            }
            
        except mysql.connector.Error as e:
            print(f"MySQL error getting stats: {e}")
            return {
                "connected": True,
                "database_exists": True,
                "table_exists": False,
                "error": str(e),
                "records_count": 0,
                "topics": [],
                "question_types": []
            }
            
    def close_connection(self):
        """Close the database connection."""
        if self.conn:
            self.conn.close()
            print("Database connection closed.")
            
    def initialize(self, force_recreate=False):
        """Initialize the database with CSV data."""
        try:
            print("Creating database schema...")
            self.create_database_schema(force_recreate)
            
            print("Importing CSV files...")
            self.import_csv_files()
            
            stats = self.get_database_stats()
            print(f"Database initialization complete. {stats['records_count']} records imported.")
            print(f"Topics: {', '.join(stats['topics'])}")
            print(f"Question types: {', '.join(stats['question_types'])}")
            
            return True
        except Exception as e:
            print(f"Error initializing database: {e}")
            return False
        finally:
            self.close_connection()


if __name__ == "__main__":
    # Check for command-line arguments
    force_recreate = "--force" in sys.argv
    
    # Initialize the database
    initializer = DatabaseInitializer()
    success = initializer.initialize(force_recreate)
    
    if success:
        print("Database initialization successful.")
    else:
        print("Database initialization failed.")
        sys.exit(1) 