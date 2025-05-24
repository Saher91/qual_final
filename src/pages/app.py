from flask import Flask, request, jsonify
import mysql.connector
import json # Ensure json is imported
import os
import random
import subprocess
import tempfile
import time
import shutil
from collections import defaultdict
from flask_cors import CORS # Import CORS
import re # Import regex module
import traceback # For detailed error logging
import sys
import sqlite3
import requests # Import requests for proxy functionality
import ast

# Add parent directory to path so we can import from services
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import DB config
from config.db_config import DB_CONFIG

# Define a helper function to get a database connection
def get_db_connection():
    """Create and return a connection to the MySQL database using the DB_CONFIG."""
    try:
        connection = mysql.connector.connect(
            host=DB_CONFIG['host'],
            user=DB_CONFIG['user'],
            password=DB_CONFIG['password'],
            port=DB_CONFIG['port'],
            database=DB_CONFIG['database']
        )
        return connection
    except mysql.connector.Error as err:
        print(f"Error connecting to MySQL database: {err}")
        raise

# Now import from services - using absolute import after adding parent directory to path
from services.ExamGenerator import ExamGenerator
from services.QuestionService import QuestionService
from config.exam_config import (
    SUPPORTED_LANGUAGES,
    MAX_CODE_LENGTH,
    FORBIDDEN_IMPORTS,
    SANDBOX_TIMEOUT,
    MAX_MEMORY,
    MAX_OUTPUT_SIZE
)

# Initialize services without DB path (will use config)
exam_generator = ExamGenerator()
question_service = QuestionService()

# --- Configuration ---
# Database name from config
DATABASE_NAME = DB_CONFIG['database']

# Flag for database existence (Attempt initial check)
try:
    # Try to get status, this sets the internal db_exists flag
    question_service.get_database_status()
    DB_EXISTS = question_service.db_exists # Use the flag set by get_database_status
except Exception as e:
    print(f"Initial DB status check failed: {e}")
    DB_EXISTS = False


TEMP_CODE_DIR = tempfile.gettempdir() # Use the system's temporary directory
MAX_EXECUTION_TIME = 20 # seconds
MAX_OUTPUT_SIZE_BYTES = 1024 * 100 # 100 KB - Increased output size

# Regex for Java public class error (keep as is)
JAVA_PUBLIC_CLASS_ERROR_PATTERN = re.compile(
    r"^(.*?):(\d+): error: class (\w+) is public, should be declared in a file named \3\.java.*$",
    re.MULTILINE
)
JAVA_PUBLIC_CLASS_ERROR_REPLACEMENT = r"\1:\2: error: class '\3' must be in file named '\3.java' (Java Public Class Rule)"


# --- Helper Functions ---

# Adjusted fetch_test_cases to return empty list for flat DB - This is not used anymore by evaluation logic
# The evaluation logic now relies on the test_case_1..4 fields directly retrieved by QuestionService
def fetch_test_cases(cursor, question_id):
    """Deprecated for flat DB. Test cases are on the question object."""
    return []


# map_db_type_to_frontend is less critical now, frontend uses content. Keep for compatibility if needed elsewhere.
# This function determines the frontend type based on the 'Question Type' DB column,
# which is crucial for how the frontend renders the question and its input fields.
def map_db_type_to_frontend(db_question_type):
    """Maps database question types (from 'Question Type' column) to frontend question types."""
    db_type_lower = db_question_type.lower()
    if 'debug' in db_type_lower:
        return 'debug'
    elif 'trace' in db_type_lower or 'output' in db_type_lower:
        return 'trace'
    elif 'complete code' in db_type_lower or 'snippet' in db_type_lower or 'problem' in db_type_lower:
         # Default code type if not explicitly debug/trace
        return 'complete-code' # Correctly return here if type is found
    elif 'mcq' in db_type_lower or 'multiple choice' in db_type_lower:
        return 'mcq'
    # Add other types if needed
    return 'other' # Catch-all for types not explicitly handled


def basic_code_sanity_check(code: str):
    """Performs very basic checks for potentially malicious patterns."""
    if code is None:
        return "Code cannot be empty."

    if len(code) > MAX_CODE_LENGTH: # Use MAX_CODE_LENGTH from config
        return f"Code exceeds maximum allowed length ({MAX_CODE_LENGTH} characters)."

    # Less restrictive checks - focus only on most critical security concerns
    lower_code = code.lower()
    # Regex for system calls - more robust matching
    # Matches exec, popen, system calls with potential spaces or quotes
    system_call_pattern = re.compile(r'\b(?:runtime\.getruntime\(\)\s*\.\s*exec|processbuilder|system|exec|popen)\s*\(', re.IGNORECASE)

    if system_call_pattern.search(lower_code):
        return "Code contains forbidden system execution calls."

    # Check for common forbidden imports if necessary, though runtime calls are more direct threats
    # Example: import os, import subprocess - depending on risk tolerance
    # For a basic sandbox, checking for *usage* of system calls might be enough.
    # If specific imports are truly forbidden by config, add checks here:
    # for forbidden_import in FORBIDDEN_IMPORTS:
    #    if re.search(r'^\s*import\s+' + re.escape(forbidden_import) + r'\b', lower_code, re.MULTILINE):
    #        return f"Forbidden import: {forbidden_import}"


    return None

def cleanup_temp_dir(temp_dir):
    """Attempts to clean up the temporary directory robustly."""
    if not temp_dir or not os.path.exists(temp_dir): return
    # print(f"Attempting to clean up temporary directory: {temp_dir}") # Reduced logging for cleaner output
    try:
        # Attempt to kill processes associated with the temp dir first (more reliable on Windows)
        # We only expect specific executables (java, a.exe, python) started from this directory
        # This is a best effort cleanup.
        try:
            if os.name == 'nt': # Windows
                # Find processes whose command line contains the temp_dir path
                temp_dir_query = temp_dir.replace('\\', '\\\\') # Escape backslashes for WMI
                cmd_pattern = f"CommandLine LIKE '%{temp_dir_query}%'"
                process_names = "'java.exe', 'python.exe', 'pythonw.exe', 'a.exe'" # Possible executables
                wmic_cmd = ['wmic', 'process', 'where', f"(Name IN ({process_names})) AND {cmd_pattern}", 'get', 'ProcessId']

                result = subprocess.run(wmic_cmd, capture_output=True, text=True, timeout=5, check=False, creationflags=subprocess.CREATE_NO_WINDOW)
                pids_str = result.stdout.strip().split('\n')[1:]
                pids = [p.strip() for p in pids_str if p.strip().isdigit()]

                if pids:
                    # print(f"  Found processes {pids} associated with {temp_dir}. Attempting taskkill...")
                    # Force kill process tree (/T) for each PID
                    kill_cmd_base = ['taskkill', '/F', '/T', '/PID'] # Need /PID now
                    for pid in pids:
                        try:
                             subprocess.run(kill_cmd_base + [pid], capture_output=True, text=True, timeout=5, check=False, creationflags=subprocess.CREATE_NO_WINDOW)
                        except Exception:
                             pass # Ignore errors killing individual processes
                    time.sleep(0.2) # Short delay after killing
            else: # Linux/macOS
                 # Use pkill -f to kill processes with command lines matching the temp_dir path
                 # Be very cautious with pkill patterns in production. This pattern is specific.
                 try:
                     subprocess.run(['pkill', '-f', temp_dir], capture_output=True, text=True, timeout=5, check=False)
                     time.sleep(0.1)
                 except FileNotFoundError:
                     pass # pkill not found, ignore

        except Exception as kill_error:
            # print(f"  Error during process termination attempt for {temp_dir}: {kill_error}")
            pass # Ignore process killing errors, proceed to rmtree

        # Attempt directory removal using shutil.rmtree (most reliable cross-platform)
        shutil.rmtree(temp_dir, ignore_errors=True)

    except Exception as overall_cleanup_error:
        print(f"  An unexpected error occurred during cleanup of {temp_dir}: {overall_cleanup_error}")

    # Optional: Final check if cleanup failed
    # if os.path.exists(temp_dir):
    #     print(f"Warning: Failed to completely clean up temporary directory: {temp_dir}")


# Refined format_question_for_frontend to map flat CSV columns to frontend types
# It now receives the internal_desired_type (determined by generate_test based on DB 'Question Type' column)
# to correctly structure the output using the generic 'Question' and 'Solution' DB columns.
def format_question_for_frontend(q_data, internal_desired_type):
    """Format a question from the database for frontend consumption."""
    try:
        # Map question type first
        frontend_type = internal_desired_type or ''  # Use the provided type or default to empty
        if not frontend_type:
            # If not explicitly provided, determine from the question_type field
            db_type = q_data.get('Question Type', '').lower()
            if 'debug' in db_type:
                frontend_type = 'debug'
            elif 'trace' in db_type or 'output' in db_type:
                frontend_type = 'trace'
            elif 'complete code' in db_type or 'snippet' in db_type or 'problem' in db_type:
                 # Default code type if not explicitly debug/trace
                frontend_type = 'complete-code' # Fixed: Set frontend_type instead of returning
            elif 'mcq' in db_type or 'multiple choice' in db_type:
                frontend_type = 'mcq'
            else:
                frontend_type = 'other' # Catch-all for types not explicitly handled

        # Skip if not matching desired type IF internal_desired_type was specified
        if internal_desired_type and frontend_type != internal_desired_type:
            return None

        # Base fields common to all question types
        formatted_q = {
            'id': q_data.get('id'),
            'type': frontend_type,
            'category': q_data.get('Topic', ''),  # Map Topic to category
            'question': q_data.get('Description', ''),  # Description contains the question text
            'language': q_data.get('Language', '').lower(),
            'course_id': q_data.get('Course ID', '')  # <-- Add this line
        }

        # Add type-specific fields
        if frontend_type == 'complete-code':
            formatted_q['completeCodeTask'] = q_data.get('Question', '')  # Question column contains code/task
            formatted_q['completeCodeSolution'] = q_data.get('Solution', '')
        elif frontend_type == 'trace':
            formatted_q['traceFindOutputTask'] = q_data.get('Question', '')  # Code to trace
            formatted_q['traceFindOutputSolution'] = q_data.get('Solution', '')  # Expected output
        elif frontend_type == 'debug':
            formatted_q['debugCorrectTask'] = q_data.get('Question', '')  # Code with bugs
            formatted_q['debugCorrectSolution'] = q_data.get('Solution', '')  # Corrected code
        elif frontend_type == 'mcq':
            formatted_q['answer'] = q_data.get('Solution', '')  # Correct answer
            # Parse options from question if needed (future enhancement)

        # Map test cases if they exist
        test_cases = []
        for i in range(1, 5):  # Check test_case_1 through test_case_4
            test_case_key = f'test_case_{i}'
            if test_case_value := q_data.get(test_case_key):
                parts = test_case_value.split('→')
                if len(parts) >= 2:
                    test_case = {
                        'input': parts[0].strip(),
                        'expected_output': parts[1].strip()
                    }
                    test_cases.append(test_case)

        if test_cases:
            formatted_q['test_cases'] = test_cases

        # Debug log formatted question
        print(f"Formatted question ID {formatted_q['id']} of type {formatted_q['type']}")

        return formatted_q
    except Exception as e:
        print(f"Error formatting question: {e}")
        return None


def clean_special_chars(text):
    """Clean special characters from input text."""
    if text is None:
        return ""

    try:
        # Replace arrow characters with space
        cleaned = text.replace('→', ' ').replace('->', ' ')

        # Remove all types of quotes to avoid syntax errors
        cleaned = cleaned.replace('"', '').replace("'", "")
        cleaned = cleaned.replace('"', '').replace('"', '') # Redundant line? Keep as is per original
        cleaned = cleaned.replace(''', '').replace(''', '') # Redundant line? Keep as is per original

        # Clean other potentially problematic characters
        cleaned = cleaned.replace('\u2028', '\n').replace('\u2029', '\n')  # Line/paragraph separators

        # Important: We're preserving commas for proper input parsing
        # This helps with inputs like "test, 1" which need to be split on commas

        return cleaned
    except Exception as e:
        print(f"Error in clean_special_chars: {e}")
        return str(text)  # Return as string in case of non-string input

def execute_student_code(code, language, test_input, temp_dir):
    # Normalize language aliases
    if language == 'c++':
        language = 'cpp'
    if language.lower() in ['jav', 'java']:
        language = 'java'
    """Execute student code with the given input and return the result."""
    # Default values
    source_filename = ''
    executable_name = ''
    executable_path = ''
    main_class_name = 'Main' # Enforce Main class name for Java
    compile_cmd = []
    run_cmd = []

    # Ensure test_input is a string, defaulting to empty string if None
    if test_input is None:
        test_input = ""

    try:
        # Log what we're executing for debugging
        print(f"Executing code with input: '{test_input}'")

        # Set up files and commands for execution based on language
        if language == 'python':
            source_filename = 'main.py'
            source_path = os.path.join(temp_dir, source_filename)

            # Extract imports and ensure they're at the top
            code_lines = code.split('\n')
            imports = [line for line in code_lines if line.strip().startswith(('import ', 'from '))]
            other_code = [line for line in code_lines if not line.strip().startswith(('import ', 'from '))]

            # Check if code has main block or is just a function definition
            has_main = "__name__ == '__main__'" in code or '__name__ == "__main__"' in code
            has_print = "print(" in code
            # Use a more robust regex that accounts for possible decorators or class methods
            # Simple approach: just look for a function definition that doesn't look like a method (__init__, etc.)
            function_match = re.search(r'^\s*def\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(', '\n'.join(other_code), re.MULTILINE)

            # Check if this is just a function definition with no test input
            is_function_only = function_match and not has_main and not has_print and not test_input.strip()
            
            # If it's just a function definition and no input, don't add a main block
            # This is likely just a "compile check" or "run code" without execution
            if is_function_only:
                print(f"Function definition detected with no input. Skipping execution.")
                final_code = '\n'.join(imports + [''] + other_code)
                with open(source_path, 'w', encoding='utf-8') as f:
                    f.write(final_code)
                
                # For Python, we'll just do a syntax check without execution
                cmd = ['python', '-m', 'py_compile', source_path]
                compile_result = subprocess.run(
                    cmd,
                    cwd=temp_dir,
                    capture_output=True,
                    text=True,
                    timeout=MAX_EXECUTION_TIME
                )
                
                if compile_result.returncode != 0:
                    # Compilation/syntax check failed
                    return {
                        'output': '',
                        'error': f"Syntax Error:\n{compile_result.stderr.strip()}"
                    }
                else:
                    # Compilation succeeded, return empty string (not a message)
                    return {
                        'output': '',
                        'error': None
                    }
            
            # Add a main block for functions that don't have one AND if the student code isn't just bare statements
            # If the code is just `print("hello")`, we don't need to inject a main block.
            # We only need to inject if it defines a function AND doesn't call it or print directly
            # AND there is test input to process
            elif function_match and not has_main and not has_print and test_input.strip():
                function_name = function_match.group(1)
                if not function_name.startswith('_') and function_name not in ['__init__', '__call__']:
                    print(f"Adding main function to execute {function_name} with test input: '{test_input}'")
                    cleaned_test_input = clean_special_chars(test_input)
                    user_input_string_literal = json.dumps(cleaned_test_input)
                    main_block_template = """
# Auto-generated main function to handle test input (Codeforces style)
def codeforces_format(obj):
    if isinstance(obj, list):
        return '[' + ', '.join(codeforces_format(x) for x in obj) + ']'
    elif isinstance(obj, tuple):
        return '(' + ', '.join(codeforces_format(x) for x in obj) + ')'
    elif isinstance(obj, str):
        return obj
    else:
        return str(obj)

import sys
import json
import ast
import re

if __name__ == "__main__":
    try:
        user_input_string = {0}
        input_for_parsing = user_input_string.strip()
        
        # Handle list/tuple inputs with special parsing
        if ',' in input_for_parsing and ('[' in input_for_parsing or '(' in input_for_parsing):
            try:
                # First try direct literal_eval
                parsed = ast.literal_eval(input_for_parsing)
                if isinstance(parsed, (tuple, list)):
                    # If it's a single tuple/list, wrap it in a list
                    if not isinstance(parsed[0], (tuple, list)):
                        parsed = [parsed]
                    # Convert tuples to lists if needed
                    args = [list(x) if isinstance(x, tuple) else x for x in parsed]
                else:
                    # If it's a single value, wrap it in a list
                    args = [[parsed]]
            except:
                # If literal_eval fails, try to parse manually
                # Split by commas that are not inside brackets/parentheses
                parts = []
                current = ""
                bracket_count = 0
                for char in input_for_parsing:
                    if char in '([':
                        bracket_count += 1
                        current += char
                    elif char in ')]':
                        bracket_count -= 1
                        current += char
                    elif char == ',' and bracket_count == 0:
                        if current.strip():
                            parts.append(current.strip())
                        current = ""
                    else:
                        current += char
                if current.strip():
                    parts.append(current.strip())

                # Process each part
                args = []
                for part in parts:
                    try:
                        # Try to evaluate each part
                        evaluated = ast.literal_eval(part)
                        # Convert tuples to lists if needed
                        if isinstance(evaluated, tuple):
                            evaluated = list(evaluated)
                        args.append(evaluated)
                    except:
                        # If evaluation fails, try to handle variables
                        # Replace brackets/parentheses and split by comma
                        part = part.replace('[', '').replace(']', '').replace('(', '').replace(')', '')
                        values = [v.strip() for v in part.split(',') if v.strip()]
                        args.append(values)
        else:
            # Handle regular inputs
            if ',' in input_for_parsing:
                args = [arg.strip() for arg in input_for_parsing.split(',')]
            else:
                args = input_for_parsing.split()
            
            # Convert args to appropriate types
            processed_args = []
            for arg in args:
                try:
                    if isinstance(arg, (list, tuple, dict)):
                        # Convert tuples to lists
                        if isinstance(arg, tuple):
                            arg = list(arg)
                        processed_args.append(arg)
                    elif isinstance(arg, str) and (arg.startswith('[') and arg.endswith(']') or 
                                                 arg.startswith('(') and arg.endswith(')')):
                        evaluated = ast.literal_eval(arg)
                        # Convert tuples to lists
                        if isinstance(evaluated, tuple):
                            evaluated = list(evaluated)
                        processed_args.append(evaluated)
                    elif arg.isdigit() or (isinstance(arg, str) and arg.startswith('-') and len(arg) > 1 and arg[1:].isdigit()):
                        processed_args.append(int(arg))
                    elif isinstance(arg, str) and ('.' in arg or (arg.startswith('-') and '.' in arg[1:])):
                        processed_args.append(float(arg))
                    else:
                        processed_args.append(arg)
                except:
                    processed_args.append(arg)
            args = processed_args

        func = globals().get('{1}')
        if callable(func):
            result = func(*args)
            print(codeforces_format(result))
        else:
            raise NameError(f"Function '{1}' not found or is not callable in the global scope.")
    except Exception as e:
        print(f"Error: {{type(e).__name__}}: {{str(e)}}", file=sys.stderr)
        import traceback
        traceback.print_exc(file=sys.stderr)
"""
                    main_block = main_block_template.format(user_input_string_literal, function_name)
                    other_code.append('\n' + main_block)

            final_code = '\n'.join(imports + [''] + other_code) # Add an empty line after imports
            with open(source_path, 'w', encoding='utf-8') as f:
                f.write(final_code)

            # Use python3 command for better compatibility
            cmd = ['python3' if os.name != 'nt' else 'python', source_path]

            # No compilation phase for Python
            compile_result = None # Indicate no compilation happened

        elif language == 'java':
            source_filename = f'{main_class_name}.java'
            source_path = os.path.join(temp_dir, source_filename)
            with open(source_path, 'w', encoding='utf-8') as f:
                f.write(code)

            # Compile Java code - output class files to temp_dir
            compile_cmd = ['javac', '-d', temp_dir, source_path]
            compile_result = subprocess.run(
                compile_cmd,
                cwd=temp_dir, # Use temp_dir as CWD for compilation output
                capture_output=True,
                text=True,
                timeout=MAX_EXECUTION_TIME
            )

            if compile_result.returncode != 0:
                # Handle specific Java public class error during compilation
                compile_error_output = compile_result.stderr.strip()
                compile_error_output = JAVA_PUBLIC_CLASS_ERROR_PATTERN.sub(JAVA_PUBLIC_CLASS_ERROR_REPLACEMENT, compile_error_output, count=1)
                # Return compilation error immediately
                return {
                    'output': '',
                    'error': f"Compilation Error:\n{compile_error_output}"
                }

            # Execute compiled Java code - run from temp_dir, specifying classpath
            cmd = ['java', '-classpath', temp_dir, main_class_name]


        elif language == 'cpp':
            source_filename = 'main.cpp'
            source_path = os.path.join(temp_dir, source_filename)
            executable_name = 'a.exe' if os.name == 'nt' else 'a.out'
            executable_path = os.path.join(temp_dir, executable_name) # Absolute path for output

            with open(source_path, 'w', encoding='utf-8') as f:
                f.write(code)

            # Compile C++ code (add -mconsole on Windows to avoid WinMain error)
            if os.name == 'nt':
                compile_cmd = ['g++', source_path, '-o', executable_path, '-std=c++17', '-Wall', '-Wextra', '-mconsole']
            else:
                compile_cmd = ['g++', source_path, '-o', executable_path, '-std=c++17', '-Wall', '-Wextra']
            compile_result = subprocess.run(
                compile_cmd,
                cwd=temp_dir, # CWD can be temp_dir, output path is absolute
                capture_output=True,
                text=True,
                timeout=MAX_EXECUTION_TIME
            )

            if compile_result.returncode != 0:
                 # Return compilation error immediately
                return {
                    'output': '',
                    'error': f"Compilation Error:\n{compile_result.stdout.strip()}\n{compile_result.stderr.strip()}".strip()
                }

            # Delay for Windows AV/FS after successful C++ compile
            if os.name == 'nt':
                 time.sleep(0.5) # Shorter delay might be sufficient

            # Execute compiled C++ code - run using absolute path
            cmd = [executable_path]

        elif language == 'c':
            source_filename = 'main.c'
            source_path = os.path.join(temp_dir, source_filename)
            executable_name = 'a.exe' if os.name == 'nt' else 'a.out'
            executable_path = os.path.join(temp_dir, executable_name)

            with open(source_path, 'w', encoding='utf-8') as f:
                f.write(code)

            # Compile C code (add -mconsole on Windows to avoid WinMain error)
            if os.name == 'nt':
                compile_cmd = ['gcc', source_path, '-o', executable_path, '-std=c99', '-Wall', '-Wextra', '-mconsole']
            else:
                compile_cmd = ['gcc', source_path, '-o', executable_path, '-std=c99', '-Wall', '-Wextra']
            compile_result = subprocess.run(
                compile_cmd,
                cwd=temp_dir,
                capture_output=True,
                text=True,
                timeout=MAX_EXECUTION_TIME
            )

            if compile_result.returncode != 0:
                return {
                    'output': '',
                    'error': f"Compilation Error:\n{compile_result.stdout.strip()}\n{compile_result.stderr.strip()}".strip()
                }

            # Delay for Windows AV/FS after successful C compile
            if os.name == 'nt':
                time.sleep(0.5)

            # Execute compiled C code
            cmd = [executable_path]

        else:
             # Return error for unsupported language
            return {'output': '', 'error': f"Unsupported language for execution: {language}"}


        # --- Execution Phase ---
        # If compilation was needed and succeeded (compile_result is not None and returncode is 0), proceed to execution.
        # If language is Python, compile_result is None, and we proceed directly.
        if compile_result is None or (compile_result.returncode == 0):

            process_group_flags = 0
            if os.name == 'nt':
                 process_group_flags = subprocess.CREATE_NO_WINDOW

            # Execute with input
            # Provide the raw test_input string to subprocess.run
            execution_result = subprocess.run(
                cmd,
                cwd=temp_dir,
                input=test_input, # Use the original test_input string as stdin
                capture_output=True,
                text=True, # Use text mode for input/output
                timeout=MAX_EXECUTION_TIME,
                close_fds=True if os.name != 'nt' else False, # Close FDs on non-Windows
                creationflags=process_group_flags
            )

            # Log the results
            print(f"Execution stdout: '{execution_result.stdout.strip()}'")
            print(f"Execution stderr: '{execution_result.stderr.strip()}'")

            # Truncate output if necessary
            run_stdout = execution_result.stdout.encode('utf-8')[:MAX_OUTPUT_SIZE_BYTES].decode('utf-8', errors='ignore')
            if len(execution_result.stdout.encode('utf-8')) > MAX_OUTPUT_SIZE_BYTES:
                 run_stdout += "\n... (output truncated)"

            # Runtime errors usually go to stderr
            run_stderr = execution_result.stderr.encode('utf-8')[:MAX_OUTPUT_SIZE_BYTES].decode('utf-8', errors='ignore')
            if len(execution_result.stderr.encode('utf-8')) > MAX_OUTPUT_SIZE_BYTES:
                 run_stderr += "\n... (stderr truncated)"

            # Check runtime return code for errors not captured by stderr
            # A non-zero exit code often indicates a crash
            if execution_result.returncode != 0 and not run_stderr.strip():
                 run_stderr = f"Execution failed with non-zero exit code {execution_result.returncode}."
            elif execution_result.returncode != 0 and run_stderr.strip():
                 pass # Keep run_stderr as captured if non-zero exit and stderr exist


            return {
                'output': run_stdout.strip(),
                'error': run_stderr.strip() if run_stderr.strip() else None
            }
        else:
             # This case should ideally not be reached
             return {'output': '', 'error': 'Compilation failed (internal logic error)'}


    except Exception as e:
        # Catch any unexpected errors *outside* the subprocess execution, like file write issues or subprocess spawning errors
        print(f"Error during execute_student_code (setup/subprocess): {traceback.format_exc()}")
        return {'output': '', 'error': f"An unexpected server error occurred during execution setup: {str(e)}"}


# Update the get_test_case_results function for better test case handling and structure
def get_test_case_results(code, question_id, language):
    """
    Evaluates student code against all test cases and returns comprehensive results.
    """
    temp_dir = None
    # Initialize phases for CodeForces-like output
    phases = [
        {"name": "Preparation", "status": "running", "message": "Setting up execution environment."},
        {"name": "Compilation", "status": "skipped", "message": "Compilation phase."},
        {"name": "Test Execution", "status": "skipped", "message": "Running test cases."},
        {"name": "Verification", "status": "skipped", "message": "Verifying results."},
    ]

    try:
        # Create temporary directory for execution
        temp_dir = tempfile.mkdtemp(prefix=f"student_code_{question_id}_")
        phases[0]["status"] = "success"
        phases[0]["message"] = f"Execution environment setup in {temp_dir}."

        # Get question data using QuestionService
        question_data = question_service.get_question_by_id(question_id)
        if not question_data:
            phases[0]["status"] = "error"
            phases[0]["message"] = f"Question with ID {question_id} not found."
            return {
                "status": "error",
                "error": phases[0]["message"],
                "testResults": [],
                "summary": "Question not found",
                "phases": phases
            }

        # For compiled languages, do compilation check first using execute_student_code
        if language in ['java', 'cpp']:
            phases[1]["status"] = "running"
            phases[1]["message"] = f"Compiling {language} code."

            # execute_student_code handles compilation and returns error if it fails
            # We pass an empty string as input here, as input isn't relevant for compilation check
            compilation_check_result = execute_student_code(code, language, "", temp_dir)

            if compilation_check_result.get('error') and "Compilation Error:" in compilation_check_result['error']:
                # Compilation failed
                phases[1]["status"] = "failed" # Changed status to 'failed' for clarity
                phases[1]["message"] = compilation_check_result['error']
                # Return compilation error details
                return {
                    "status": "compilation_error",
                    "error": compilation_check_result['error'],
                    "testResults": [],
                    "summary": "Compilation failed",
                    "phases": phases
                }
            else:
                 # Compilation successful or not needed (Python)
                 phases[1]["status"] = "success"
                 phases[1]["message"] = "Compilation successful."
        else:
            phases[1]["status"] = "skipped"
            phases[1]["message"] = "Compilation skipped (Python)."


        # Get test cases from question data object
        test_cases_raw = []
        for i in range(1, 5):  # Check for test_case_1 through test_case_4 fields
            test_case_content = getattr(question_data, f'test_case_{i}', None)
            if test_case_content and test_case_content.strip():
                # Clean special characters from test case content
                cleaned_content = clean_special_chars(test_case_content.strip())
                test_cases_raw.append({
                    'id': i,
                    'content': cleaned_content
                })

        # Print test cases for debugging
        print(f"Raw test cases for question {question_id}:", [tc['content'] for tc in test_cases_raw])

        if not test_cases_raw:
            phases[2]["status"] = "error" # Changed status to 'error'
            phases[2]["message"] = "No test cases found for this question."
            phases[3]["status"] = "skipped" # Verification skipped if no tests
            return {
                "status": "error", # Overall status error
                "error": "No test cases available",
                "testResults": [],
                "summary": "No test cases to evaluate",
                "phases": phases
            }

        # Execute code against each test case
        phases[2]["status"] = "running"
        phases[2]["message"] = f"Running {len(test_cases_raw)} test cases."

        results = []
        all_passed = True

        for i, test_case in enumerate(test_cases_raw):
            test_id = test_case['id']
            test_content = test_case['content']

            # Parse test case into input and expected output using multiple possible formats
            input_part = ""
            expected_output = ""

            # Try different delimiting patterns
            if '|' in test_content:
                # Format: "input|output"
                parts = test_content.split('|', 1)
                input_part = parts[0].strip()
                expected_output = parts[1].strip()
            elif "Expected Output:" in test_content:
                # Format: "Input: ... Expected Output: ..."
                parts = test_content.split("Expected Output:", 1)
                input_part = parts[0].replace("Input:", "", 1).strip()
                expected_output = parts[1].strip()
            elif "Output:" in test_content:
                # Format: "Input: ... Output: ..."
                parts = test_content.split("Output:", 1)
                input_part = parts[0].replace("Input:", "", 1).strip()
                expected_output = parts[1].strip()
            else:
                # If we can't find a delimiter but we see "Input:" at the start, try to extract just the input part
                if test_content.startswith("Input:"):
                    input_part = test_content.replace("Input:", "", 1).strip()
                else:
                    # Default: treat entire content as input with no expected output
                    input_part = test_content
                expected_output = "" # Ensure expected_output is empty string if no delimiter found

            # Log the parsed test case
            print(f"Test case {test_id}: Input='{input_part}', Expected='{expected_output}'")

            phases[2]["message"] = f"Running test case {i + 1} / {len(test_cases_raw)}."

            # Execute the code with this test input using the temp_dir already created
            execution_result = execute_student_code(code, language, input_part, temp_dir)

            actual_output = execution_result.get('output', '') # Do not strip here, strip during comparison
            error = execution_result.get('error')

            # Log the execution result
            print(f"Execution result Test {test_id}: Output='{actual_output}', Error={error is not None}")

            # Normalize outputs for comparison (strip whitespace)
            # Use splitlines to handle multi-line outputs, then join with a single space
            norm_actual = " ".join(actual_output.splitlines()).strip()
            norm_expected = " ".join(expected_output.splitlines()).strip()


            # Check if the output matches and there were no errors
            passed = False
            comparison_details = "Outputs did not match." # Default detail

            if not error:  # Only check for passing if there's no error
                # Try exact match first (after normalization)
                if norm_actual == norm_expected:
                    passed = True
                    comparison_details = "Exact match after normalization."
                # Try case-insensitive match
                elif norm_actual.lower() == norm_expected.lower():
                    passed = True
                    comparison_details = "Case-insensitive match after normalization."
                # Try ignoring spaces completely
                elif re.sub(r'\s', '', norm_actual) == re.sub(r'\s', '', norm_expected):
                    passed = True
                    comparison_details = "Match ignoring all spaces."
                # Try ignoring spaces and case
                elif re.sub(r'\s', '', norm_actual.lower()) == re.sub(r'\s', '', norm_expected.lower()):
                    passed = True
                    comparison_details = "Case-insensitive match ignoring all spaces."
                # Try handling boolean values (True/False) - special case for boolean functions
                elif norm_actual.lower() in ['true', 'false'] and norm_expected.lower() in ['true', 'false']:
                    if norm_actual.lower() == norm_expected.lower():
                        passed = True
                        comparison_details = "Boolean value match."
                # Try numeric comparison if both look like numbers
                else:
                    try:
                        actual_num = float(norm_actual)
                        expected_num = float(norm_expected)
                        # Allow small floating point differences
                        if abs(actual_num - expected_num) < 0.0001:
                            passed = True
                            comparison_details = "Numeric match within tolerance."
                        else:
                            comparison_details = f"Numeric values {actual_num} vs {expected_num} did not match."
                    except (ValueError, TypeError):
                        # Not numbers, stick with string comparison result (failed)
                        comparison_details = "String comparison failed."
            else:
                 comparison_details = "Execution resulted in an error."


            if not passed:
                all_passed = False

            results.append({
                'test_number': test_id,
                'input': input_part,
                'expected': expected_output, # Use original expected for display
                'actual': actual_output,     # Use original actual for display
                'norm_actual': norm_actual, # Include normalized for debug
                'norm_expected': norm_expected, # Include normalized for debug
                'error': error,
                'passed': passed,
                'comparison_details': comparison_details # Add comparison details
            })

        # Update phase 2 status based on if any tests ran, even if all failed
        if results:
             phases[2]["status"] = "success" # Test execution phase itself succeeded in running tests
             phases[2]["message"] = f"Test execution completed. {sum(1 for r in results if r['passed'])}/{len(results)} tests passed."
        else:
             phases[2]["status"] = "skipped" # No tests were actually run
             phases[2]["message"] = "No test cases processed."


        phases[3]["status"] = "success" if all_passed else "failed"
        phases[3]["message"] = f"Verification complete. Code is {'correct' if all_passed else 'incorrect'}."

        # Create summary message
        passed_count = sum(1 for r in results if r['passed'])
        total_count = len(results)
        if all_passed:
            summary = f"Accepted: Passed all {total_count} test cases!"
        elif total_count > 0: # Handle case with tests but none passed
            summary = f"Partially Accepted: Passed {passed_count} of {total_count} test cases."
        else: # Case where no tests were found/run
             summary = "No test cases evaluated."


        return {
            "status": "success", # Overall status indicates the evaluation process completed without crashing
            "isCorrect": all_passed,
            "testResults": results,
            "summary": summary,
            "phases": phases
        }

    except Exception as e:
        # Catch any unexpected errors *during* the test case evaluation loop or setup
        print(f"Error in get_test_case_results for Q{question_id}: {traceback.format_exc()}")
        phases[-1]["status"] = "error"
        phases[-1]["message"] = f"An unexpected server error occurred: {str(e)}"
        # Ensure error phase is marked
        for phase in phases:
             if phase['status'] == 'running':
                  phase['status'] = 'error'
                  phase['message'] = f"Phase interrupted by server error: {str(e)}"

        return {
            "status": "error", # Overall status indicates failure due to internal error
            "error": f"Server error during evaluation: {str(e)}",
            "testResults": [], # No valid test results if server crashed
            "summary": "Evaluation failed due to server error",
            "phases": phases
        }
    finally:
        # Clean up temporary directory if it was created
        if temp_dir and os.path.exists(temp_dir):
            cleanup_temp_dir(temp_dir)


# --- Flask App Setup ---
app = Flask(__name__)

# Configure CORS with simple, permissive configuration
CORS(app, resources={r"/api/*": {"origins": "*"}})

@app.after_request
def add_cors_headers(response):
    response.headers['Access-Control-Allow-Origin'] = '*'
    response.headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization'
    response.headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, OPTIONS'

    if request.method == 'OPTIONS':
        return response
    return response


# --- API Routes ---

# Auth proxy routes to forward auth requests to the Node.js server
@app.route('/api/auth/<path:subpath>', methods=['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'])
def auth_proxy(subpath):
    """Proxy auth requests to the Node.js server running on port 5000."""
    print(f"Received {request.method} request for /api/auth/{subpath}")

    if request.method == 'OPTIONS':
        # Handle OPTIONS requests directly
        response = jsonify({})
        response.headers['Access-Control-Allow-Origin'] = '*'
        response.headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization'
        response.headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, OPTIONS'
        return response

    # Forward the request to the Node.js server
    node_url = f'http://localhost:5000/api/auth/{subpath}'
    print(f"Forwarding request to {node_url}")

    try:
        # Simply forward the request body as-is
        data = request.get_data()
        headers = {'Content-Type': request.content_type} if request.content_type else {}
        # Also forward any Authorization header for user info
        if 'Authorization' in request.headers:
             headers['Authorization'] = request.headers['Authorization']

        # Print debug information
        if request.is_json:
            print(f"Request JSON data: {request.get_json()}")

        # Make the request to the Node.js server
        print(f"Sending {request.method} request to Node.js server")
        response = requests.request(
            method=request.method,
            url=node_url,
            headers=headers,
            data=data
        )

        print(f"Node.js server responded with status {response.status_code}")

        # Return the response data directly
        flask_response = app.response_class(
            response=response.content,
            status=response.status_code,
            mimetype=response.headers.get('Content-Type', 'application/json')
        )

        # Add CORS headers
        flask_response.headers['Access-Control-Allow-Origin'] = '*'

        return flask_response

    except requests.RequestException as e:
        print(f"Error proxying request to Node.js server: {e}")
        return jsonify({"error": f"Auth service unavailable or error: {str(e)}"}), 503

# Keep check-db and check-database routes as they are
@app.route('/api/check-db', methods=['GET'])
def check_db_status():
    """Checks if the necessary database exists and contains the table."""
    # print("Received request for /api/check-db")
    conn = None
    try:
        # Connect to MySQL server (database might not exist yet)
        conn = mysql.connector.connect(
            host=DB_CONFIG['host'],
            user=DB_CONFIG['user'],
            password=DB_CONFIG['password'],
            port=DB_CONFIG['port'],
            database=DB_CONFIG['database'] # Try connecting directly to the DB
        )
        cursor = conn.cursor()

        # Check if the 'questions' table exists in the selected database
        cursor.execute("SHOW TABLES LIKE 'questions'")
        table_exists = cursor.fetchone() is not None

        if table_exists:
            # Count questions for a better status report
            cursor.execute("SELECT COUNT(*) FROM questions")
            count = cursor.fetchone()[0]
            # print(f"Database '{DATABASE_NAME}' and table 'questions' found with {count} questions.")
            return jsonify({
                "databaseExists": True,
                "tableExists": True,
                "totalQuestions": count,
                "message": f"Database and table found with {count} questions."
            }), 200
        else:
            # print(f"Database '{DATABASE_NAME}' found, but 'questions' table is missing.")
            # Check if database exists but table is missing
            try:
                conn_no_db = mysql.connector.connect( # Connect without specifying database
                    host=DB_CONFIG['host'],
                    user=DB_CONFIG['user'],
                    password=DB_CONFIG['password'],
                    port=DB_CONFIG['port']
                )
                cursor_no_db = conn_no_db.cursor()
                cursor_no_db.execute(f"SHOW DATABASES LIKE '{DATABASE_NAME}'")
                db_exists_only = cursor_no_db.fetchone() is not None
                conn_no_db.close()

                if db_exists_only:
                    return jsonify({
                       "databaseExists": True,
                       "tableExists": False,
                       "totalQuestions": 0,
                       "message": f"Database found, but expected table 'questions' is missing. Please ensure the CSV was loaded correctly."
                    }), 500 # Still a server setup issue if table is missing
                else:
                    # This case should be caught by the primary connect, but handle as fallback
                    return jsonify({
                       "databaseExists": False,
                       "tableExists": False,
                       "totalQuestions": 0,
                       "message": f"Database '{DATABASE_NAME}' not found. Please run database initialization."
                    }), 500
            except Exception as inner_e:
                print(f"Error in inner DB check: {inner_e}")
                return jsonify({
                    "databaseExists": False,
                    "tableExists": False,
                    "totalQuestions": 0,
                    "message": f"Error checking database existence: {inner_e}"
                }), 500

    except mysql.connector.Error as e:
        # Specific handling for database connection errors
        print(f"MySQL Connection Error in /api/check-db: {e}")
        # Check if error code indicates database not found (Error 1049) or access denied (Error 1045)
        if e.errno == mysql.connector.errorcode.ER_BAD_DB_ERROR:
            return jsonify({
               "databaseExists": False,
               "tableExists": False,
               "totalQuestions": 0,
               "message": f"Database '{DATABASE_NAME}' not found. Please run database initialization."
            }), 500 # Still a server config issue
        elif e.errno == mysql.connector.errorcode.ER_ACCESS_DENIED_ERROR:
            return jsonify({
               "databaseExists": False,
               "tableExists": False,
               "totalQuestions": 0,
               "message": "Database access denied. Check username, password, host, and port in config/db_config.py"
            }), 500 # Still a server config issue
        else:
            print(f"Unhandled MySQL error in /api/check-db: {e}")
            traceback.print_exc()
            return jsonify({
               "databaseExists": False,
               "tableExists": False,
               "totalQuestions": 0,
               "message": f"Database connection error: {e}. Ensure MySQL is running and credentials are correct."
            }), 500
    except Exception as e:
        print(f"Unexpected error checking database integrity: {e}")
        traceback.print_exc()
        return jsonify({
            "databaseExists": False,
            "tableExists": False,
            "totalQuestions": 0,
            "message": f"System Error checking database: {e}"
        }), 500
    finally:
        if conn:
            try:
                conn.close()
            except Exception:
                pass

# This route might become redundant if check-db is sufficient, keep for now
@app.route('/api/check-database', methods=['GET'])
def check_database_status():
    """Check the database status using the QuestionService."""
    try:
        db_status = question_service.get_database_status()
        return jsonify(db_status), 200
    except Exception as e:
        print(f"Error checking database via service: {e}")
        traceback.print_exc()
        # Return a 500 status code as it's a server-side issue accessing the DB
        return jsonify({
            "database_exists": question_service.db_exists, # Use the service's flag
            "table_exists": False, # Assume table doesn't exist or can't be checked if service failed
            "total_questions_in_db": 0,
            "error": f"Failed to get database status: {str(e)}. Ensure database is running and config is correct."
        }), 500


@app.route('/api/check-questions', methods=['GET'])
def check_questions_status():
    """Check if questions are loaded and available in the service."""
    try:
        # Ensure questions are loaded by the service if needed
        question_service.ensure_questions_loaded()

        # Get statistics about available questions from the service
        stats = question_service.get_topic_statistics()
        total_loaded = sum(sum(counts.values()) for counts in stats['topic_distribution'].values())

        # Check if enough questions are loaded to generate a test (e.g., minimum per type)
        # This logic might need refinement based on desired exam structure
        can_generate = total_loaded >= 5 # Simple check: need at least 5 questions total

        return jsonify({
            "questionsLoaded": question_service.questions_loaded, # Use service flag
            "totalQuestionsLoaded": total_loaded,
            "canGenerateExam": can_generate,
            "statistics": stats,
            "message": "Questions loaded successfully." if question_service.questions_loaded else "Questions not loaded.",
            "dbExists": question_service.db_exists # Include DB status from service
        }), 200
    except Exception as e:
        print(f"Error checking questions via service: {e}")
        traceback.print_exc()
        return jsonify({
            "questionsLoaded": False,
            "totalQuestionsLoaded": 0,
            "canGenerateExam": False,
            "statistics": {},
            "message": f"Error checking questions: {str(e)}",
            "dbExists": question_service.db_exists
        }), 500


@app.route('/api/generate-test', methods=['GET'])
def generate_test():
    """Generate a new exam with 1 question of each type for each topic in the course."""
    print(f"Received generate-test request with args: {request.args}")
    try:
        # Ensure questions are loaded by the service first
        question_service.ensure_questions_loaded()

        if not question_service.questions_loaded:
             # If questions couldn't be loaded, return an error
             print("Questions are not loaded. Cannot generate test.")
             return jsonify({
                 "message": "Questions are not loaded. Cannot generate test.",
                 "error": "Questions not loaded. Check DB connection and CSV import."
             }), 500


        # Get course ID from request parameters (default to CSCI 102)
        course_id = request.args.get('courseId', 'CSCI 102')
        
        # Modified: Get questions from all three courses
        all_questions = question_service.get_questions_from_all_courses(["CSCI 102", "CSCI 112", "CSCI 207"])

        if not all_questions:
            return jsonify({
                "message": f"Failed to generate exam. No questions available.",
                "error": f"No questions available in any of the courses."
            }), 500

        # Group questions by topic and type for balanced selection
        questions_by_topic_and_type = {}
        available_topics = set()
        available_types = set()

        # First, categorize all questions by topic and type
        for q_obj in all_questions:
            # Use the mapping function to determine the frontend type
            frontend_type = map_db_type_to_frontend(q_obj.question_type)

            # Only include types that should appear in the exam and are supported
            if frontend_type in ['complete-code', 'debug', 'trace', 'mcq']:
                available_types.add(frontend_type)
                available_topics.add(q_obj.topic)

                # Initialize nested dictionaries if they don't exist
                if q_obj.topic not in questions_by_topic_and_type:
                    questions_by_topic_and_type[q_obj.topic] = {}

                if frontend_type not in questions_by_topic_and_type[q_obj.topic]:
                    questions_by_topic_and_type[q_obj.topic][frontend_type] = []

                questions_by_topic_and_type[q_obj.topic][frontend_type].append(q_obj)

        if not questions_by_topic_and_type:
             return jsonify({
                "message": f"Failed to generate exam for course {course_id}. No suitable questions found.",
                "error": f"No suitable questions found for course {course_id}."
            }), 500

        # Select exactly 1 question of each type for each topic
        selected_questions = []

        # Sort topics and types for deterministic selection (useful for testing)
        # In a real exam, you might want truly random selection across everything.
        # Sticking to original logic of 1 per type per topic for now.
        sorted_topics = sorted(list(available_topics))
        desired_types = ['complete-code', 'debug', 'trace', 'mcq'] # Ensure consistent order

        for topic in sorted_topics:
            for q_type in desired_types:
                if q_type in questions_by_topic_and_type.get(topic, {}):
                    # Get all questions of this topic and type
                    topic_type_questions = questions_by_topic_and_type[topic][q_type]

                    if topic_type_questions:
                        # Select 1 random question of this type for this topic
                        selected = random.sample(topic_type_questions, 1)[0]
                        selected_questions.append(selected)
                    # else:
                        # print(f"Warning: No {q_type} questions available for topic {topic}") # Keep silent for cleaner log
                # else:
                    # print(f"Warning: No {q_type} questions available for topic {topic}") # Keep silent for cleaner log


        # If no questions were selected, return error
        if not selected_questions:
            return jsonify({
                "message": f"Failed to generate exam for course {course_id}. No questions could be selected based on topic/type criteria.",
                "error": f"No questions could be selected for course {course_id}."
            }), 500

        # Random shuffle for presentation
        random.shuffle(selected_questions)

        # Format questions for frontend using the dedicated function
        formatted_questions = []
        for q_obj in selected_questions:
            # Need the frontend type determined previously by map_db_type_to_frontend
            frontend_type = map_db_type_to_frontend(q_obj.question_type)

            # Convert Question object to dict for format_question_for_frontend
            q_dict = {
                'id': q_obj.id,
                'Topic': q_obj.topic,
                'Description': q_obj.description,
                'Language': q_obj.language,
                'Question Type': q_obj.question_type, # Pass original type for mapping
                'Question': q_obj.question,
                'Solution': q_obj.solution,
                'test_case_1': q_obj.test_case_1,
                'test_case_2': q_obj.test_case_2,
                'test_case_3': q_obj.test_case_3,
                'test_case_4': q_obj.test_case_4,
                'Course ID': q_obj.course_id  # <-- Add this line
            }

            # format_question_for_frontend determines the frontend structure based on 'frontend_type'
            # It also filters if internal_desired_type was passed (not in this case)
            formatted_q = format_question_for_frontend(q_dict, None) # Pass None as internal_desired_type
            if formatted_q:
                formatted_questions.append(formatted_q)
            else:
                 print(f"Warning: Skipping question {q_obj.id} after formatting due to missing content or type mismatch.")

        # If after formatting, no questions are left, return an error
        if not formatted_questions:
             return jsonify({
                "message": f"Failed to format selected questions for course {course_id}.",
                "error": f"No questions could be formatted for course {course_id}."
            }), 500


        # Add type statistics for logging/debugging
        type_counts = {}
        topic_counts = {}

        for q in formatted_questions:
            # Count by type
            q_type = q['type']
            if q_type not in type_counts:
                type_counts[q_type] = 0
            type_counts[q_type] += 1

            # Count by topic
            q_topic = q['category']
            if q_topic not in topic_counts:
                topic_counts[q_topic] = 0
            topic_counts[q_topic] += 1

        print(f"Generated exam with {len(formatted_questions)} questions.")
        print(f"Type distribution: {type_counts}")
        print(f"Topic distribution: {topic_counts}")

        return jsonify({
            "questions": formatted_questions,
            "totalTime": 80 * 60,  # 80 minutes in seconds - fixed or configurable
            "typeDistribution": type_counts,  # Include type distribution for frontend
            "topicDistribution": topic_counts  # Include topic distribution for frontend
        }), 200

    except Exception as e:
        print(f"Error generating test: {traceback.format_exc()}")
        return jsonify({
            "message": f"Error generating test: {str(e)}",
            "error": str(e)
        }), 500


# --- execute_code Route (MODIFIED) ---
# This route now handles compilation and execution for code-based question types
# AND uses the get_test_case_results helper for 'submit' mode.
@app.route('/api/execute-code', methods=['POST'])
def execute_code():
    """General endpoint for running, testing code."""
    try:
        data = request.json
        if not data:
            return jsonify({"status": "error", "error": "No data provided"}), 400

        # Extract and validate required fields
        code = data.get('code', '')
        question_id = data.get('questionId')
        language = data.get('language', 'python').lower()  # Default to python, ensure lowercase
        mode = data.get('mode', 'run')  # 'run' or 'submit'
        input_data = data.get('input', '')  # Optional for run mode
        student_id = data.get('student_id')  # Get student ID if provided

        # Validate inputs
        if not code or not code.strip():
            return jsonify({"status": "error", "error": "Code cannot be empty"}), 400

        # Question ID is only strictly required for 'submit' mode or if saving reports
        # Allow 'run' mode without question ID if not saving reports
        if mode == 'submit' and question_id is None:
             return jsonify({"status": "error", "error": "Question ID is required for submit mode"}), 400

        print(f"Executing code in mode: {mode}, language: {language}, question_id: {question_id}")

        # Perform basic sanity check on code
        sanity_check_error = basic_code_sanity_check(code)
        if sanity_check_error:
             return jsonify({
                 "status": "error",
                 "error": f"Code rejected: {sanity_check_error}",
                 "phases": [{"name": "Preparation", "status": "failed", "message": sanity_check_error}]
             }), 400 # Bad request due to problematic code


        # --- Handle 'run' mode ---
        if mode == 'run':
            # Phases for 'run' mode are simpler
            phases = [
                {"name": "Preparation", "status": "running", "message": "Setting up execution environment."},
                {"name": "Execution", "status": "running", "message": "Executing code."},
            ]
            temp_dir = None
            try:
                # Create temporary directory for execution
                temp_dir = tempfile.mkdtemp(prefix=f"student_code_run_{int(time.time())}_") # Use timestamp for uniqueness
                phases[0]["status"] = "success"
                phases[0]["message"] = f"Execution environment setup in {temp_dir}."

                # Execute the code with the provided input
                # execute_student_code handles file creation and execution logic
                execution_result = execute_student_code(code, language, input_data, temp_dir)

                # Extract output and error from the result dictionary
                output = execution_result.get('output', '')
                error = execution_result.get('error')

                # Update execution phase status
                if error:
                    phases[1]["status"] = "failed"
                    phases[1]["message"] = "Execution failed."
                else:
                    phases[1]["status"] = "success"
                    phases[1]["message"] = "Execution completed successfully."


                # Create a response with the output/error
                result = {
                    "status": "error" if error else "success", # Overall status reflects execution outcome
                    "output": output,
                    "error": error,
                    # "execution_time": "N/A", # execution_student_code doesn't return time, use placeholder
                    "phases": phases,
                    "summary": "Execution finished." if not error else "Execution failed."
                }

                # Save the student activity for run mode if student_id is provided
                # and question_id is available (optional for run mode)
                if student_id and question_id is not None:
                    try:
                        # Get question information
                        with get_db_connection() as conn:
                            cursor = conn.cursor(dictionary=True)
                            # Fetch question data using ID
                            cursor.execute(
                                "SELECT description, topic, question_type FROM questions WHERE id = %s",
                                (question_id,)
                            )
                            question_data = cursor.fetchone()

                            if question_data:
                                # Map question type to frontend type
                                question_type = map_db_type_to_frontend(question_data.get('question_type', ''))

                                # Check if record exists to decide INSERT or UPDATE
                                # Use INSERT ... ON DUPLICATE KEY UPDATE if you have a unique key on (student_id, problem_id)
                                # Otherwise, check for existence and INSERT/UPDATE separately.
                                # Let's use INSERT IGNORE and then UPDATE if needed for simplicity, assuming (student_id, problem_id) should be unique per row for reporting.
                                # A better approach is INSERT ... ON DUPLICATE KEY UPDATE if the schema supports it.
                                # Assuming simple INSERT for now, or update if exists. Let's check exists first.

                                cursor.execute(
                                    "SELECT id FROM students_reports WHERE student_id = %s AND problem_id = %s",
                                    (student_id, question_id)
                                )
                                existing_report = cursor.fetchone()

                                if existing_report:
                                     # Update existing record (don't mark as solved in run mode)
                                     # REMOVED updated_at = NOW()
                                     cursor.execute(
                                        """UPDATE students_reports
                                        SET solution = %s, question_type = %s, topic = %s
                                        WHERE id = %s""",
                                        (
                                            code,
                                            question_type,
                                            question_data.get("topic", "Unknown"),
                                            existing_report['id']
                                        )
                                     )
                                else:
                                     # Insert new record
                                     # REMOVED updated_at = NOW()
                                     cursor.execute(
                                         """INSERT INTO students_reports
                                         (student_id, problem_id, problem_title, course, topic, question_type, solution, solved)
                                         VALUES (%s, %s, %s, %s, %s, %s, %s, %s)""",
                                         (
                                             student_id,
                                             question_id,
                                             question_data.get("description", "Unknown")[:50],
                                             "CSCI 102",  # Default course
                                             question_data.get("topic", "Unknown"),
                                             question_type,
                                             code,
                                             False  # Run mode doesn't validate correctness
                                         )
                                     )

                                conn.commit()
                                print(f"Saved/Updated run attempt for student {student_id}, question {question_id}")
                    except Exception as e:
                        print(f"Error saving student run activity: {e}")
                        traceback.print_exc()
                        # Don't fail the request if reporting fails

                return jsonify(result)

            except Exception as e:
                 # Catch errors specific to the 'run' mode block setup/cleanup
                print(f"Error in execute_code (run mode): {traceback.format_exc()}")
                phases[-1]["status"] = "error"
                phases[-1]["message"] = f"An unexpected server error occurred during run mode: {str(e)}"
                # Ensure other phases marked appropriately on error
                for phase in phases:
                     if phase['status'] == 'running':
                          phase['status'] = 'error'
                          phase['message'] = f"Phase interrupted by server error: {str(e)}"

                return jsonify({
                    "status": "error",
                    "error": f"Server error during run mode execution: {str(e)}",
                    "output": "", # No output on server error
                    "phases": phases,
                    "summary": "Execution failed due to server error."
                }), 500
            finally:
                # Clean up temporary directory if it was created
                if temp_dir and os.path.exists(temp_dir):
                    cleanup_temp_dir(temp_dir)

        # --- Handle 'submit' mode ---
        elif mode == 'submit':
            # Use the helper function to run the student's code against the test cases
            result = get_test_case_results(code, question_id, language)

            # Save the student activity for submit mode if student_id is provided
            if student_id and question_id is not None: # Ensure question_id is present for reporting
                try:
                    # Get question information
                    with get_db_connection() as conn:
                        cursor = conn.cursor(dictionary=True)
                        cursor.execute(
                            "SELECT description, topic, question_type FROM questions WHERE id = %s",
                            (question_id,)
                        )
                        question_data = cursor.fetchone()

                        if question_data:
                            # Map question type to frontend type
                            question_type = map_db_type_to_frontend(question_data.get('question_type', ''))

                            # Check if record exists to decide INSERT or UPDATE
                            cursor.execute(
                                "SELECT id FROM students_reports WHERE student_id = %s AND problem_id = %s",
                                (student_id, question_id)
                            )
                            existing = cursor.fetchone()

                            if existing:
                                # Update existing record
                                # REMOVED updated_at = NOW()
                                cursor.execute(
                                    """UPDATE students_reports
                                    SET solution = %s, solved = %s, question_type = %s, topic = %s
                                    WHERE id = %s""", # Use the fetched report ID
                                    (code, result.get('isCorrect', False), question_type, question_data.get('topic', 'Unknown'), existing['id'])
                                )
                            else:
                                # Insert new record
                                # REMOVED updated_at = NOW()
                                cursor.execute(
                                    """INSERT INTO students_reports
                                    (student_id, problem_id, problem_title, course, topic, question_type, solution, solved)
                                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s)""",
                                    (
                                        student_id,
                                        question_id,
                                        question_data.get("description", "Unknown")[:50],
                                        "CSCI 102",  # Default course
                                        question_data.get("topic", "Unknown"),
                                        question_type,
                                        code,
                                        result.get('isCorrect', False)
                                    )
                                )
                            conn.commit()
                            print(f"Saved/Updated submit result for student {student_id}, question {question_id}, solved: {result.get('isCorrect', False)}")
                except Exception as e:
                    print(f"Error saving student submit activity: {e}")
                    traceback.print_exc()
                    # Don't fail the request if reporting fails

            # Return the evaluation result generated by get_test_case_results
            return jsonify(result)
        else:
            return jsonify({"status": "error", "error": f"Invalid mode: {mode}. Use 'run' or 'submit'."}), 400

    except Exception as e:
        # Catch any top-level unexpected errors in the route itself
        print(f"Error in execute_code route: {traceback.format_exc()}")
        # Construct a minimal error response with a phase indicating top-level failure
        error_phases = [
            {"name": "Execution", "status": "error", "message": f"Server error: {str(e)}"}
        ]
        return jsonify({
            "status": "error", # Overall status is error
            "error": f"Server error: {str(e)}",
            "testResults": [], # No results on top-level error
            "summary": "Execution failed due to server error",
            "phases": error_phases
        }), 500


# --- debug-student-submission Route (Simplified) ---
# This route will now simply call the same core logic as 'submit' mode
@app.route('/api/debug-student-submission', methods=['POST'])
def debug_student_submission():
    """
    Endpoint to debug student code submissions against all test cases.
    Returns detailed information about which test cases passed and failed, compilation/runtime errors, and phases.
    Uses the same core test case evaluation logic as 'submit'.
    """
    try:
        print("Received debug submission request")
        data = request.json
        if not data:
            return jsonify({"status": "error", "error": "No data provided"}), 400

        # Extract required fields
        code = data.get('code', '')
        question_id = data.get('questionId')
        language = data.get('language', 'python').lower()  # Default to python for debug questions
        student_id = data.get('student_id') # Get student ID if provided

        if not code or question_id is None:
            return jsonify({"status": "error", "error": "Missing required fields: code and questionId"}), 400

        # Log the debug request
        print(f"Processing debug submission for question ID: {question_id}, language: {language}")

        # Call the same function used by execute_code for 'submit' mode
        # This ensures consistency between debug and submit evaluations
        results = get_test_case_results(code, question_id, language)

        # Automatically save the student report/activity if student_id is provided
        if student_id is not None:
            try:
                # Get question information
                with get_db_connection() as conn:
                    cursor = conn.cursor(dictionary=True)
                    cursor.execute(
                        "SELECT id, description, topic, question_type FROM questions WHERE id = %s",
                        (question_id,)
                    )
                    question_data = cursor.fetchone()

                    if question_data:
                        # Map question type to frontend type
                        question_type = map_db_type_to_frontend(question_data.get('question_type', ''))

                        # Check if record exists to decide INSERT or UPDATE
                        cursor.execute(
                            "SELECT id FROM students_reports WHERE student_id = %s AND problem_id = %s",
                            (student_id, question_id)
                        )
                        existing = cursor.fetchone()

                        if existing:
                            # Update existing record
                             # REMOVED updated_at = NOW()
                            cursor.execute(
                                """UPDATE students_reports
                                SET solution = %s, solved = %s, question_type = %s, topic = %s
                                WHERE id = %s""", # Use the fetched report ID
                                (code, results.get('isCorrect', False), question_type, question_data.get('topic', 'Unknown'), existing['id'])
                            )
                        else:
                            # Insert new record
                            # REMOVED updated_at = NOW()
                            cursor.execute(
                                """INSERT INTO students_reports
                                (student_id, problem_id, problem_title, course, topic, question_type, solution, solved)
                                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)""",
                                (
                                    student_id,
                                    question_id,
                                    question_data.get("description", "Unknown")[:50],
                                    "CSCI 102",  # Default course
                                    question_data.get("topic", "Unknown"),
                                    question_type,
                                    code,
                                    results.get('isCorrect', False) # Use the actual result
                                )
                            )
                        conn.commit()
                        print(f"Saved/Updated debug submission result for student {student_id}, question {question_id}, solved: {results.get('isCorrect', False)}")
            except Exception as report_error:
                print(f"Error saving student report during debug submission: {report_error}")
                traceback.print_exc()
                # Don't fail the request if reporting fails

        # Return the evaluation result generated by get_test_case_results
        return jsonify(results)

    except Exception as e:
        print(f"Error in debug_student_submission route: {str(e)}")
        traceback.print_exc()
        # Construct a minimal error response with a phase indicating top-level failure
        error_phases = [
            {"name": "Debug Processing", "status": "error", "message": f"Server error: {str(e)}"}
        ]
        return jsonify({
            "status": "error", # Overall status is error
            "error": f"Server error: {str(e)}",
             "testResults": [], # No results on top-level error
            "summary": "Debug processing failed due to server error",
            "phases": error_phases
        }), 500


# --- Active Exam/Save Progress Stubs (Keep as is for now) ---
# These need actual implementation for session management

@app.route('/api/has-active-exam', methods=['GET'])
def has_active_exam():
     """
     Checks if the user has an active exam session.
     Needs to be implemented based on your session management.
     For now, it always returns false as sessions aren't implemented.
     """
     # print("Received request for /api/has-active-exam (stub)")
     # *** Replace with actual session logic ***
     # If active session exists, retrieve saved state (questions, answers, time, score, streak, etc.)
     # and return:
     # # return jsonify({"hasActiveExam": True, "questions": saved_questions_data, "answers": saved_answers, "timeLeft": saved_time, "score": saved_score, "streak": saved_streak, "totalCorrect": saved_correct}), 200

     # If no active session exists, return:
     return jsonify({"hasActiveExam": False, "message": "No active exam session found."}), 200

@app.route('/api/save-progress', methods=['POST'])
def save_progress():
     """
     Saves the user's current exam progress.
     Needs to be implemented based on your session management.
     For now, it just logs the received data.
     """
     # print("Received request for /api/save-progress (stub)")
     if not request.is_json:
         return jsonify({"message": "Content-Type must be application/json"}), 415

     try:
         data = request.get_json()
         # print("Received progress data (truncated):", json.dumps(data, indent=2)[:500] + "...") # Log truncated data
         # *** Replace with actual session/database save logic ***
         # e.g., Save data to a database table associated with the user and their active session ID
         # # Ensure question IDs, selected answers, code, language, time, score, streak are saved

         # Return a success response
         return jsonify({"status": "success", "message": "Progress received."}), 200
     except Exception as e:
         print(f"Error saving progress: {e}")
         traceback.print_exc()
         return jsonify({"status": "error", "message": f"Failed to save progress: {e}"}), 500


# --- New route for checking MCQ answers ---
# Keep as is
@app.route('/api/check-mcq-answer', methods=['POST'])
def check_mcq_answer():
    """
    Endpoint to check MCQ answers against the expected solution.
    Also saves the submission to the database.
    """
    try:
        data = request.json
        if not data:
            return jsonify({"status": "error", "message": "No data provided"}), 400

        # Extract required fields
        question_id = data.get('questionId')
        selected_answer = data.get('selectedAnswer', '').strip()
        student_id = data.get('student_id')  # Get student ID if provided

        # Validate inputs
        if question_id is None:
            return jsonify({"status": "error", "message": "Question ID is required"}), 400

        # Allow empty selected_answer, but indicate it's incorrect
        # if not selected_answer:
        #     return jsonify({"status": "error", "message": "Selected answer cannot be empty"}), 400

        print(f"Checking MCQ answer for question ID: {question_id}")

        # Get the question from the database
        with get_db_connection() as conn:
            cursor = conn.cursor(dictionary=True)
            cursor.execute(
                "SELECT * FROM questions WHERE id = %s",
                (question_id,)
            )
            question_data = cursor.fetchone()

            if not question_data:
                return jsonify({"status": "error", "message": f"Question ID {question_id} not found"}), 404

            # Map DB question type to frontend type
            frontend_type = map_db_type_to_frontend(question_data.get('question_type', ''))

            if frontend_type not in ['mcq']:
                return jsonify({"status": "error", "message": f"Question type {frontend_type} is not supported for this endpoint"}), 400

            # Get expected solution
            expected_answer = question_data.get('solution', '').strip()

            # Clean both answers for comparison (be more lenient with MCQ answers)
            # Clean user answer, but use original selected_answer for saving
            cleaned_user_answer_for_comp = clean_special_chars(selected_answer).lower()
            cleaned_expected_answer = clean_special_chars(expected_answer).lower()

            # Compare answers - allow empty selected answer to be compared (will likely be incorrect)
            is_correct = cleaned_user_answer_for_comp == cleaned_expected_answer

            # Save student submission if student_id is provided
            if student_id is not None:
                try:
                    # Check if we already have a record for this student and problem
                    cursor.execute(
                        "SELECT id FROM students_reports WHERE student_id = %s AND problem_id = %s",
                        (student_id, question_id)
                    )
                    existing = cursor.fetchone()

                    if existing:
                        # Update existing record
                        # REMOVED updated_at = NOW()
                        cursor.execute(
                            """UPDATE students_reports
                            SET solution = %s, solved = %s, question_type = %s, topic = %s
                            WHERE id = %s""", # Use fetched report ID
                            (selected_answer, is_correct, frontend_type, question_data.get('topic', 'Unknown'), existing['id'])
                        )
                    else:
                        # Insert new record
                        # REMOVED updated_at = NOW()
                        cursor.execute(
                            """INSERT INTO students_reports
                            (student_id, problem_id, problem_title, course, topic, question_type, solution, solved)
                            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)""",
                            (
                                student_id,
                                question_id,
                                question_data.get("description", "Unknown")[:50],
                                "CSCI 102",  # Default course
                                question_data.get("topic", "Unknown"),
                                frontend_type,
                                selected_answer,
                                is_correct
                            )
                        )
                    conn.commit()
                    print(f"Saved/Updated MCQ answer for student {student_id}, question {question_id}, solved: {is_correct}")
                except Exception as e:
                    print(f"Error saving student MCQ answer: {e}")
                    traceback.print_exc()
                    # Don't fail the request if reporting fails

            # Prepare the response with appropriate feedback
            result = {
                "status": "success", # Verification process completed successfully
                "isCorrect": is_correct,
                "summary": "Correct!" if is_correct else "Incorrect answer",
                "message": "Your answer matches the solution." if is_correct else "Your answer does not match the solution.",
                 "testResults": [], # MCQ check doesn't typically use testResults array like code
                 "phases": [{"name": "Answer Verification", "status": "success", "message": "Answer checked successfully"}]
            }

            return jsonify(result)

    except Exception as e:
        print(f"Error in check_mcq_answer route: {e}")
        traceback.print_exc()
        return jsonify({
            "status": "error",
            "message": f"Server error: {str(e)}"
        }), 500


@app.route('/api/admin/course-questions', methods=['GET'])
def get_course_questions():
    """Get all questions for a specific course."""
    try:
        # Get course_id from query parameters
        course_id = request.args.get('courseId')
        if not course_id:
            return jsonify({
                "message": "No course ID provided",
                "error": "Missing courseId parameter"
            }), 400

        # Use the QuestionService to get questions for this course
        questions_data = question_service.get_questions_by_course(course_id)

        if not questions_data:
            # Try to ensure questions are loaded first (already done by service on init, but defensive)
            # question_service.ensure_questions_loaded()
            # Try again (redundant if ensure_questions_loaded works, but harmless)
            # questions_data = question_service.get_questions_by_course(course_id)
            pass # Removed redundant load/fetch


        # If still no questions, return empty list
        if not questions_data:
            return jsonify({
                "message": f"No questions found for course {course_id}",
                "questions": [],
                "count": 0
            })

        # Process questions for frontend
        questions = []
        for q in questions_data:
            # Get properly formatted frontend type
            frontend_type = map_db_type_to_frontend(q.question_type)

            # Extract test cases
            test_cases = []
            for i in range(1, 5):
                test_case_field = f'test_case_{i}'
                if hasattr(q, test_case_field) and getattr(q, test_case_field):
                    test_case_content = getattr(q, test_case_field).strip()
                    if test_case_content:
                        # Parse the test case content to extract input and expected output
                        # Format is typically "Input: ... → Output: ..."
                        parts = test_case_content.split('→')
                        if len(parts) == 2:
                            input_part = parts[0].strip()
                            output_part = parts[1].strip()

                            # Extract just the values, removing "Input:" and "Output:" prefixes
                            if "Input:" in input_part:
                                input_part = input_part[input_part.find("Input:") + 6:].strip()

                            if "Output:" in output_part:
                                output_part = output_part[output_part.find("Output:") + 7:].strip()

                            test_cases.append({
                                'input': input_part,
                                'expected_output': output_part
                            })
                        else:
                            # Handle other possible formats or unparseable content
                            # Just use the whole content as input if parsing fails
                            test_cases.append({
                                'input': test_case_content,
                                'expected_output': '' # No defined output if parsing fails
                            })

            # Map database fields to frontend expected format
            question = {
                'id': q.id,
                'type': frontend_type,
                'category': q.topic,  # Use topic as category for frontend
                'topic': q.topic,     # Also include the original topic field for backward compatibility
                'question': q.description,  # Description column contains the question text
                'solution': getattr(q, 'solution', ''),
                'language': getattr(q, 'language', 'python').lower(),  # Add language field
                'test_cases': test_cases,
                'raw_question_text': q.question, # Add raw 'Question' column content for editing
                'status': getattr(q, 'status', None),  # Return status as-is (None if missing)
                'comments': getattr(q, 'comments', '')  # Include comments field from database
            }

            # Add type-specific fields based on question type
            if frontend_type == 'complete-code':
                question['completeCodeTask'] = q.question  # Question column contains the code
                question['completeCodeSolution'] = getattr(q, 'solution', '')
            elif frontend_type == 'trace':
                question['traceFindOutputTask'] = q.question  # Code to trace
                question['traceFindOutputSolution'] = getattr(q, 'solution', '')  # Expected output
            elif frontend_type == 'debug':
                question['debugCorrectTask'] = q.question  # Code with bugs
                question['debugCorrectSolution'] = getattr(q, 'solution', '')  # Corrected code
            elif frontend_type == 'mcq':
                question['answer'] = getattr(q, 'solution', '')  # Correct answer
                # Note: For MCQs, q.question might contain the options list
                # You might need more specific parsing here depending on how MCQ options are stored
                # Assuming for now the frontend uses `question` (description) for the prompt
                # and needs `raw_question_text` to parse options if they are in that column.
                # `solution` contains the correct answer.

            questions.append(question)

        return jsonify({
            "message": f"Successfully retrieved questions for course {course_id}",
            "questions": questions,
            "count": len(questions)
        })

    except Exception as e:
        print(f"Server error in get_course_questions: {e}")
        traceback.print_exc()
        return jsonify({
            "message": "Failed to process request",
            "error": str(e)
        }), 500


@app.route('/api/admin/courses', methods=['GET'])
def get_courses():
    """Get all available courses."""
    try:
        # Use QuestionService to get all topics (for consistency with generate_test)
        question_service.ensure_questions_loaded()

        # Get unique course IDs from questions
        conn = question_service._get_connection()

        if not conn:
            # Fallback to a sample course if DB connection fails
            print("Database connection failed in get_courses, using default fallback.")
            return jsonify({
                "message": "Database connection failed, using default course",
                "courses": [{
                    'id': 'CSCI 102',
                    'title': 'CSCI 102',
                    'description': 'Introduction to Programming',
                    'questionCount': 0,
                    'topics': [],
                     'topicCount': 0
                }],
                "count": 1
            })

        cursor = conn.cursor(dictionary=True)

        # Fetch all distinct courses from the questions table
        # Check if the questions table exists first
        cursor.execute("SHOW TABLES LIKE 'questions'")
        table_exists = cursor.fetchone() is not None

        courses = []
        if table_exists:
            query = """
            SELECT DISTINCT course_id as id, course_id as title
            FROM questions
            ORDER BY course_id
            """
            cursor.execute(query)
            courses_data = cursor.fetchall()

            # Get question count and topics for each course
            for course in courses_data:
                course_id = course['id']

                # Count questions for this course
                count_query = """
                SELECT COUNT(*) as question_count
                FROM questions
                WHERE course_id = %s
                """
                cursor.execute(count_query, (course_id,))
                count_result = cursor.fetchone()
                question_count = count_result['question_count'] if count_result else 0

                # Get topics for this course
                topics_query = """
                SELECT DISTINCT topic
                FROM questions
                WHERE course_id = %s
                ORDER BY topic
                """
                cursor.execute(topics_query, (course_id,))
                topics_result = cursor.fetchall()
                topics = [row['topic'] for row in topics_result]

                # Add more course information
                course_info = {
                    'id': course_id,
                    'title': course_id,  # Using course_id as title
                    'description': f'Questions for {course_id}',  # Placeholder description
                    'questionCount': question_count,
                    'topics': topics,
                    'topicCount': len(topics)
                }
                courses.append(course_info)
        else:
            print("Table 'questions' does not exist in get_courses.")
            # No table, return empty list but indicate DB exists
             # Assume DB might exist but table doesn't if ensure_questions_loaded passed initial check
            db_exists_check = question_service.get_database_status()
            if db_exists_check.get('database_exists', False):
                 return jsonify({
                     "message": "Database found, but no 'questions' table.",
                     "courses": [],
                     "count": 0
                 }), 500 # Indicate server config issue

        cursor.close()
        conn.close()

        return jsonify({
            "message": "Successfully retrieved courses",
            "courses": courses,
            "count": len(courses)
        })

    except Exception as e:
        print(f"Server error in get_courses: {e}")
        traceback.print_exc()
        # Fallback to a sample course if an error occurs
        return jsonify({
            "message": f"Error retrieving courses: {str(e)}",
            "error": str(e), # Include error details
            "courses": [{
                'id': 'CSCI 102',
                'title': 'CSCI 102',
                'description': 'Introduction to Programming',
                'questionCount': 0,
                'topics': [],
                'topicCount': 0
            }],
            "count": 1
        }), 500 # Indicate server error

@app.route('/api/admin/question/<int:question_id>', methods=['GET', 'PUT', 'DELETE'])
def manage_question(question_id):
    """Get, update, or delete a specific question"""
    if request.method == 'GET':
        # Get a specific question by ID
        try:
            conn = get_db_connection()
            cursor = conn.cursor(dictionary=True)
            
            # Fetch the question
            cursor.execute(
                """
                SELECT q.*, 
                       q.question_type as type, 
                       q.topic as category,
                       q.question as code, 
                       q.description as question,
                       q.solution as solution,
                       q.status as status,
                       q.comments as comments,
                       q.language as language
                FROM questions q 
                WHERE q.id = %s
                """, 
                (question_id,)
            )
            
            question_data = cursor.fetchone()
            
            if not question_data:
                return jsonify({"error": "Question not found"}), 404
            
            # Map question type
            question_data['type'] = map_db_type_to_frontend(question_data.get('type', ''))
            
            # Get test cases
            test_cases = []
            for i in range(1, 5):
                test_case_key = f'test_case_{i}'
                if test_case_value := question_data.get(test_case_key):
                    parts = test_case_value.split('→')
                    if len(parts) >= 2:
                        test_case = {
                            'input': parts[0].strip(),
                            'expected_output': parts[1].strip()
                        }
                        test_cases.append(test_case)
            
            # Add test cases to the response
            question_data['test_cases'] = test_cases
            
            # Close the database connection
            cursor.close()
            conn.close()
            
            return jsonify(question_data), 200
            
        except Exception as e:
            print(f"Error fetching question: {e}")
            return jsonify({"error": str(e)}), 500
    
    # PUT - Update an existing question
    elif request.method == 'PUT':
        try:
            data = request.json
            if not data:
                return jsonify({
                    "message": "No data provided",
                    "error": "Missing request body"
                }), 400

            # Validate required fields (adjust based on frontend requirements)
            required_fields = ['type', 'category', 'question', 'course_id'] # 'question' here is description
            for field in required_fields:
                if field not in data:
                    return jsonify({
                        "message": f"Missing required field: {field}",
                        "error": "Incomplete data"
                    }), 400

            # Map frontend type to database type
            db_type = None
            # Ensure the mapping is consistent with map_db_type_to_frontend
            frontend_to_db_type = {
                'complete-code': 'CODE',
                'debug': 'DEBUG',
                'trace': 'TRACE',
                'mcq': 'MCQ'
            }
            db_type = frontend_to_db_type.get(data['type'])

            if not db_type:
                return jsonify({
                    "message": f"Invalid question type: {data['type']}",
                    "error": "Invalid type"
                }), 400

            # Connect to DB
            conn = get_db_connection()
            cursor = conn.cursor(dictionary=True)
            
            # Check if question exists
            query = "SELECT id FROM questions WHERE id = %s"
            cursor.execute(query, (question_id,))
            existing_question = cursor.fetchone()

            if not existing_question:
                cursor.close()
                conn.close()
                return jsonify({
                    "message": f"Question with ID {question_id} not found",
                    "error": "Question not found"
                }), 404

            # Update the question main fields
            update_query = """
            UPDATE questions
            SET course_id = %s, question_type = %s, topic = %s, description = %s,
                question = %s, solution = %s, language = %s
            WHERE id = %s
            """

            # Correctly map frontend fields to database columns based on question type
            question_description = data.get('question', '')  # This is the actual question text/prompt (goes to 'description')
            code_content = "" # This goes to the 'question' column in DB
            solution = data.get('solution', '')
            language = data.get('language', 'python').lower()

            # Extract type-specific fields that map to 'question' and 'solution' columns
            if data['type'] == 'complete-code':
                code_content = data.get('completeCodeTask', '')
                solution = data.get('completeCodeSolution', '')
            elif data['type'] == 'trace':
                code_content = data.get('traceFindOutputTask', '')
                solution = data.get('traceFindOutputSolution', '')
            elif data['type'] == 'debug':
                code_content = data.get('debugCorrectTask', '')
                solution = data.get('debugCorrectSolution', '')
            elif data['type'] == 'mcq':
                # For MCQ, the 'question' column might store options or additional details.
                # The frontend might send a 'raw_question_text' or similar field for this.
                code_content = data.get('raw_question_text', '') # Use raw_question_text if available
                solution = data.get('answer', '') # MCQ solution is 'answer'

            cursor.execute(update_query, (
                data['course_id'],
                db_type,
                data['category'],  # Category maps to topic in the database
                question_description,  # Goes to description column
                code_content,  # Goes to question column
                solution,
                language,
                question_id
            ))

            # Handle test cases if provided
            # Ensure 'test_cases' is present in the data and is a list
            if 'test_cases' in data and isinstance(data['test_cases'], list):
                # Format test cases for storage in test_case_1 through test_case_4 columns
                test_cases_to_save = data['test_cases'][:4]  # Limit to 4 test cases

                # Prepare update values for test_case columns
                test_case_update_values = []
                for i in range(4):
                    if i < len(test_cases_to_save):
                        tc = test_cases_to_save[i]
                        # Ensure input and expected_output keys exist
                        input_val = tc.get('input', '')
                        expected_output_val = tc.get('expected_output', '')
                        # Format for storage (Input: ... → Output: ...)
                        formatted_tc_string = f"Input: {input_val} → Output: {expected_output_val}"
                        test_case_update_values.append(formatted_tc_string)
                    else:
                        # Use None for empty test case slots
                        test_case_update_values.append(None)

                # Update test case columns
                test_case_update_query = """
                UPDATE questions
                SET test_case_1 = %s, test_case_2 = %s, test_case_3 = %s, test_case_4 = %s
                WHERE id = %s
                """
                cursor.execute(test_case_update_query, (*test_case_update_values, question_id))
            
            conn.commit()
            cursor.close()
            conn.close()

            # Make sure question service reloads questions
            question_service.ensure_questions_loaded(force_reload=True)

            return jsonify({
                "message": f"Question {question_id} updated successfully",
                "questionId": question_id
            })

        except Exception as e:
            print(f"Server error in manage_question PUT: {e}")
            print(traceback.format_exc())
            return jsonify({
                "message": "Failed to process update request",
                "error": str(e)
            }), 500
    
    # DELETE - Remove a question
    elif request.method == 'DELETE':
        try:
            # Connect to DB
            conn = get_db_connection()
            cursor = conn.cursor(dictionary=True)
            
            # Check if question exists
            query = "SELECT id FROM questions WHERE id = %s"
            cursor.execute(query, (question_id,))
            existing_question = cursor.fetchone()

            if not existing_question:
                cursor.close()
                conn.close()
                return jsonify({
                    "message": f"Question with ID {question_id} not found",
                    "error": "Question not found"
                }), 404

            # Delete the question
            delete_query = "DELETE FROM questions WHERE id = %s"
            cursor.execute(delete_query, (question_id,))

            conn.commit()
            cursor.close()
            conn.close()

            # Make sure question service reloads questions
            question_service.ensure_questions_loaded(force_reload=True)

            return jsonify({
                "message": f"Question {question_id} deleted successfully"
            })
            
        except Exception as e:
            print(f"Server error in manage_question DELETE: {e}")
            print(traceback.format_exc())
            return jsonify({
                "message": "Failed to process delete request",
                "error": str(e)
            }), 500

@app.route('/api/admin/question', methods=['POST'])
def create_question():
    """Create a new question."""
    try:
        data = request.json
        if not data:
            return jsonify({
                "message": "No data provided",
                "error": "Missing request body"
            }), 400

        # Validate required fields (adjust based on frontend requirements)
        required_fields = ['type', 'category', 'question', 'course_id'] # 'question' here is description
        for field in required_fields:
            if field not in data:
                return jsonify({
                    "message": f"Missing required field: {field}",
                    "error": "Incomplete data"
                }), 400

        # Map frontend type to database type
        db_type = None
        # Ensure the mapping is consistent with map_db_type_to_frontend
        frontend_to_db_type = {
            'complete-code': 'CODE',
            'debug': 'DEBUG',
            'trace': 'TRACE',
            'mcq': 'MCQ'
        }
        db_type = frontend_to_db_type.get(data['type'])

        if not db_type:
            return jsonify({
                "message": f"Invalid question type: {data['type']}",
                "error": "Invalid type"
            }), 400

        # Connect to database
        question_service.ensure_questions_loaded() # Ensure service is ready
        conn = question_service._get_connection()

        if not conn:
            return jsonify({
                "message": "Database connection failed",
                "error": "Could not connect to database"
            }), 500

        cursor = conn.cursor(dictionary=True)

        # Insert the new question
        insert_query = """
        INSERT INTO questions (course_id, question_type, topic, description,
                             question, solution, language)
        VALUES (%s, %s, %s, %s, %s, %s, %s)
        """

        # Correctly map frontend fields to database columns based on question type
        question_description = data.get('question', '')  # This is the actual question text/prompt (goes to 'description')
        code_content = "" # This goes to the 'question' column in DB
        solution = data.get('solution', '')
        language = data.get('language', 'python').lower()

        # Extract type-specific fields that map to 'question' and 'solution' columns
        if data['type'] == 'complete-code':
            code_content = data.get('completeCodeTask', '')
            solution = data.get('completeCodeSolution', '')
        elif data['type'] == 'trace':
            code_content = data.get('traceFindOutputTask', '')
            solution = data.get('traceFindOutputSolution', '')
        elif data['type'] == 'debug':
            code_content = data.get('debugCorrectTask', '')
            solution = data.get('debugCorrectSolution', '')
        elif data['type'] == 'mcq':
             # For MCQ, the 'question' column might store options or additional details.
             # The frontend might send a 'raw_question_text' or similar field for this.
             code_content = data.get('raw_question_text', '') # Use raw_question_text if available
             solution = data.get('answer', '') # MCQ solution is 'answer'


        cursor.execute(insert_query, (
            data['course_id'],
            db_type,
            data['category'],  # Category maps to topic in the database
            question_description,  # Goes to description column
            code_content,  # Goes to question column
            solution,
            language
        ))

        # Get the ID of the inserted question
        question_id = cursor.lastrowid

        # Handle test cases if provided
        # Ensure 'test_cases' is present in the data and is a list
        if 'test_cases' in data and isinstance(data['test_cases'], list):
            # Format test cases for storage in test_case_1 through test_case_4 columns
            test_cases_to_save = data['test_cases'][:4]  # Limit to 4 test cases

            # Prepare update values for test_case columns
            test_case_update_values = []
            for i in range(4):
                if i < len(test_cases_to_save):
                    tc = test_cases_to_save[i]
                    # Ensure input and expected_output keys exist
                    input_val = tc.get('input', '')
                    expected_output_val = tc.get('expected_output', '')
                     # Format for storage (Input: ... → Output: ...)
                    formatted_tc_string = f"Input: {input_val} → Output: {expected_output_val}"
                    test_case_update_values.append(formatted_tc_string)
                else:
                    # Use None for empty test case slots
                    test_case_update_values.append(None)


            # Update test case columns for the newly inserted question
            test_case_update_query = """
            UPDATE questions
            SET test_case_1 = %s, test_case_2 = %s, test_case_3 = %s, test_case_4 = %s
            WHERE id = %s
            """
            cursor.execute(test_case_update_query, (*test_case_update_values, question_id))

        conn.commit()
        cursor.close()
        conn.close()

        # Reload questions after creating a new one (important for QuestionService cache)
        question_service.ensure_questions_loaded(force_reload=True)

        return jsonify({
            "message": "Question created successfully",
            "questionId": question_id
        }), 201

    except Exception as e:
        print(f"Server error in create_question: {e}")
        print(traceback.format_exc())
        return jsonify({
            "message": "Failed to process request",
            "error": str(e)
        }), 500


# New API endpoint to save student reports
@app.route('/api/save-student-report', methods=['POST'])
def save_student_report():
    """
    Save student activity report to database
    """
    try:
        print("Received student report to save")
        data = request.json
        if not data:
            return jsonify({"status": "error", "message": "No data provided"}), 400

        # Extract required fields with defaults to prevent errors
        student_id = data.get('student_id')
        problem_id = data.get('problem_id')
        problem_title = data.get('problem_title', 'Untitled Problem')
        course = data.get('course', 'CSCI 102')  # Default course
        topic = data.get('topic', 'Unknown')
        question_type = data.get('question_type', 'unknown')
        solution = data.get('solution', '')
        solved = data.get('solved', False) # Expecting boolean

        # Validate mandatory fields
        if not student_id or problem_id is None: # problem_id can be 0 or other numeric value
            print("Missing required fields in save_student_report")
            return jsonify({
                "status": "error",
                "message": "Missing required fields: student_id and problem_id are required"
            }), 400

        print(f"Saving report for student {student_id}, question {problem_id}, solved: {solved}")

        try:
            with get_db_connection() as conn:
                cursor = conn.cursor(dictionary=True)

                # Check if we already have a record for this student and problem
                cursor.execute(
                    "SELECT id FROM students_reports WHERE student_id = %s AND problem_id = %s",
                    (student_id, problem_id)
                )
                existing = cursor.fetchone()

                if existing:
                    # Update existing record
                    # REMOVED updated_at = NOW()
                    cursor.execute(
                        """UPDATE students_reports
                        SET problem_title = %s, course = %s, topic = %s, question_type = %s,
                            solution = %s, solved = %s
                        WHERE id = %s""", # Use fetched report ID
                        (problem_title, course, topic, question_type, solution, solved, existing['id'])
                    )
                else:
                    # Insert new record
                    # REMOVED updated_at = NOW()
                    cursor.execute(
                        """INSERT INTO students_reports
                        (student_id, problem_id, problem_title, course, topic, question_type, solution, solved)
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)""",
                        (student_id, problem_id, problem_title, course, topic, question_type, solution, solved)
                    )

                conn.commit()
                print(f"Successfully saved/updated student report for student {student_id}, problem {problem_id}")

                return jsonify({
                    "status": "success",
                    "message": "Activity recorded successfully"
                })

        except Exception as db_error:
            print(f"Database error in save_student_report: {str(db_error)}")
            traceback.print_exc()
            # Provide more specific error details if possible
            error_message = str(db_error)
            if "Unknown column" in error_message:
                 error_message = "Database error: Missing columns in students_reports table. Ensure 'updated_at' column exists or remove its reference."
            return jsonify({
                "status": "error",
                "message": f"Database error saving report: {error_message}"
            }), 500

    except Exception as e:
        print(f"Error in save_student_report route: {str(e)}")
        traceback.print_exc()
        return jsonify({
            "status": "error",
            "message": f"Server error: {str(e)}"
        }), 500

@app.route('/api/check-trace-answer', methods=['POST'])
def check_trace_answer():
    """
    Endpoint to check trace/findoutput answers against the expected solution.
    Also saves the submission to the database.
    """
    try:
        data = request.json
        if not data:
            return jsonify({"status": "error", "message": "No data provided"}), 400

        # Extract required fields
        question_id = data.get('questionId')
        user_answer = data.get('answer', '').strip()
        student_id = data.get('student_id')  # Get student ID if provided

        # Validate inputs
        if question_id is None:
            return jsonify({"status": "error", "message": "Question ID is required"}), 400

        # Allow empty answer but mark as incorrect
        # if not user_answer:
        #     return jsonify({"status": "error", "message": "Answer cannot be empty"}), 400

        print(f"Checking trace/findoutput answer for question ID: {question_id}")

        # Get the question from the database
        with get_db_connection() as conn:
            cursor = conn.cursor(dictionary=True)
            cursor.execute(
                "SELECT * FROM questions WHERE id = %s",
                (question_id,)
            )
            question_data = cursor.fetchone()

            if not question_data:
                return jsonify({"status": "error", "message": f"Question ID {question_id} not found"}), 404

            # Map DB question type to frontend type
            frontend_type = map_db_type_to_frontend(question_data.get('question_type', ''))

            if frontend_type not in ['trace']:
                return jsonify({"status": "error", "message": f"Question type {frontend_type} is not supported for this endpoint"}), 400

            # Get expected solution
            expected_solution = question_data.get('solution', '').strip()

            # Clean both answers for comparison
            # Clean user answer, but use original user_answer for saving
            cleaned_user_answer_for_comp = clean_special_chars(user_answer).lower()
            cleaned_expected_solution = clean_special_chars(expected_solution).lower()

            # Compare answers - allow empty user answer to be compared
            is_correct = cleaned_user_answer_for_comp == cleaned_expected_solution

            # Save student submission if student_id is provided
            if student_id is not None:
                try:
                    # Check if we already have a record for this student and problem
                    cursor.execute(
                        "SELECT id FROM students_reports WHERE student_id = %s AND problem_id = %s",
                        (student_id, question_id)
                    )
                    existing = cursor.fetchone()

                    if existing:
                        # Update existing record
                        # REMOVED updated_at = NOW()
                        cursor.execute(
                            """UPDATE students_reports
                            SET solution = %s, solved = %s, question_type = %s, topic = %s
                            WHERE id = %s""", # Use fetched report ID
                            (user_answer, is_correct, frontend_type, question_data.get('topic', 'Unknown'), existing['id'])
                        )
                    else:
                        # Insert new record
                        # REMOVED updated_at = NOW()
                        cursor.execute(
                            """INSERT INTO students_reports
                            (student_id, problem_id, problem_title, course, topic, question_type, solution, solved)
                            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)""",
                            (
                                student_id,
                                question_id,
                                question_data.get("description", "Unknown")[:50],
                                "CSCI 102",  # Default course
                                question_data.get("topic", "Unknown"),
                                frontend_type,
                                user_answer,
                                is_correct
                            )
                        )
                    conn.commit()
                    print(f"Saved/Updated trace answer for student {student_id}, question {question_id}, solved: {is_correct}")
                except Exception as e:
                    print(f"Error saving student trace answer: {e}")
                    traceback.print_exc()
                    # Don't fail the request if reporting fails

            # Create test result structure similar to code questions for consistency if needed
            # You might adjust this based on frontend requirements
            test_result = {
                "test_number": 1,
                "input": question_data.get('question', ''), # Code snippet/problem text as input
                "expected": expected_solution, # Use original expected for display
                "actual": user_answer,         # Use original user answer for display
                "norm_actual": cleaned_user_answer_for_comp, # Normalized for debug
                "norm_expected": cleaned_expected_solution, # Normalized for debug
                "passed": is_correct,
                "error": None, # No execution error for this type of check
                "comparison_details": "Answer compared to solution."
            }

            # Prepare the response
            result = {
                "status": "success", # Verification process completed successfully
                "isCorrect": is_correct,
                "summary": "Correct!" if is_correct else "Incorrect answer",
                "message": "Your answer matches the solution." if is_correct else "Your answer does not match the solution.",
                "testResults": [test_result], # Return as a list for consistency
                "phases": [
                    {"name": "Answer Verification", "status": "success", "message": "Answer checked successfully"}
                ]
            }

            return jsonify(result)

    except Exception as e:
        print(f"Error in check_trace_answer route: {e}")
        traceback.print_exc()
        return jsonify({
            "status": "error",
            "message": f"Server error: {str(e)}"
        }), 500


# Add this helper function if it was intended to be defined elsewhere
# It's not strictly needed anymore after modifying execute_code route,
# but if other parts of the code depend on it, define it.
# However, based on the traceback, only the problematic run mode block used it.
# Keeping it removed unless a new error indicates it's needed elsewhere.

@app.route('/api/admin/question/<int:question_id>/review', methods=['OPTIONS'])
def options_question_review(question_id):
    response = app.make_default_options_response()
    response.headers.add('Access-Control-Allow-Origin', '*')
    response.headers.add('Access-Control-Allow-Headers', 'Content-Type,Authorization')
    response.headers.add('Access-Control-Allow-Methods', 'PUT,OPTIONS')
    return response

@app.route('/api/admin/question/<int:question_id>/review', methods=['PUT'])
def update_question_review(question_id):
    "Update the review status and comments for a question"
    try:
        # Parse the request data
        data = request.json
        
        # Validate required fields
        if 'status' not in data:
            return jsonify({"error": "Status field is required"}), 400
            
        # Connect to the database
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        
        # Update the question
        cursor.execute(
            """
            UPDATE questions 
            SET status = %s, comments = %s
            WHERE id = %s
            """,
            (data['status'], data.get('comments', ''), question_id)
        )
        
        # Commit the changes
        conn.commit()
        
        # Close the database connection
        cursor.close()
        conn.close()
        
        return jsonify({"message": "Question review updated successfully", "id": question_id}), 200
        
    except Exception as e:
        print(f"Error updating question review: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/admin/compile', methods=['POST'])
def admin_compile_solution():
    """Compile and run solution with test cases for admin review"""
    try:
        # Get request data
        data = request.json
        if not data:
            return jsonify({"error": "No data provided"}), 400
            
        # Extract required fields
        language = data.get('language', '').lower()
        solution = data.get('solution', '')
        test_cases = data.get('test_cases', [])
        
        # Validate required fields
        if not solution:
            return jsonify({"error": "Solution is required"}), 400
        if not test_cases:
            return jsonify({"error": "Test cases are required"}), 400
        if language not in SUPPORTED_LANGUAGES:
            return jsonify({"error": f"Unsupported language: {language}. Supported languages are: {', '.join(SUPPORTED_LANGUAGES)}"}), 400
        
        # Sanitize input code
        error = basic_code_sanity_check(solution)
        if error:
            return jsonify({"error": error}), 400
            
        # Create temporary directory
        temp_dir = tempfile.mkdtemp(prefix=f"admin_compile_{int(time.time())}_")
        test_results = []
        
        try:
            # Process each test case
            for index, test_case in enumerate(test_cases):
                input_data = test_case.get('input', '').strip()
                expected_output = test_case.get('expected_output', '').strip()
                
                # Execute code
                output, error_msg = execute_student_code(solution, language, input_data, temp_dir)
                
                # Check result - normalize output and expected for comparison
                cleaned_output = clean_special_chars(output).strip()
                cleaned_expected = clean_special_chars(expected_output).strip()
                passed = cleaned_output == cleaned_expected
                
                # Add to results
                test_results.append({
                    "input": input_data,
                    "expected_output": expected_output,
                    "actual_output": output,
                    "passed": passed,
                    "error": error_msg
                })
                
            # Return results
            return jsonify({
                "success": True,
                "test_results": test_results
            }), 200
                
        except Exception as e:
            print(f"Error compiling solution: {e}")
            traceback.print_exc()
            return jsonify({"error": f"Compilation error: {str(e)}"}), 500
        finally:
            # Clean up temporary directory
            cleanup_temp_dir(temp_dir)
            
    except Exception as e:
        print(f"Unexpected error in admin_compile_solution: {e}")
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    print("\n🚀 Starting Flask backend server...")
    # Use 0.0.0.0 to be accessible externally, or 127.0.0.1 for local only
    # debug=True auto-reloads, remove for production
    app.run(debug=True, port=5001, host='127.0.0.1')

