import mysql.connector
import subprocess
import os
import tempfile
import re
import csv
import sys
import datetime
import json
from math import pi, sqrt, sin, radians
from collections import defaultdict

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

def create_python_test_wrapper(code, test_input, expected_output):
    """Create a Python test wrapper for the solution code."""
    # Check if the code contains a function definition
    function_match = re.search(r'def\s+(\w+)\s*\(', code)
    if not function_match:
        # If no function found, just return the code
        return code + f"\n\n# Test execution\nprint({test_input})"
    
    function_name = function_match.group(1)
    
    # Parse inputs
    inputs = test_input.split(',')
    inputs = [i.strip() for i in inputs]
    
    # Create the test code
    test_code = f"""
# Original solution code
{code}

# Test execution
result = {function_name}({test_input})
print(result)
"""
    return test_code

def create_cpp_test_wrapper(code, test_input, expected_output):
    """Create a C++ test wrapper for the solution code."""
    # Check if the code already has a main function
    if 'int main' in code:
        return code
        
    # Extract class name if present
    class_match = re.search(r'class\s+(\w+)', code)
    if not class_match:
        return code  # Cannot create a wrapper if no class is found
        
    class_name = class_match.group(1)
    
    # Extract test case example if present
    example_match = re.search(r'Example:(.+)', code)
    example_code = ''
    if example_match:
        example_line = example_match.group(1).strip()
        # Parse example code to create a test
        if class_name in example_line:
            example_code = example_line
    
    # Parse the input
    inputs = test_input.split(',')
    inputs = [i.strip() for i in inputs]
    
    # Create a main function to test the code
    main_function = f"""
#include <iostream>

int main() {{
    // Create test instance
    {class_name} t;
    
    // Set up test
    {example_code}
    
    // Print the result for verification
    std::cout << t.getHour() << std::endl;
    
    return 0;
}}
"""
    
    # Append the main function to the code
    return code + main_function

def run_python_code(code, test_input, expected_output):
    """Run Python code with the given input to match the exam system format."""
    try:
        # Clean the input
        clean_input = clean_input_string(test_input)
        
        # Create a test wrapper
        test_code = create_python_test_wrapper(code, test_input, expected_output)
        
        # Save code to temp file
        code_file = os.path.join(TEMP_DIR, 'solution.py')
        with open(code_file, 'w', encoding='utf-8') as f:
            f.write(test_code)
        
        # Run the code
        process = subprocess.run(
            [sys.executable, code_file],
            capture_output=True,
            timeout=5
        )
        
        stdout = process.stdout.decode('utf-8').strip()
        stderr = process.stderr.decode('utf-8').strip()
        
        if process.returncode != 0:
            return False, "No output", f"Error: {stderr}"
        
        # Return empty string if no output, instead of a success message
        # This ensures empty expected outputs are matched correctly
        return True, stdout, ""
    except Exception as e:
        return False, "No output", f"Error: {str(e)}"

def run_cpp_code(code, test_input, expected_output):
    """Compile and run C++ code with the given input, matching the exam system format."""
    try:
        # Add test wrapper if needed
        full_code = create_cpp_test_wrapper(code, test_input, expected_output)
        
        # Save code to temp file
        code_file = os.path.join(TEMP_DIR, 'solution.cpp')
        exe_file = os.path.join(TEMP_DIR, 'solution.exe')
        
        with open(code_file, 'w', encoding='utf-8') as f:
            f.write(full_code)
        
        # Compile with g++
        compile_flags = ['-std=c++17', '-Wall']
        if os.name == 'nt':  # Add Windows-specific flags
            compile_flags.append('-mconsole')
            
        compile_cmd = ['g++', code_file, '-o', exe_file] + compile_flags
        compile_process = subprocess.run(compile_cmd, capture_output=True)
        
        if compile_process.returncode != 0:
            error_msg = compile_process.stderr.decode('utf-8')
            return False, "No output", f"Compilation Error:\n{error_msg}"
        
        # Run the executable
        run_process = subprocess.run(
            [exe_file],
            capture_output=True,
            timeout=5
        )
        
        output = run_process.stdout.decode('utf-8').strip()
        
        if run_process.returncode != 0:
            error_msg = run_process.stderr.decode('utf-8')
            return False, output, f"Runtime Error:\n{error_msg}"
        
        # Return empty string if no output from successful execution
        # This ensures empty expected outputs are matched correctly
        return True, output, ""
    except Exception as e:
        return False, "No output", f"Error: {str(e)}"

def run_c_code(code, test_input, expected_output):
    """Compile and run C code with the given input, matching the exam system format."""
    try:
        # Save code to temp file
        code_file = os.path.join(TEMP_DIR, 'solution.c')
        exe_file = os.path.join(TEMP_DIR, 'c_solution.exe' if os.name == 'nt' else 'c_solution.out')
        
        with open(code_file, 'w', encoding='utf-8') as f:
            f.write(code)
        
        # Compile C code
        compile_flags = ['-std=c99', '-Wall']
        if os.name == 'nt':  # Add Windows-specific flags
            compile_flags.append('-mconsole')
            
        compile_cmd = ['gcc', code_file, '-o', exe_file] + compile_flags
        compile_process = subprocess.run(compile_cmd, capture_output=True)
        
        if compile_process.returncode != 0:
            error_msg = compile_process.stderr.decode('utf-8')
            return False, "No output", f"Compilation Error:\n{error_msg}"
        
        # Run the executable
        run_process = subprocess.run(
            [exe_file],
            input=test_input.encode() if test_input else None,
            capture_output=True,
            timeout=5
        )
        
        output = run_process.stdout.decode('utf-8').strip()
        
        if run_process.returncode != 0:
            error_msg = run_process.stderr.decode('utf-8')
            return False, output, f"Runtime Error:\n{error_msg}"
        
        # Return empty string if no output from successful execution
        # This ensures empty expected outputs are matched correctly
        return True, output, ""
    except Exception as e:
        return False, "No output", f"Error: {str(e)}"

def run_java_code(code, test_input, expected_output):
    """Compile and run Java code with the given input, matching the exam system format."""
    try:
        # Create a temp directory for Java compilation
        java_temp_dir = os.path.join(TEMP_DIR, "java_" + str(hash(code))[:8])
        os.makedirs(java_temp_dir, exist_ok=True)
        
        # Determine class name - First look for public class
        class_match = re.search(r'public\s+class\s+(\w+)', code)
        if not class_match:
            # If no public class, look for any class
            class_match = re.search(r'class\s+(\w+)', code)
        
        class_name = class_match.group(1) if class_match else "Main"
        
        # Save code to temp file with correct class name
        java_file = os.path.join(java_temp_dir, f"{class_name}.java")
        with open(java_file, 'w', encoding='utf-8') as f:
            f.write(code)
        
        # Compile Java code
        compile_cmd = ['javac', java_file]
        compile_process = subprocess.run(compile_cmd, capture_output=True)
        
        if compile_process.returncode != 0:
            error_msg = compile_process.stderr.decode('utf-8')
            return False, "No output", f"Compilation Error:\n{error_msg}"
        
        # Run Java code
        run_cmd = ['java', '-cp', java_temp_dir, class_name]
        run_process = subprocess.run(
            run_cmd,
            input=test_input.encode() if test_input else None,
            capture_output=True,
            timeout=5
        )
        
        output = run_process.stdout.decode('utf-8').strip()
        
        if run_process.returncode != 0:
            error_msg = run_process.stderr.decode('utf-8')
            return False, output, f"Runtime Error:\n{error_msg}"
        
        # Return empty string if no output from successful execution
        # This ensures empty expected outputs are matched correctly
        return True, output, ""
    except Exception as e:
        return False, "No output", f"Error: {str(e)}"

def run_code(code, language, test_input, expected_output):
    """Run code in the specified language with the given input."""
    language = language.lower()
    
    if language == 'python':
        return run_python_code(code, test_input, expected_output)
    elif language in ['cpp', 'c++']:
        return run_cpp_code(code, test_input, expected_output)
    elif language == 'c':
        return run_c_code(code, test_input, expected_output)
    elif language == 'java':
        return run_java_code(code, test_input, expected_output)
    else:
        return False, "No output", f"Unsupported language: {language}"

def compare_outputs(actual, expected):
    """Compare actual output with expected output."""
    if not expected:
        return True, "No expected output to compare against"
    
    # Clean and normalize outputs
    actual = str(actual).strip().replace('\r\n', '\n').replace('\r', '\n')
    expected = str(expected).strip().replace('\r\n', '\n').replace('\r', '\n')
    
    # Remove quotes if they exist on expected output
    if (expected.startswith('"') and expected.endswith('"')) or \
       (expected.startswith("'") and expected.endswith("'")):
        expected = expected[1:-1]
    
    # Handle tuple output format (e.g., "1, 2, 3")
    if ',' in expected:
        actual_parts = [p.strip() for p in actual.split()]
        expected_parts = [p.strip() for p in expected.split(',')]
        
        # If we have a tuple-like output, join with commas for comparison
        if len(actual_parts) > 1 and len(actual_parts) == len(expected_parts):
            actual = ', '.join(actual_parts)
            expected = ', '.join(expected_parts)
    
    # Try numerical comparison for floating point values
    try:
        actual_float = float(actual)
        expected_float = float(expected)
        # Allow small differences in floating point values
        if abs(actual_float - expected_float) < 0.001:
            return True, actual
    except (ValueError, TypeError):
        pass
    
    # Boolean comparison (handle "True" vs "true", etc.)
    if expected.lower() in ['true', 'false'] and actual.lower() in ['true', 'false']:
        return expected.lower() == actual.lower(), actual
    
    # Direct string comparison
    if actual == expected:
        return True, actual
    
    return False, actual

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
        print(f"Processing question {i+1}/{len(questions)}: ID {question.get('id', 'unknown')}")
        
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
        
        # Check if it's a code question that requires execution
        if question.get('question_type', '').lower() in ['complete code', 'debug and correct']:
            # Process each test case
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
                
                # Run the code
                success, output, error = run_code(solution_code, language, input_str, expected_output)
                
                if not success and error:
                    result[f'Compiler Output {i}'] = output
                    result[f'Test Case {i} Status'] = "ERROR: " + error.split('\n')[0] if error else "ERROR"
                    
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