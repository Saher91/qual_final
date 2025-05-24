import mysql.connector
import subprocess
import os
import tempfile
import re
import csv
import sys
import datetime
import json
import requests
from math import pi, sqrt, sin, radians
from collections import defaultdict
import ast

# Import the necessary functions from app.py
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
try:
    from src.pages.app import execute_student_code, get_test_case_results
    APP_FUNCTIONS_AVAILABLE = True
except ImportError:
    print("Warning: Could not import functions from app.py. Make sure the file exists and is in the correct path.")
    APP_FUNCTIONS_AVAILABLE = False

# Configuration
DB_CONFIG = {
    'host': 'localhost',
    'user': 'root',  # Replace with your DB username
    'password': '',  # Replace with your DB password
    'database': 'eduvibe'  # Replace with your DB name
}

# Course to filter by - can be changed by user
COURSE_ID = 'CSCI 102'  

# Create temp directory for code files
TEMP_DIR = tempfile.mkdtemp()

# Create output directory for this run
RUN_TIMESTAMP = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
OUTPUT_DIR = f"test_results_{RUN_TIMESTAMP}"
os.makedirs(OUTPUT_DIR, exist_ok=True)

# Flask app URL for executing code
FLASK_API_URL = "http://localhost:5001/api/execute-code"

def connect_to_db():
    """Connect to the MySQL database."""
    try:
        conn = mysql.connector.connect(**DB_CONFIG)
        print(f"Successfully connected to database: {DB_CONFIG['database']}")
        return conn
    except mysql.connector.Error as err:
        print(f"Error connecting to database: {err}")
        return None

def get_questions_by_course(conn, course_id):
    """Fetch questions filtered by course ID."""
    if not conn:
        print("No database connection available.")
        return []
    
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "SELECT * FROM questions WHERE course_id = %s",
            (course_id,)
        )
        questions = cursor.fetchall()
        print(f"Retrieved {len(questions)} questions for course: {course_id}")
        return questions
    except mysql.connector.Error as err:
        print(f"Error fetching questions: {err}")
        return []

def extract_test_case_info(test_case):
    """Extract input and expected output from test case string."""
    if not test_case or 'Input:' not in test_case:
        return None, None
    
    # Extract input after 'Input:' and before '→' or 'Output:'
    input_match = re.search(r'Input:(.*?)(?:→|Output:)', test_case, re.DOTALL)
    if not input_match:
        return None, None
    
    input_str = input_match.group(1).strip()
    
    # Extract expected output after 'Output:'
    output_match = re.search(r'Output:(.*?)$', test_case, re.DOTALL)
    expected_output = output_match.group(1).strip() if output_match else None
    
    return input_str, expected_output

def clean_input_string(input_str):
    """Clean input string by removing quotes and processing special formats."""
    # Remove surrounding quotes if present
    if (input_str.startswith('"') and input_str.endswith('"')) or \
       (input_str.startswith("'") and input_str.endswith("'")):
        input_str = input_str[1:-1]
    
    # Handle array notation
    input_str = input_str.replace('arr=', '').replace('key=', '').replace('src=', '')
    
    return input_str

def codeforces_format(obj):
    """Format output in Codeforces style."""
    if isinstance(obj, list):
        return '[' + ', '.join(codeforces_format(x) for x in obj) + ']'
    elif isinstance(obj, tuple):
        return '(' + ', '.join(codeforces_format(x) for x in obj) + ')'
    elif isinstance(obj, str):
        return obj
    else:
        return str(obj)

def normalize_number(value):
    """Normalize number representation for comparison."""
    try:
        # Convert to float first to handle both int and float
        num = float(value)
        # Handle very small numbers close to zero
        if abs(num) < 1e-10:
            return 0.0
        # Round to 5 decimal places to handle floating point imprecision
        return round(num, 5)
    except (ValueError, TypeError):
        return value

def normalize_output(output):
    """Normalize output string for comparison."""
    if not output:
        return ""
    
    # Convert to string and clean
    output = str(output).strip()
    
    # Remove quotes if they exist
    if (output.startswith('"') and output.endswith('"')) or \
       (output.startswith("'") and output.endswith("'")):
        output = output[1:-1]
    
    # Handle scientific notation
    try:
        num = float(output)
        if abs(num) < 1e-10:
            return "0.0"
        # Round to 5 decimal places
        return str(round(num, 5))
    except (ValueError, TypeError):
        pass
    
    # Handle tuple/list formatting
    if output.startswith('(') and output.endswith(')'):
        # Convert tuple to space-separated values
        try:
            values = ast.literal_eval(output)
            if isinstance(values, tuple):
                return ' '.join(str(normalize_number(v)) for v in values)
        except (ValueError, TypeError, SyntaxError):
            pass
    
    return output

def parse_test_input(input_str):
    """Parse test input using the same logic as app.py with improved handling."""
    if not input_str:
        return []
        
    input_for_parsing = input_str.strip()
    
    # Handle newlines in input
    if '\n' in input_for_parsing:
        # Split by newline and join with commas
        parts = [p.strip() for p in input_for_parsing.split('\n') if p.strip()]
        input_for_parsing = ', '.join(parts)
    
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
                    evaluated = ast.literal_eval(part)
                    if isinstance(evaluated, tuple):
                        evaluated = list(evaluated)
                    args.append(evaluated)
                except:
                    # Handle comma-separated values
                    values = [v.strip() for v in part.split(',') if v.strip()]
                    processed_values = []
                    for v in values:
                        try:
                            # Try to convert to number
                            if '.' in v:
                                processed_values.append(float(v))
                            elif v.isdigit() or (v.startswith('-') and v[1:].isdigit()):
                                processed_values.append(int(v))
                            else:
                                processed_values.append(v)
                        except:
                            processed_values.append(v)
                    args.append(processed_values)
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
                    if isinstance(arg, tuple):
                        arg = list(arg)
                    processed_args.append(arg)
                elif isinstance(arg, str) and (arg.startswith('[') and arg.endswith(']') or 
                                             arg.startswith('(') and arg.endswith(')')):
                    evaluated = ast.literal_eval(arg)
                    if isinstance(evaluated, tuple):
                        evaluated = list(evaluated)
                    processed_args.append(evaluated)
                elif arg.isdigit() or (isinstance(arg, str) and arg.startswith('-') and len(arg) > 1 and arg[1:].isdigit()):
                    processed_args.append(int(arg))
                elif isinstance(arg, str) and ('.' in arg or (arg.startswith('-') and '.' in arg[1:])):
                    processed_args.append(float(arg))
                else:
                    # Remove quotes if present
                    if (arg.startswith('"') and arg.endswith('"')) or \
                       (arg.startswith("'") and arg.endswith("'")):
                        arg = arg[1:-1]
                    processed_args.append(arg)
            except:
                processed_args.append(arg)
        args = processed_args
    
    return args

def compare_outputs(actual, expected):
    """Compare actual output with expected output using multiple strategies."""
    if not expected:
        return True, "No expected output to compare against"
    
    # Normalize both outputs
    actual = normalize_output(actual)
    expected = normalize_output(expected)
    
    # Try exact match first
    if actual == expected:
        return True, actual
    
    # Try case-insensitive match
    if actual.lower() == expected.lower():
        return True, actual
    
    # Try ignoring spaces completely
    if re.sub(r'\s', '', actual) == re.sub(r'\s', '', expected):
        return True, actual
    
    # Try ignoring spaces and case
    if re.sub(r'\s', '', actual.lower()) == re.sub(r'\s', '', expected.lower()):
        return True, actual
    
    # Try handling boolean values
    if actual.lower() in ['true', 'false'] and expected.lower() in ['true', 'false']:
        if actual.lower() == expected.lower():
            return True, actual
    
    # Try numeric comparison
    try:
        actual_num = normalize_number(actual)
        expected_num = normalize_number(expected)
        if actual_num == expected_num:
            return True, str(actual_num)
    except (ValueError, TypeError):
        pass
    
    # Try tuple/list comparison
    try:
        # Handle tuple/list string representations
        actual_clean = actual.replace('(', '[').replace(')', ']')
        expected_clean = expected.replace('(', '[').replace(')', ']')
        
        actual_eval = ast.literal_eval(actual_clean)
        expected_eval = ast.literal_eval(expected_clean)
        
        if isinstance(actual_eval, (tuple, list)) and isinstance(expected_eval, (tuple, list)):
            # Convert tuples to lists and normalize numbers
            actual_list = [normalize_number(x) for x in (list(actual_eval) if isinstance(actual_eval, tuple) else actual_eval)]
            expected_list = [normalize_number(x) for x in (list(expected_eval) if isinstance(expected_eval, tuple) else expected_eval)]
            
            if actual_list == expected_list:
                return True, actual
    except (ValueError, TypeError, SyntaxError):
        pass
    
    # Try comparing as space-separated values
    try:
        actual_parts = [normalize_number(x) for x in actual.split()]
        expected_parts = [normalize_number(x) for x in expected.split()]
        if actual_parts == expected_parts:
            return True, actual
    except (ValueError, TypeError):
        pass
    
    return False, actual

def run_code_using_app_api(code, language, test_input, expected_output, question_id):
    """Run code using the app.py API endpoint with improved input/output handling."""
    try:
        # Parse and format the test input
        parsed_input = parse_test_input(test_input)
        formatted_input = codeforces_format(parsed_input)
        
        # Prepare the request payload
        payload = {
            'code': code,
            'language': language.lower(),  # Normalize language to lowercase
            'input': formatted_input,
            'questionId': question_id,
            'mode': 'run'
        }
        
        # Try to use the imported function directly if available
        if APP_FUNCTIONS_AVAILABLE:
            try:
                # Create a temporary directory for this execution
                temp_dir = tempfile.mkdtemp()
                
                # Execute the code using the imported function
                execution_result = execute_student_code(code, language.lower(), formatted_input, temp_dir)
                
                # Clean up the temporary directory
                try:
                    import shutil
                    shutil.rmtree(temp_dir)
                except Exception:
                    pass
                
                if execution_result is None:
                    return False, "No output", "Execution returned no result"
                
                output = execution_result.get('output', '')
                error = execution_result.get('error')
                
                if error:
                    return False, output if output else "No output", f"Error: {error}"
                
                # Compare outputs using the improved comparison function
                passed, actual_output = compare_outputs(output, expected_output)
                return passed, actual_output, ""
                
            except Exception as e:
                print(f"Error using direct function call: {e}")
                # Fall back to API call if direct function call fails
        
        # If imported functions are not available or direct call failed, use the API endpoint
        try:
            print(f"Using API endpoint for code execution - Language: {language}, Input: {formatted_input}")
            response = requests.post(FLASK_API_URL, json=payload, timeout=10)
            
            if response.status_code != 200:
                return False, "No output", f"API Error: {response.status_code} - {response.text}"
            
            result = response.json()
            if not result:
                return False, "No output", "Empty response from API"
            
            output = result.get('output', '')
            error = result.get('error')
            
            if error:
                return False, output if output else "No output", f"Error: {error}"
            
            # Compare outputs using the improved comparison function
            passed, actual_output = compare_outputs(output, expected_output)
            return passed, actual_output, ""
            
        except requests.exceptions.RequestException as e:
            return False, "No output", f"API Request Error: {str(e)}"
        except Exception as e:
            return False, "No output", f"API Error: {str(e)}"
            
    except Exception as e:
        return False, "No output", f"General Error: {str(e)}"

def format_test_result(input_str, expected_output, actual_output, error_msg, passed):
    """Format the test result in the same way as shown in the exam system."""
    status = "PASSED" if passed else "FAILED"
    
    if error_msg:
        difference = {
            "Your Output": "Empty" if not actual_output else actual_output,
            "Expected Output": expected_output
        }
        return {
            "status": "ERROR",
            "input": input_str,
            "expected": expected_output,
            "actual": actual_output,
            "error": error_msg,
            "difference": difference
        }
    
    if not passed:
        difference = {
            "Your Output": actual_output,
            "Expected Output": expected_output
        }
        return {
            "status": status,
            "input": input_str,
            "expected": expected_output,
            "actual": actual_output,
            "error": "",
            "difference": difference
        }
    
    return {
        "status": status,
        "input": input_str,
        "expected": expected_output,
        "actual": actual_output,
        "error": "",
        "difference": {}
    }

def process_questions(questions):
    """Process each question and run its test cases."""
    results = []
    
    for i, question in enumerate(questions):
        print(f"\nProcessing question {i+1}/{len(questions)}: ID {question.get('id', 'unknown')}")
        
        # Copy the original question data
        result = dict(question)
        result['test_results'] = []
        
        # Skip if no solution or language is specified
        if not question.get('solution') or not question.get('language'):
            for i in range(1, 5):
                result[f'Compiler Output {i}'] = "No solution or language specified"
                result[f'Test Case {i} Status'] = "SKIPPED"
            results.append(result)
            continue
        
        # Get solution code and language
        solution_code = question['solution']
        language = question['language']
        question_id = question['id']
        
        # Print raw test cases for debugging
        test_cases = [question.get(f'test_case_{i}', '') for i in range(1, 5)]
        print(f"Raw test cases for question {question_id}: {test_cases}")
        
        # Check if it's a code question that requires execution
        if question.get('question_type', '').lower() in ['complete code', 'debug and correct']:
            # Try to use get_test_case_results from app.py if available
            if APP_FUNCTIONS_AVAILABLE:
                try:
                    # Use the imported function to get test results
                    test_results = get_test_case_results(solution_code, question_id, language.lower())
                    
                    # Process the results from get_test_case_results
                    if test_results and 'testResults' in test_results:
                        for i, test_result in enumerate(test_results['testResults'], 1):
                            if i > 4:  # Only process up to 4 test cases
                                break
                            
                            passed = test_result.get('passed', False)
                            actual_output = test_result.get('actual', '')
                            expected_output = test_result.get('expected', '')
                            error = test_result.get('error')
                            
                            result[f'Compiler Output {i}'] = actual_output
                            if error:
                                error_msg = error.split('\n')[0] if error else 'Unknown error'
                                result[f'Test Case {i} Status'] = f"ERROR: {error_msg}"
                            elif passed:
                                result[f'Test Case {i} Status'] = "PASSED"
                            else:
                                result[f'Test Case {i} Status'] = f"FAILED: Expected '{expected_output}', Got '{actual_output}'"
                            
                            # Add detailed test result
                            result['test_results'].append(test_result)
                        
                        # Fill in any remaining test case slots
                        for i in range(len(test_results['testResults']) + 1, 5):
                            result[f'Compiler Output {i}'] = "No test case provided"
                            result[f'Test Case {i} Status'] = "SKIPPED"
                        
                        results.append(result)
                        continue  # Skip the old implementation
                    
                except Exception as e:
                    print(f"Could not use app.py's get_test_case_results: {e}")
                    # Fall back to the original implementation
            
            # Process each test case using the original implementation
            for i in range(1, 5):
                test_case_key = f'test_case_{i}'
                if test_case_key not in question or not question[test_case_key]:
                    result[f'Compiler Output {i}'] = "No test case provided"
                    result[f'Test Case {i} Status'] = "SKIPPED"
                    continue
                
                # Extract input and expected output
                input_str, expected_output = extract_test_case_info(question[test_case_key])
                if input_str is None:
                    result[f'Compiler Output {i}'] = "Could not parse test case"
                    result[f'Test Case {i} Status'] = "ERROR"
                    continue
                
                # Ensure expected_output is a string (even if empty)
                if expected_output is None:
                    expected_output = ""
                
                print(f"Test case {i}: Input='{input_str}', Expected='{expected_output}'")
                print(f"Executing code with input: '{input_str}'")
                
                # Run the code using app.py's execution logic
                success, output, error = run_code_using_app_api(
                    solution_code, language, input_str, expected_output, question_id
                )
                
                print(f"Execution result Test {i}: Output='{output}', Error={bool(error)}")
                
                if not success and error:
                    result[f'Compiler Output {i}'] = output
                    error_msg = error.split('\n')[0] if error else "ERROR"
                    result[f'Test Case {i} Status'] = f"ERROR: {error_msg}"
                    
                    # Add detailed test result
                    test_result = format_test_result(input_str, expected_output, output, error, False)
                    result['test_results'].append(test_result)
                    continue
                
                # Ensure output is a string (even if empty)
                if output is None:
                    output = ""
                
                # Compare with expected output
                # Handle empty expected output as a valid case
                if expected_output == "" and output == "":
                    passed = True
                    actual_output = ""
                else:
                    passed, actual_output = compare_outputs(output, expected_output)
                
                # Set compiler output and test case status
                result[f'Compiler Output {i}'] = actual_output
                if passed:
                    result[f'Test Case {i} Status'] = "PASSED"
                else:
                    result[f'Test Case {i} Status'] = f"FAILED: Expected '{expected_output}', Got '{actual_output}'"
                
                # Add detailed test result
                test_result = format_test_result(input_str, expected_output, actual_output, error, passed)
                result['test_results'].append(test_result)
        else:
            # For non-code questions (e.g., MCQ, Trace and Find)
            for i in range(1, 5):
                result[f'Compiler Output {i}'] = "Not applicable for this question type"
                result[f'Test Case {i} Status'] = "N/A"
        
        results.append(result)
    
    return results

def sanitize_filename(name):
    """Convert a string to a valid filename."""
    # Replace any non-alphanumeric characters with underscores
    return re.sub(r'[^\w\-\.]', '_', name)

def group_questions_by_topic(questions):
    """Group questions by their topic."""
    topic_groups = defaultdict(list)
    
    for question in questions:
        topic = question.get('topic', 'Unknown Topic')
        if not topic:
            topic = 'Unknown Topic'
        topic_groups[topic].append(question)
    
    return topic_groups

def safe_py_string(val):
    """Return a safe Python string literal representation for use in generated script. Handles None."""
    if val is None:
        return "''"  # Empty string literal for None
    return json.dumps(str(val))

def generate_csv_script(questions, topic_name):
    """Generate a Python script that will create a CSV file for a specific topic."""
    # Include all questions (including Trace and Find Output)
    if not questions:
        return "# No questions to save.\nprint('No results available.')"
    
    timestamp = RUN_TIMESTAMP
    safe_topic_name = sanitize_filename(topic_name)
    output_csv = f"{safe_topic_name}_{timestamp}.csv"
    
    script = [
        "import csv",
        "from math import pi, sqrt, sin, radians",
        "",
        f"# List to hold all questions for topic: {topic_name}",
        "questions = []",
        ""
    ]
    
    # Add each question as a Python dictionary
    for question in questions:
        script.append("questions.append({")
        
        # Add all the original fields plus the compiler outputs
        for key, value in question.items():
            if key.startswith('Compiler Output') or key.startswith('Test Case') or key == 'id' or key == 'test_results':
                continue
            # Use triple quotes for all string values
            script.append(f"    '{key}': {safe_py_string(value)},")
        
        # Add compiler outputs and test case statuses
        for i in range(1, 5):
            output_key = f'Compiler Output {i}'
            status_key = f'Test Case {i} Status'
            if output_key in question:
                output_value = question[output_key]
                script.append(f"    '{output_key}': {safe_py_string(output_value)},")
            if status_key in question:
                status_value = question[status_key]
                # Ensure FAILED status is formatted as required
                if status_value and status_value.startswith('FAILED:'):
                    match = re.match(r"FAILED: Expected '(.+?)', Got '(.+?)'", status_value)
                    if match:
                        expected, actual = match.groups()
                        status_value = f'FAILED: Expected "{expected}", Got "{actual}"'
                script.append(f"    '{status_key}': {safe_py_string(status_value)},")
        script.append("})")
        script.append("")
    
    # Add code to write the CSV file
    script.append("# Write to CSV")
    script.append(f"output_file = '{output_csv}'")
    script.append("print(f'Writing results to {output_file}...')")
    script.append("")
    
    # Determine all fields from the first result
    all_fields = []
    for key in questions[0].keys():
        if not key == 'id' and not key == 'test_results':
            all_fields.append(key)
    script.append("# All columns to include in the CSV")
    script.append(f"fieldnames = {all_fields}")
    script.append("")
    script.append("with open(output_file, 'w', newline='', encoding='utf-8') as f:")
    script.append("    writer = csv.DictWriter(f, fieldnames=fieldnames)")
    script.append("    writer.writeheader()")
    script.append("    for question in questions:")
    script.append("        row = {field: question.get(field, '') for field in fieldnames}")
    script.append("        writer.writerow(row)")
    script.append("")
    script.append(f"print(f'Successfully wrote {{len(questions)}} questions to {output_csv}')")
    
    return "\n".join(script)

def save_csv_scripts_by_topic(topic_groups):
    """Save CSV scripts for each topic to separate text files in the output folder."""
    for topic, questions in topic_groups.items():
        # Generate CSV script for this topic
        csv_script = generate_csv_script(questions, topic)
        
        # Create a safe filename based on the topic
        safe_topic_name = sanitize_filename(topic)
        timestamp = RUN_TIMESTAMP  # Use the same run timestamp for all files in this run
        txt_file = os.path.join(OUTPUT_DIR, f"{safe_topic_name}_{timestamp}.txt")
        
        # Save the script
        with open(txt_file, 'w', encoding='utf-8') as f:
            f.write(csv_script)
        
        print(f"CSV-generating script for topic '{topic}' saved to {txt_file}")
    
    print(f"Run each script in the folder '{OUTPUT_DIR}' to generate the final CSV files with results for each topic.")

def save_test_results_json_by_topic(topic_groups):
    """Save detailed test results to separate JSON files for each topic in the output folder."""
    for topic, questions in topic_groups.items():
        # Create a safe filename based on the topic
        safe_topic_name = sanitize_filename(topic)
        timestamp = RUN_TIMESTAMP  # Use the same run timestamp for all files in this run
        json_file = os.path.join(OUTPUT_DIR, f"{safe_topic_name}_test_results_{timestamp}.json")
        
        # Extract only the test results to save
        test_data = []
        for question in questions:
            q_data = {
                "id": question.get('id', ''),
                "course_id": question.get('course_id', ''),
                "language": question.get('language', ''),
                "topic": question.get('topic', ''),
                "question_type": question.get('question_type', ''),
                "test_results": question.get('test_results', [])
            }
            test_data.append(q_data)
        
        # Save to JSON file
        with open(json_file, 'w', encoding='utf-8') as f:
            json.dump(test_data, f, indent=2)
        
        print(f"Detailed test results for topic '{topic}' saved to {json_file}")

def summarize_topic_results(questions, topic):
    """Print a summary of pass/fail statistics for a topic (only code questions)."""
    code_questions = [q for q in questions if str(q.get('question_type', '')).lower() in ['complete code', 'debug and correct']]
    fully_passed = 0
    fully_failed = 0
    partially_failed = 0
    total = len(code_questions)
    
    for q in code_questions:
        # Count from test_case_n_status fields
        test_statuses = []
        for i in range(1, 5):
            status_key = f'Test Case {i} Status'
            status = q.get(status_key, '')
            # Only count non-skipped and non-N/A test cases
            if status and status not in ['SKIPPED', 'N/A']:
                test_statuses.append(status)
        
        # Skip questions with no test cases
        if not test_statuses:
            continue
            
        passed_count = sum(1 for s in test_statuses if s == 'PASSED')
        failed_count = len(test_statuses) - passed_count
        
        if passed_count == len(test_statuses):
            fully_passed += 1
        elif failed_count == len(test_statuses):
            fully_failed += 1
        else:
            partially_failed += 1
    
    print(f"\nSummary for topic: {topic}")
    print(f"  Total code questions: {total}")
    print(f"  Fully passed: {fully_passed}")
    print(f"  Fully failed: {fully_failed}")
    print(f"  Partially failed: {partially_failed}")
    
    # Verify that the counts add up correctly
    expected_total = fully_passed + fully_failed + partially_failed
    if expected_total != total and total > 0:
        print(f"  WARNING: Count mismatch - {expected_total} categorized vs {total} total")

def main():
    """Main function to process questions for a specific course, grouped by topic."""
    print(f"Starting question tester for course: {COURSE_ID}...")
    
    # Connect to the database
    conn = connect_to_db()
    if not conn:
        print("Failed to connect to database. Exiting.")
        return
    
    # Get questions for the specified course
    questions = get_questions_by_course(conn, COURSE_ID)
    
    if not questions:
        print(f"No questions found for course: {COURSE_ID}")
        return
    
    # Process all questions
    print(f"Processing {len(questions)} questions...")
    results = process_questions(questions)
    
    # Group questions by topic
    topic_groups = group_questions_by_topic(results)
    print(f"Grouped questions into {len(topic_groups)} topics.")
    
    # Generate CSV scripts for each topic
    print("Generating CSV scripts by topic...")
    save_csv_scripts_by_topic(topic_groups)
    
    # Save detailed test results for each topic
    print("Saving detailed test results by topic...")
    save_test_results_json_by_topic(topic_groups)
    
    # Print summary for each topic
    for topic, topic_questions in topic_groups.items():
        summarize_topic_results(topic_questions, topic)
    
    # Clean up
    conn.close()
    print("Question testing completed.")

if __name__ == "__main__":
    main() 