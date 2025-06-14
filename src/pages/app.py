"""
Flask API for the code exam system with support for executing code and generating tests.
"""
from flask import Flask, request, jsonify, send_from_directory
import mysql.connector
import json
import os
import subprocess
import tempfile
import time
import shutil
import re
import sys
import requests
from flask_cors import CORS
import random
import uuid
import ast
import inspect
import traceback
import math
from datetime import datetime, timedelta
# Add parent directory to path for service imports
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import DB config and services
from config.db_config import DB_CONFIG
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

def get_db_connection():
    """Get a database connection."""
    try:
        return mysql.connector.connect(**DB_CONFIG)
    except mysql.connector.Error as e:
        print(f"Database connection error: {e}")
        return None

def basic_code_sanity_check(code):
    """Basic security check for code submissions."""
    if len(code) > MAX_CODE_LENGTH:
        return f"Code exceeds maximum allowed length ({MAX_CODE_LENGTH} characters)."

# Initialize services
exam_generator = ExamGenerator()
question_service = QuestionService()
DATABASE_NAME = DB_CONFIG['database']

# Check initial DB status
try:
    DB_EXISTS = question_service.db_exists
except Exception:
    DB_EXISTS = False

# Execution environment settings
TEMP_CODE_DIR = tempfile.gettempdir()
MAX_EXECUTION_TIME = 20  # seconds
MAX_OUTPUT_SIZE_BYTES = 1024 * 100  # 100 KB

# Regex for Java class error detection
JAVA_PUBLIC_CLASS_ERROR_PATTERN = re.compile(
    r"^(.*?):(\d+): error: class (\w+) is public, should be declared in a file named \3\.java.*$",
    re.MULTILINE
)
JAVA_PUBLIC_CLASS_ERROR_REPLACEMENT = r"\1:\2: error: class '\3' must be in file named '\3.java'"

def map_db_type_to_frontend(db_question_type):
    """Maps database question types to frontend types."""
    db_type_lower = db_question_type.lower()
    if 'debug' in db_type_lower: return 'debug'
    if 'trace' in db_type_lower or 'output' in db_type_lower: return 'trace'
    if 'complete code' in db_type_lower or 'snippet' in db_type_lower or 'problem' in db_type_lower: return 'complete-code'
    if 'mcq' in db_type_lower or 'multiple choice' in db_type_lower: return 'mcq'
    return 'other'

def basic_code_sanity_check(code):
    """Performs basic security checks on submitted code."""
    if code is None: return "Code cannot be empty."
    if len(code) > MAX_CODE_LENGTH: return f"Code exceeds maximum allowed length ({MAX_CODE_LENGTH} characters)."
    system_call_pattern = re.compile(r'\b(?:runtime\.getruntime\(\)\s*\.\s*exec|processbuilder|system|exec|popen)\s*\(', re.IGNORECASE)
    if system_call_pattern.search(code.lower()): return "Code contains forbidden system execution calls."
    return None

def cleanup_temp_dir(temp_dir):
    """Cleans up temporary directory and kills any processes started there."""
    if not temp_dir or not os.path.exists(temp_dir): return
    try:
        try:
            if os.name == 'nt': # Windows
                temp_dir_query = temp_dir.replace('\\', '\\\\')
                cmd_pattern = f"CommandLine LIKE '%{temp_dir_query}%'"
                process_names = "'java.exe', 'python.exe', 'pythonw.exe', 'a.exe'"
                wmic_cmd = ['wmic', 'process', 'where', f"(Name IN ({process_names})) AND {cmd_pattern}", 'get', 'ProcessId']
                result = subprocess.run(wmic_cmd, capture_output=True, text=True, timeout=5, check=False, creationflags=subprocess.CREATE_NO_WINDOW)
                pids_str = result.stdout.strip().split('\n')[1:]
                pids = [p.strip() for p in pids_str if p.strip().isdigit()]
                if pids:
                    kill_cmd_base = ['taskkill', '/F', '/T', '/PID']
                    for pid in pids:
                        try:
                             subprocess.run(kill_cmd_base + [pid], capture_output=True, text=True, timeout=5, check=False, creationflags=subprocess.CREATE_NO_WINDOW)
                        except Exception:
                             pass
                    time.sleep(0.2)
            else: # Linux/macOS
                 try:
                     subprocess.run(['pkill', '-f', temp_dir], capture_output=True, text=True, timeout=5, check=False)
                     time.sleep(0.1)
                 except FileNotFoundError:
                     pass
        except Exception:
            pass
        # Remove directory
        shutil.rmtree(temp_dir, ignore_errors=True)
    except Exception:
        pass

def format_question_for_frontend(q_data, internal_desired_type):
    """Formats a question from database format to frontend format."""
    # Map question type
    frontend_type = internal_desired_type or ''
    if not frontend_type:
        frontend_type = map_db_type_to_frontend(q_data.get('Question Type', '').lower())

    # Skip if not matching desired type IF internal_desired_type was specified
    if internal_desired_type and frontend_type != internal_desired_type:
        return None

    # Base fields common to all question types
    # For MCQ questions, use the actual Question field content as the question text
    # For other types, use Description as a fallback if Question is used for task content
    if frontend_type == 'mcq':
        question_text = q_data.get('Question', '') or q_data.get('Description', '')
    else:
        question_text = q_data.get('Description', '')
    
    formatted_q = {
        'id': q_data.get('id'),
        'type': frontend_type,
        'category': q_data.get('Topic', ''),
        'question': question_text,
        'language': q_data.get('Language', '').lower(),
        'course_id': q_data.get('Course ID', ''),
        'time': q_data.get('time', 0)
    }

    # Add type-specific fields
    if frontend_type == 'complete-code':
        formatted_q['completeCodeTask'] = q_data.get('Question', '')
        formatted_q['completeCodeSolution'] = q_data.get('Solution', '')
    elif frontend_type == 'trace':
        formatted_q['traceFindOutputTask'] = q_data.get('Question', '')
        formatted_q['traceFindOutputSolution'] = q_data.get('Solution', '')
    elif frontend_type == 'debug':
        formatted_q['debugCorrectTask'] = q_data.get('Question', '')
        formatted_q['debugCorrectSolution'] = q_data.get('Solution', '')
    elif frontend_type == 'mcq':
        formatted_q['answer'] = q_data.get('Solution', '')

    # Map test cases if they exist
    test_cases = []
    for i in range(1, 5):
        test_case_key = f'test_case_{i}'
        if test_case_value := q_data.get(test_case_key):
            parts = test_case_value.split('→')
            if len(parts) >= 2:
                test_cases.append({
                    'input': parts[0].strip(),
                    'expected_output': parts[1].strip()
                })

    if test_cases:
        formatted_q['test_cases'] = test_cases

    return formatted_q

def clean_special_chars(text):
    """Cleans special characters from text for comparison."""
    if text is None: return ""
    try:
        cleaned = text.replace('→', ' ').replace('->', ' ')
        cleaned = cleaned.replace('"', '').replace("'", "")
        cleaned = cleaned.replace('"', '').replace('"', '')
        cleaned = cleaned.replace(''', '').replace(''', '')
        cleaned = cleaned.replace('\u2028', '\n').replace('\u2029', '\n')
        return cleaned
    except Exception:
        return str(text)

def calculate_string_similarity(text1, text2):
    """
    Calculate string similarity using multiple metrics and return the best score.
    Returns a similarity score between 0.0 and 1.0.
    """
    if not text1 and not text2:
        return 1.0
    if not text1 or not text2:
        return 0.0
    
    # Normalize both texts
    text1 = str(text1).strip().lower()
    text2 = str(text2).strip().lower()
    
    if text1 == text2:
        return 1.0
    
    # Calculate multiple similarity metrics
    scores = []
    
    # 1. Jaccard similarity (character-based)
    set1 = set(text1)
    set2 = set(text2)
    if set1 or set2:
        jaccard_score = len(set1.intersection(set2)) / len(set1.union(set2))
        scores.append(jaccard_score)
    
    # 2. Token-based Jaccard similarity
    tokens1 = set(text1.split())
    tokens2 = set(text2.split())
    if tokens1 or tokens2:
        token_jaccard = len(tokens1.intersection(tokens2)) / len(tokens1.union(tokens2))
        scores.append(token_jaccard)
    
    # 3. Simple edit distance similarity
    def edit_distance(s1, s2):
        if len(s1) < len(s2):
            return edit_distance(s2, s1)
        if len(s2) == 0:
            return len(s1)
        
        previous_row = list(range(len(s2) + 1))
        for i, c1 in enumerate(s1):
            current_row = [i + 1]
            for j, c2 in enumerate(s2):
                insertions = previous_row[j + 1] + 1
                deletions = current_row[j] + 1
                substitutions = previous_row[j] + (c1 != c2)
                current_row.append(min(insertions, deletions, substitutions))
            previous_row = current_row
        return previous_row[-1]
    
    max_len = max(len(text1), len(text2))
    if max_len > 0:
        edit_sim = 1 - (edit_distance(text1, text2) / max_len)
        scores.append(edit_sim)
    
    # 4. Enhanced Cosine similarity (character-based with length penalty)
    def get_char_freq(text):
        freq = {}
        for char in text:
            freq[char] = freq.get(char, 0) + 1
        return freq
    
    freq1 = get_char_freq(text1)
    freq2 = get_char_freq(text2)
    
    all_chars = set(freq1.keys()) | set(freq2.keys())
    if all_chars:
        vec1 = [freq1.get(char, 0) for char in all_chars]
        vec2 = [freq2.get(char, 0) for char in all_chars]
        
        dot_product = sum(a * b for a, b in zip(vec1, vec2))
        magnitude1 = math.sqrt(sum(a * a for a in vec1))
        magnitude2 = math.sqrt(sum(a * a for a in vec2))
        
        if magnitude1 > 0 and magnitude2 > 0:
            cosine_sim = dot_product / (magnitude1 * magnitude2)
            
            # Apply length penalty for missing/extra characters
            len_diff = abs(len(text1) - len(text2))
            max_len = max(len(text1), len(text2))
            length_penalty = 1 - (len_diff / max_len) if max_len > 0 else 1
            
            # Weighted combination: 70% cosine similarity + 30% length penalty
            enhanced_cosine = 0.7 * cosine_sim + 0.3 * length_penalty
            scores.append(enhanced_cosine)
    
    # 5. Longest Common Subsequence similarity
    def lcs_length(X, Y):
        m, n = len(X), len(Y)
        dp = [[0] * (n + 1) for _ in range(m + 1)]
        
        for i in range(1, m + 1):
            for j in range(1, n + 1):
                if X[i-1] == Y[j-1]:
                    dp[i][j] = dp[i-1][j-1] + 1
                else:
                    dp[i][j] = max(dp[i-1][j], dp[i][j-1])
        return dp[m][n]
    
    if max_len > 0:
        lcs_sim = lcs_length(text1, text2) / max_len
        scores.append(lcs_sim)
    
    # Return the maximum similarity score
    return max(scores) if scores else 0.0

def is_similar_answer(user_answer, expected_answer, threshold=0.85):
    """
    Check if user answer is similar enough to expected answer.
    
    Args:
        user_answer: The user's submitted answer
        expected_answer: The expected correct answer
        threshold: Similarity threshold (0.0 to 1.0), default 0.8
    
    Returns:
        tuple: (is_similar: bool, similarity_score: float, details: str)
    """
    # Clean and normalize both answers
    cleaned_user = clean_special_chars(user_answer).strip().lower()
    cleaned_expected = clean_special_chars(expected_answer).strip().lower()
    
    # Calculate similarity
    similarity_score = calculate_string_similarity(cleaned_user, cleaned_expected)
    
    # Check if similar enough
    is_similar = similarity_score >= threshold
    
    # Create detailed explanation
    if similarity_score == 1.0:
        details = "Exact match after normalization."
    elif is_similar:
        details = f"Similar answer (similarity: {similarity_score:.2f}, threshold: {threshold})."
    else:
        details = f"Answer not similar enough (similarity: {similarity_score:.2f}, threshold: {threshold})."
    
    return is_similar, similarity_score, details

def execute_student_code(code, language, test_input, temp_dir, mode='run'):
    """Execute student code with the given input and return the result."""
    # Normalize language
    if language == 'c++': language = 'cpp'
    if language.lower() in ['jav', 'java']: language = 'java'
    
    # Initialize variables
    source_filename = ''
    compile_cmd = []
    run_cmd = []
    main_class_name = 'Main'
    test_input = test_input or ""
    
    # Ensure test_input ends with newline for all languages
    if test_input and not test_input.endswith('\n'):
        test_input += '\n'
    
    # Check if code likely requires input
    def code_requires_input(code_str, lang):
        input_patterns = {
            'python': ['input(', 'raw_input('],
            'java': ['scanner', 'readline', 'readLine', 'System.in', 'Scanner', 'nextInt', 'nextLine', 'next()'],
            'cpp': ['cin', 'std::cin', 'getline', 'scanf', 'std::getline'],
            'c': ['scanf', 'gets', 'fgets', 'getchar', 'getc', 'fgetc']
        }
        
        patterns = input_patterns.get(lang.lower(), [])
        return any(pattern.lower() in code_str.lower() for pattern in patterns)
    
    # Flag to check if code likely requires input
    requires_input = code_requires_input(code, language)
    
    try:
        # Setup for Python
        if language == 'python':
            source_filename = 'main.py'
            source_path = os.path.join(temp_dir, source_filename)
            
            # Extract imports and code
            code_lines = code.split('\n')
            imports = [line for line in code_lines if line.strip().startswith(('import ', 'from '))]
            other_code = [line for line in code_lines if not line.strip().startswith(('import ', 'from '))]
            
            # Check if this is just a function definition
            has_main = "__name__ == '__main__'" in code or '__name__ == "__main__"' in code
            has_print = "print(" in code
            function_match = re.search(r'^\s*def\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(', '\n'.join(other_code), re.MULTILINE)
            is_function_only = function_match and not has_main and not has_print and not test_input.strip()
            
            # Handle function-only code
            if is_function_only:
                with open(source_path, 'w', encoding='utf-8') as f:
                    f.write('\n'.join(imports + [''] + other_code))
                
                # Just do syntax check
                compile_result = subprocess.run(
                    ['python', '-m', 'py_compile', source_path], 
                    cwd=temp_dir, capture_output=True, text=True, timeout=MAX_EXECUTION_TIME
                )
                
                if compile_result.returncode != 0:
                    return {
                        'output': '',
                        'error': f"Syntax Error:\n{compile_result.stderr.strip()}"
                    }
                return {'output': '', 'error': None}
            
            # Add main block for submission mode
            if mode != 'run' and function_match and not has_main and not has_print and test_input.strip():
                function_name = function_match.group(1)
                if not function_name.startswith('_') and function_name not in ['__init__', '__call__']:
                    main_block = f"""
# Auto-generated main function
def codeforces_format(obj):
    if isinstance(obj, list): return '[' + ', '.join(codeforces_format(x) for x in obj) + ']'
    elif isinstance(obj, tuple): return '(' + ', '.join(codeforces_format(x) for x in obj) + ')'
    elif isinstance(obj, str): return obj
    else: return str(obj)

import sys, json, ast, re, inspect

if __name__ == "__main__":
    try:
        user_input_string = {json.dumps(clean_special_chars(test_input))}
        input_for_parsing = user_input_string.strip()
        func = globals().get('{function_name}')
        if not callable(func): raise NameError(f"Function '{function_name}' not found or is not callable.")
        
        sig = inspect.signature(func)
        param_count = len(sig.parameters)
        args = []
        
        if param_count == 0:
            args = []
        elif param_count == 1:
            try:
                if input_for_parsing == '': arg = ''
                else:
                    try: arg = ast.literal_eval(input_for_parsing)
                    except: arg = input_for_parsing
                args = [arg]
            except: args = [input_for_parsing]
        else:
            if input_for_parsing == '':
                args = ['' for _ in range(param_count)]
            elif ',' in input_for_parsing:
                parts = [p.strip() for p in input_for_parsing.split(',')]
                args = []
                for part in parts:
                    try: val = ast.literal_eval(part)
                    except: val = part
                    args.append(val)
            else:
                parts = input_for_parsing.split()
                args = []
                for part in parts:
                    try: val = ast.literal_eval(part)
                    except: val = part
                    args.append(val)
            while len(args) < param_count: args.append('')
            args = args[:param_count]
            
        result = func(*args)
        print(codeforces_format(result))
    except Exception as e:
        print(f"Error: {{type(e).__name__}}: {{str(e)}}", file=sys.stderr)
        import traceback
        traceback.print_exc(file=sys.stderr)
"""
                    other_code.append('\n' + main_block)

            # Write the final code file
            with open(source_path, 'w', encoding='utf-8') as f:
                f.write('\n'.join(imports + [''] + other_code))
                
            cmd = ['python3' if os.name != 'nt' else 'python', source_path]
            compile_result = None
            
        # Setup for Java
        elif language == 'java':
            # Try to extract main class name from code
            main_class_match = re.search(r'public\s+class\s+([A-Za-z0-9_]+)', code)
            if main_class_match:
                main_class_name = main_class_match.group(1)
            
            source_filename = f'{main_class_name}.java'
            source_path = os.path.join(temp_dir, source_filename)
            
            # Add Scanner import if not present but code uses Scanner
            if 'Scanner' in code and 'import java.util.Scanner' not in code:
                code = 'import java.util.Scanner;\n' + code
            
            with open(source_path, 'w', encoding='utf-8') as f:
                f.write(code)

            compile_cmd = ['javac', '-d', temp_dir, source_path]
            compile_result = subprocess.run(
                compile_cmd, cwd=temp_dir, capture_output=True, text=True, timeout=MAX_EXECUTION_TIME
            )

            if compile_result.returncode != 0:
                error_output = JAVA_PUBLIC_CLASS_ERROR_PATTERN.sub(
                    JAVA_PUBLIC_CLASS_ERROR_REPLACEMENT, compile_result.stderr.strip(), count=1
                )
                return {'output': '', 'error': f"Compilation Error:\n{error_output}"}

            cmd = ['java', '-classpath', temp_dir, main_class_name]
            
        # Setup for C++
        elif language == 'cpp':
            source_filename = 'main.cpp'
            source_path = os.path.join(temp_dir, source_filename)
            executable_name = 'a.exe' if os.name == 'nt' else 'a.out'
            executable_path = os.path.join(temp_dir, executable_name)

            # Add necessary headers if not present
            headers_to_check = {
                'iostream': '#include <iostream>',
                'cin': '#include <iostream>',
                'cout': '#include <iostream>',
                'string': '#include <string>',
                'vector': '#include <vector>',
                'algorithm': '#include <algorithm>',
            }
            
            headers_to_add = []
            for keyword, header in headers_to_check.items():
                if keyword in code and header not in code:
                    headers_to_add.append(header)
            
            if headers_to_add:
                code = '\n'.join(headers_to_add) + '\n' + code
            
            # Add using namespace std if not present but code uses std::
            if 'std::' in code and 'using namespace std' not in code:
                # Insert after includes
                include_pattern = re.compile(r'#include\s+<[^>]+>\s*')
                includes = list(include_pattern.finditer(code))
                if includes:
                    last_include = includes[-1]
                    insert_pos = last_include.end()
                    code = code[:insert_pos] + '\nusing namespace std;\n' + code[insert_pos:]

            with open(source_path, 'w', encoding='utf-8') as f:
                f.write(code)

            compile_flags = ['-std=c++17', '-Wall', '-Wextra']
            if os.name == 'nt':
                compile_flags.append('-mconsole')
                
            compile_cmd = ['g++', source_path, '-o', executable_path] + compile_flags
            compile_result = subprocess.run(
                compile_cmd, cwd=temp_dir, capture_output=True, text=True, timeout=MAX_EXECUTION_TIME
            )

            if compile_result.returncode != 0:
                error_msg = f"Compilation Error:\n{compile_result.stdout.strip()}\n{compile_result.stderr.strip()}".strip()
                return {'output': '', 'error': error_msg}

            if os.name == 'nt':
                time.sleep(0.5)

            cmd = [executable_path]
            
        # Setup for C
        elif language == 'c':
            source_filename = 'main.c'
            source_path = os.path.join(temp_dir, source_filename)
            executable_name = 'a.exe' if os.name == 'nt' else 'a.out'
            executable_path = os.path.join(temp_dir, executable_name)

            # Add necessary headers if not present
            headers_to_check = {
                'stdio': '#include <stdio.h>',
                'printf': '#include <stdio.h>',
                'scanf': '#include <stdio.h>',
                'stdlib': '#include <stdlib.h>',
                'malloc': '#include <stdlib.h>',
                'string': '#include <string.h>',
            }
            
            headers_to_add = []
            for keyword, header in headers_to_check.items():
                if keyword in code and header not in code:
                    headers_to_add.append(header)
            
            if headers_to_add:
                code = '\n'.join(headers_to_add) + '\n' + code

            with open(source_path, 'w', encoding='utf-8') as f:
                f.write(code)

            compile_flags = ['-std=c99', '-Wall', '-Wextra']
            if os.name == 'nt':
                compile_flags.append('-mconsole')
                
            compile_cmd = ['gcc', source_path, '-o', executable_path] + compile_flags
            compile_result = subprocess.run(
                compile_cmd, cwd=temp_dir, capture_output=True, text=True, timeout=MAX_EXECUTION_TIME
            )

            if compile_result.returncode != 0:
                error_msg = f"Compilation Error:\n{compile_result.stdout.strip()}\n{compile_result.stderr.strip()}".strip()
                return {'output': '', 'error': error_msg}

            if os.name == 'nt':
                time.sleep(0.5)

            cmd = [executable_path]
            
        else:
            return {'output': '', 'error': f"Unsupported language for execution: {language}"}

        # Execute the code
        if compile_result is None or (compile_result.returncode == 0):
            process_flags = subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0
            
            # If code requires input but no input is provided, don't run the program
            # and directly return awaiting input status for compiled languages
            if requires_input and not test_input and language in ['java', 'cpp', 'c']:
                return {
                    'output': '',
                    'error': "Program is waiting for input"
                }
            
            try:
                # For compiled languages with input patterns but no input provided,
                # use a very short timeout to detect input requests
                timeout = 1.0 if requires_input and not test_input else MAX_EXECUTION_TIME
                
                execution_result = subprocess.run(
                    cmd,
                    cwd=temp_dir,
                    input=test_input,
                    capture_output=True,
                    text=True,
                    timeout=timeout,
                    close_fds=True if os.name != 'nt' else False,
                    creationflags=process_flags
                )
                
                # Process and truncate output if needed
                stdout_bytes = execution_result.stdout.encode('utf-8')
                stderr_bytes = execution_result.stderr.encode('utf-8')
                
                run_stdout = stdout_bytes[:MAX_OUTPUT_SIZE_BYTES].decode('utf-8', errors='ignore')
                if len(stdout_bytes) > MAX_OUTPUT_SIZE_BYTES:
                    run_stdout += "\n... (output truncated)"
    
                run_stderr = stderr_bytes[:MAX_OUTPUT_SIZE_BYTES].decode('utf-8', errors='ignore')
                if len(stderr_bytes) > MAX_OUTPUT_SIZE_BYTES:
                    run_stderr += "\n... (stderr truncated)"
    
                # Check if the program is waiting for input (EOF error)
                if execution_result.returncode != 0:
                    if "EOFError" in run_stderr or "end of file" in run_stderr.lower() or "no input" in run_stderr.lower():
                        # This is likely waiting for input, not a real error
                        return {
                            'output': run_stdout.strip(),
                            'error': "Program is waiting for input"
                        }
                    elif not run_stderr.strip():
                        run_stderr = f"Execution failed with non-zero exit code {execution_result.returncode}."
                
                # If the program completed with exit code 0 but we expected input,
                # it might have printed a prompt and is waiting for input
                if execution_result.returncode == 0 and requires_input and not test_input:
                    # Check if output looks like a prompt (ends without newline or with prompt character)
                    prompt_chars = [':', '>', '?', '$', '#']
                    if run_stdout and (not run_stdout.endswith('\n') or any(run_stdout.rstrip().endswith(c) for c in prompt_chars)):
                        return {
                            'output': run_stdout,
                            'error': "Program is waiting for input"
                        }
    
                return {
                    'output': run_stdout.strip(),
                    'error': run_stderr.strip() if run_stderr.strip() else None
                }
            except subprocess.TimeoutExpired:
                # If timeout occurred and we were checking for input, it's likely waiting for input
                if timeout < MAX_EXECUTION_TIME:
                    return {
                        'output': '',
                        'error': "Program is waiting for input"
                    }
                return {
                    'output': '',
                    'error': f"Execution timed out after {MAX_EXECUTION_TIME} seconds."
                }
        else:
            return {'output': '', 'error': 'Compilation failed (internal logic error)'}

    except Exception as e:
        return {'output': '', 'error': f"An unexpected server error occurred: {str(e)}"}

def get_test_case_results(code, question_id, language):
    """Evaluates student code against all test cases and returns comprehensive results."""
    temp_dir = None
    phases = [
        {"name": "Preparation", "status": "running", "message": "Setting up environment"},
        {"name": "Compilation", "status": "skipped", "message": "Compilation phase"},
        {"name": "Test Execution", "status": "skipped", "message": "Running test cases"},
        {"name": "Verification", "status": "skipped", "message": "Verifying results"}
    ]

    try:
        # Prepare execution environment
        temp_dir = tempfile.mkdtemp(prefix=f"student_code_{question_id}_")
        phases[0]["status"] = "success"

        # Get question data
        question_data = question_service.get_question_by_id(question_id)
        if not question_data:
            phases[0]["status"] = "error"
            phases[0]["message"] = f"Question with ID {question_id} not found"
            return {
                "status": "error",
                "error": phases[0]["message"],
                "testResults": [],
                "summary": "Question not found",
                "phases": phases
            }

        # Compilation check for compiled languages
        if language in ['java', 'cpp']:
            phases[1]["status"] = "running"
            compilation_check = execute_student_code(code, language, "", temp_dir, mode='submit')
            
            if compilation_check.get('error') and "Compilation Error:" in compilation_check['error']:
                phases[1]["status"] = "failed"
                phases[1]["message"] = compilation_check['error']
                return {
                    "status": "compilation_error",
                    "error": compilation_check['error'],
                    "testResults": [],
                    "summary": "Compilation failed",
                    "phases": phases
                }
            phases[1]["status"] = "success"
        
        # Extract test cases
        test_cases = []
        for i in range(1, 5):
            if test_case_content := getattr(question_data, f'test_case_{i}', None):
                if test_case_content.strip():
                    test_cases.append({
                        'id': i,
                        'content': clean_special_chars(test_case_content.strip())
                    })

        if not test_cases:
            phases[2]["status"] = "error"
            phases[2]["message"] = "No test cases found for this question"
            return {
                "status": "error",
                "error": "No test cases available",
                "testResults": [],
                "summary": "No test cases to evaluate",
                "phases": phases
            }

        # Execute code against each test case
        phases[2]["status"] = "running"
        phases[2]["message"] = f"Running {len(test_cases)} test cases"

        results = []
        all_passed = True

        for i, test_case in enumerate(test_cases):
            test_id = test_case['id']
            test_content = test_case['content']
            phases[2]["message"] = f"Running test case {i + 1} / {len(test_cases)}"

            # Parse test case content
            input_part, expected_output = "", ""
            
            if '|' in test_content:
                parts = test_content.split('|', 1)
                input_part, expected_output = parts[0].strip(), parts[1].strip()
            elif "Expected Output:" in test_content:
                parts = test_content.split("Expected Output:", 1)
                input_part = parts[0].replace("Input:", "", 1).strip()
                expected_output = parts[1].strip()
            elif "Output:" in test_content:
                parts = test_content.split("Output:", 1)
                input_part = parts[0].replace("Input:", "", 1).strip()
                expected_output = parts[1].strip()
            else:
                if test_content.startswith("Input:"):
                    input_part = test_content.replace("Input:", "", 1).strip()
                else:
                    input_part = test_content

            # Execute the code with this input
            execution_result = execute_student_code(code, language, input_part, temp_dir, mode='submit')
            actual_output = execution_result.get('output', '')
            error = execution_result.get('error')

            # Normalize outputs for comparison
            norm_actual = " ".join(actual_output.splitlines()).strip()
            norm_expected = " ".join(expected_output.splitlines()).strip()

            # Compare results
            passed = False
            comparison_details = "Outputs did not match"

            if not error:
                # Try different matching strategies
                if norm_actual == norm_expected:
                    passed = True
                    comparison_details = "Exact match"
                elif norm_actual.lower() == norm_expected.lower():
                    passed = True
                    comparison_details = "Case-insensitive match"
                elif re.sub(r'\s', '', norm_actual) == re.sub(r'\s', '', norm_expected):
                    passed = True
                    comparison_details = "Match ignoring spaces"
                elif re.sub(r'\s', '', norm_actual.lower()) == re.sub(r'\s', '', norm_expected.lower()):
                    passed = True
                    comparison_details = "Case-insensitive match ignoring spaces"
                elif norm_actual.lower() in ['true', 'false'] and norm_expected.lower() in ['true', 'false']:
                    if norm_actual.lower() == norm_expected.lower():
                        passed = True
                        comparison_details = "Boolean value match"
                else:
                    # Try numeric comparison
                    try:
                        actual_num = float(norm_actual)
                        expected_num = float(norm_expected)
                        if abs(actual_num - expected_num) < 0.0001:
                            passed = True
                            comparison_details = "Numeric match within tolerance"
                    except (ValueError, TypeError):
                        pass
            else:
                comparison_details = "Execution resulted in an error"

            # Update overall status
            if not passed:
                all_passed = False

            # Record this test result
            results.append({
                'test_number': test_id,
                'input': input_part,
                'expected': expected_output,
                'actual': actual_output,
                'norm_actual': norm_actual,
                'norm_expected': norm_expected,
                'error': error,
                'passed': passed,
                'comparison_details': comparison_details
            })

        # Update phase status
        if results:
            passed_count = sum(1 for r in results if r['passed'])
            phases[2]["status"] = "success"
            phases[2]["message"] = f"Completed: {passed_count}/{len(results)} tests passed"
        
        phases[3]["status"] = "success" if all_passed else "failed"
        phases[3]["message"] = f"Code is {'correct' if all_passed else 'incorrect'}"

        # Summarize results
        passed_count = sum(1 for r in results if r['passed'])
        total_count = len(results)
        
        if all_passed:
            summary = f"Accepted: Passed all {total_count} test cases!"
        elif total_count > 0:
            summary = f"Partially Accepted: {passed_count}/{total_count} tests passed"
        else:
            summary = "No test cases evaluated"

        return {
            "status": "success",
            "isCorrect": all_passed,
            "testResults": results,
            "summary": summary,
            "phases": phases
        }

    except Exception as e:
        # Handle exceptions
        error_msg = str(e)
        phases[-1]["status"] = "error"
        phases[-1]["message"] = f"Server error: {error_msg}"
        
        for phase in phases:
            if phase['status'] == 'running':
                phase['status'] = "error"
                phase['message'] = f"Interrupted: {error_msg}"

        return {
            "status": "error",
            "error": f"Error during evaluation: {error_msg}",
            "testResults": [],
            "summary": "Evaluation failed",
            "phases": phases
        }
    finally:
        if temp_dir and os.path.exists(temp_dir):
            cleanup_temp_dir(temp_dir)


# --- Flask App Setup ---
app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})

@app.after_request
def add_cors_headers(response):
    response.headers['Access-Control-Allow-Origin'] = '*'
    response.headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization'
    response.headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, OPTIONS'
    return response

# Common error response function to standardize error responses
def error_response(message, status_code=500):
    return jsonify({"error": message}), status_code

# --- API Routes ---

@app.route('/api/auth/<path:subpath>', methods=['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'])
def auth_proxy(subpath):
    """Proxy auth requests to the Node.js server running on port 5000."""
    if request.method == 'OPTIONS':
        response = jsonify({})
        response.headers['Access-Control-Allow-Origin'] = '*'
        response.headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization'
        response.headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, OPTIONS'
        return response

    node_url = f'http://localhost:5000/api/auth/{subpath}'
    try:
        data = request.get_data()
        headers = {'Content-Type': request.content_type} if request.content_type else {}
        if 'Authorization' in request.headers:
            headers['Authorization'] = request.headers['Authorization']

        response = requests.request(
            method=request.method,
            url=node_url,
            headers=headers,
            data=data
        )

        flask_response = app.response_class(
            response=response.content,
            status=response.status_code,
            mimetype=response.headers.get('Content-Type', 'application/json')
        )
        flask_response.headers['Access-Control-Allow-Origin'] = '*'
        return flask_response
    except requests.RequestException as e:
        return error_response(f"Auth service unavailable: {str(e)}", 503)

@app.route('/api/check-db', methods=['GET'])
def check_db_status():
    """Checks if the necessary database exists and contains the table."""
    conn = None
    try:
        conn = mysql.connector.connect(**DB_CONFIG)
        cursor = conn.cursor()

        cursor.execute("SHOW TABLES LIKE 'questions'")
        table_exists = cursor.fetchone() is not None

        if table_exists:
            cursor.execute("SELECT COUNT(*) FROM questions")
            count = cursor.fetchone()[0]
            return jsonify({
                "databaseExists": True,
                "tableExists": True,
                "totalQuestions": count,
                "message": f"Database and table found with {count} questions."
            }), 200
        else:
            try:
                conn_no_db = mysql.connector.connect(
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
                       "message": f"Database found, but 'questions' table is missing."
                    }), 500
                else:
                    return jsonify({
                       "databaseExists": False,
                       "tableExists": False,
                       "totalQuestions": 0,
                       "message": f"Database '{DATABASE_NAME}' not found."
                    }), 500
            except Exception as inner_e:
                return error_response(f"Error checking database existence: {inner_e}", 500)
    except mysql.connector.Error as e:
        error_message = f"Database connection error: {e}."
        if e.errno == mysql.connector.errorcode.ER_BAD_DB_ERROR:
            error_message = f"Database '{DATABASE_NAME}' not found."
        elif e.errno == mysql.connector.errorcode.ER_ACCESS_DENIED_ERROR:
            error_message = "Database access denied. Check credentials in config/db_config.py."
        
        return jsonify({
           "databaseExists": False,
           "tableExists": False,
           "totalQuestions": 0,
           "message": error_message
        }), 500
    except Exception as e:
        return error_response(f"System Error: {e}", 500)
    finally:
        if conn:
            try:
                conn.close()
            except Exception:
                pass

@app.route('/api/check-questions', methods=['GET'])
def check_questions_status():
    """Check if questions are loaded and available in the service."""
    try:
        question_service.ensure_questions_loaded()
        stats = question_service.get_topic_statistics()
        total_loaded = sum(sum(counts.values()) for counts in stats['topic_distribution'].values())
        can_generate = total_loaded >= 5

        return jsonify({
            "questionsLoaded": question_service.questions_loaded,
            "totalQuestionsLoaded": total_loaded,
            "canGenerateExam": can_generate,
            "statistics": stats,
            "message": "Questions loaded successfully." if question_service.questions_loaded else "Questions not loaded.",
            "dbExists": question_service.db_exists
        }), 200
    except Exception as e:
        return error_response(f"Error checking questions: {str(e)}", 500)

@app.route('/api/generate-test', methods=['GET'])
def generate_test():
    """Generate a new exam with 1 question of each type for each topic in the course."""
    try:
        question_service.ensure_questions_loaded()
        if not question_service.questions_loaded:
            return error_response("Questions are not loaded. Cannot generate test.", 500)

        course_id = request.args.get('courseId', 'CSCI 102')
        all_questions = question_service.get_questions_from_all_courses(["CSCI 102", "CSCI 112", "CSCI 207"])

        if not all_questions:
            return error_response("No questions available in any courses.", 500)

        # Group questions by topic and type
        questions_by_topic_and_type = {}
        available_topics = set()
        available_types = set()

        for q_obj in all_questions:
            frontend_type = map_db_type_to_frontend(q_obj.question_type)
            if frontend_type in ['complete-code', 'debug', 'trace', 'mcq']:
                available_types.add(frontend_type)
                available_topics.add(q_obj.topic)

                if q_obj.topic not in questions_by_topic_and_type:
                    questions_by_topic_and_type[q_obj.topic] = {}

                if frontend_type not in questions_by_topic_and_type[q_obj.topic]:
                    questions_by_topic_and_type[q_obj.topic][frontend_type] = []

                questions_by_topic_and_type[q_obj.topic][frontend_type].append(q_obj)

        if not questions_by_topic_and_type:
            return error_response("No suitable questions found for any course.", 500)

        # Select questions for the exam
        selected_questions = []
        sorted_topics = sorted(list(available_topics))
        desired_types = ['complete-code', 'debug', 'trace', 'mcq']

        for topic in sorted_topics:
            for q_type in desired_types:
                if q_type in questions_by_topic_and_type.get(topic, {}):
                    topic_type_questions = questions_by_topic_and_type[topic][q_type]
                    if topic_type_questions:
                        selected = random.sample(topic_type_questions, 1)[0]
                        selected_questions.append(selected)

        if not selected_questions:
            return error_response("Failed to select questions based on criteria.", 500)

        # Random shuffle for presentation
        random.shuffle(selected_questions)

        # Format questions for frontend
        formatted_questions = []
        for q_obj in selected_questions:
            frontend_type = map_db_type_to_frontend(q_obj.question_type)
            q_dict = {
                'id': q_obj.id,
                'Topic': q_obj.topic,
                'Description': q_obj.description,
                'Language': q_obj.language,
                'Question Type': q_obj.question_type,
                'Question': q_obj.question,
                'Solution': q_obj.solution,
                'test_case_1': q_obj.test_case_1,
                'test_case_2': q_obj.test_case_2,
                'test_case_3': q_obj.test_case_3,
                'test_case_4': q_obj.test_case_4,
                'Course ID': q_obj.course_id,
                'time': getattr(q_obj, 'time', 0)
            }

            formatted_q = format_question_for_frontend(q_dict, None)
            if formatted_q:
                formatted_questions.append(formatted_q)

        if not formatted_questions:
            return error_response("Failed to format selected questions.", 500)

        # Calculate distribution statistics
        type_counts = {}
        topic_counts = {}
        for q in formatted_questions:
            q_type = q['type']
            if q_type not in type_counts:
                type_counts[q_type] = 0
            type_counts[q_type] += 1

            q_topic = q['category']
            if q_topic not in topic_counts:
                topic_counts[q_topic] = 0
            topic_counts[q_topic] += 1

        return jsonify({
            "questions": formatted_questions,
            "totalTime": 80 * 60,  # 80 minutes in seconds
            "typeDistribution": type_counts,
            "topicDistribution": topic_counts
        }), 200

    except Exception as e:
        return error_response(f"Error generating test: {str(e)}", 500)

@app.route('/api/execute-code', methods=['POST'])
def execute_code():
    """General endpoint for running and testing code."""
    try:
        data = request.json
        if not data:
            return error_response("No data provided", 400)

        code = data.get('code', '')
        question_id = data.get('questionId')
        language = data.get('language', 'python').lower()
        mode = data.get('mode', 'run')
        input_data = data.get('input', '')
        student_id = data.get('student_id')
        execution_id = data.get('execution_id')  # For continuing execution with input

        if not code or not code.strip():
            return error_response("Code cannot be empty", 400)

        if mode == 'submit' and question_id is None:
            return error_response("Question ID is required for submit mode", 400)

        # Check code for security issues
        sanity_check_error = basic_code_sanity_check(code)
        if sanity_check_error:
            return jsonify({
                "status": "error",
                "error": f"Code rejected: {sanity_check_error}",
                "phases": [{"name": "Preparation", "status": "failed", "message": sanity_check_error}]
            }), 400

        # Run mode: direct execution
        if mode == 'run':
            temp_dir = None
            phases = [
                {"name": "Preparation", "status": "running", "message": "Setting up execution environment."},
                {"name": "Execution", "status": "running", "message": "Executing code."},
            ]
            try:
                # If this is a continuation of execution (providing input)
                if execution_id:
                    # Retrieve the saved execution context
                    execution_dir = os.path.join(tempfile.gettempdir(), f"execution_{execution_id}")
                    
                    # If execution directory doesn't exist, create a new one instead of failing
                    if not os.path.exists(execution_dir):
                        # Generate a new execution ID and create a new directory
                        execution_id = f"{int(time.time())}_{random.randint(1000, 9999)}"
                        temp_dir = tempfile.mkdtemp(prefix=f"execution_{execution_id}_")
                        
                        # Save code to file for potential future input
                        code_file_path = os.path.join(temp_dir, "code_file.txt")
                        with open(code_file_path, 'w') as f:
                            f.write(f"{language}\n{code}")
                        
                        phases[0]["status"] = "success"
                        phases[0]["message"] = "Created new execution session."
                        
                        # Execute with the input data
                        execution_result = execute_student_code(code, language, input_data, temp_dir, 'run')
                    else:
                        temp_dir = execution_dir
                        phases[0]["status"] = "success"
                        phases[0]["message"] = "Continuing execution with provided input."
                        
                        # Read the saved code file
                        code_file_path = os.path.join(temp_dir, "code_file.txt")
                        if os.path.exists(code_file_path):
                            with open(code_file_path, 'r') as f:
                                saved_language = f.readline().strip()
                                if saved_language != language:
                                    language = saved_language  # Use the saved language
                        
                        # Execute with the new input
                        execution_result = execute_student_code(code, language, input_data, temp_dir, 'run')
                else:
                    # Start a new execution
                    execution_id = f"{int(time.time())}_{random.randint(1000, 9999)}"
                    temp_dir = tempfile.mkdtemp(prefix=f"execution_{execution_id}_")
                    
                    # Save code to file for potential future input
                    code_file_path = os.path.join(temp_dir, "code_file.txt")
                    with open(code_file_path, 'w') as f:
                        f.write(f"{language}\n{code}")
                    
                    phases[0]["status"] = "success"
                    execution_result = execute_student_code(code, language, input_data, temp_dir, 'run')
                
                output = execution_result.get('output', '')
                error = execution_result.get('error')
                
                # Check if the code is waiting for input
                awaiting_input = False
                
                # If there's an error that indicates EOF or waiting for input, mark as awaiting input
                if error and ('EOF' in error or 'end of file' in error.lower() or 'waiting for input' in error.lower()):
                    awaiting_input = True
                    error = None  # Clear the error since it's just waiting for input
                
                # If no error, check if code contains input patterns and output doesn't end with newline
                # which often indicates waiting for input
                if not error and not awaiting_input:
                    # Look for input patterns in the code
                    input_patterns = {
                        'python': ['input(', 'raw_input('],
                        'java': ['scanner', 'readline', 'readLine', 'System.in', 'Scanner'],
                        'cpp': ['cin', 'std::cin', 'getline', 'scanf'],
                        'c': ['scanf', 'gets', 'fgets', 'getchar']
                    }
                    
                    # Check if code contains input patterns
                    patterns = input_patterns.get(language, [])
                    has_input_pattern = any(pattern.lower() in code.lower() for pattern in patterns)
                    
                    # Check if output doesn't end with newline or ends with a prompt-like character
                    prompt_chars = [':', '>', '?', '$', '#']
                    ends_with_prompt = output and (not output.endswith('\n') or any(output.rstrip().endswith(c) for c in prompt_chars))
                    
                    # If there's output that looks like it's waiting for input
                    if has_input_pattern and (ends_with_prompt or not output):
                        awaiting_input = True
                
                phases[1]["status"] = "failed" if error else ("running" if awaiting_input else "success")
                phases[1]["message"] = "Execution failed." if error else ("Waiting for input..." if awaiting_input else "Execution completed successfully.")

                response = {
                    "status": "error" if error else ("awaiting_input" if awaiting_input else "success"),
                    "output": output,
                    "error": error,
                    "phases": phases,
                    "summary": "Execution failed." if error else ("Waiting for input..." if awaiting_input else "Execution finished."),
                    "execution_id": execution_id if awaiting_input else None
                }
                
                # If not awaiting input, clean up the temp directory
                if not awaiting_input:
                    if temp_dir and os.path.exists(temp_dir):
                        cleanup_temp_dir(temp_dir)
                
                return jsonify(response)
                
            except Exception as e:
                if temp_dir and os.path.exists(temp_dir):
                    cleanup_temp_dir(temp_dir)
                raise e

        # Submit mode: run against test cases
        elif mode == 'submit':
            result = get_test_case_results(code, question_id, language)

            # Save student activity if student_id is provided
            if student_id and question_id is not None:
                try:
                    with get_db_connection() as conn:
                        cursor = conn.cursor(dictionary=True)
                        cursor.execute(
                            "SELECT description, topic, question_type FROM questions WHERE id = %s",
                            (question_id,)
                        )
                        question_data = cursor.fetchone()

                        if question_data:
                            question_type = map_db_type_to_frontend(question_data.get('question_type', ''))
                            cursor.execute(
                                "SELECT id FROM students_reports WHERE student_id = %s AND problem_id = %s",
                                (student_id, question_id)
                            )
                            existing = cursor.fetchone()

                            if existing:
                                cursor.execute(
                                    """UPDATE students_reports
                                    SET solution = %s, solved = %s, question_type = %s, topic = %s
                                    WHERE id = %s""",
                                    (code, result.get('isCorrect', False), question_type, 
                                     question_data.get('topic', 'Unknown'), existing['id'])
                                )
                            else:
                                cursor.execute(
                                    """INSERT INTO students_reports
                                    (student_id, problem_id, problem_title, course, topic, question_type, solution, solved)
                                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s)""",
                                    (
                                        student_id,
                                        question_id,
                                        question_data.get("description", "Unknown")[:50],
                                        "CSCI 102",
                                        question_data.get("topic", "Unknown"),
                                        question_type,
                                        code,
                                        result.get('isCorrect', False)
                                    )
                                )
                            conn.commit()
                except Exception:
                    pass  # Continue even if report saving fails

            return jsonify(result)
        else:
            return error_response(f"Invalid mode: {mode}. Use 'run' or 'submit'.", 400)

    except Exception as e:
        error_phases = [
            {"name": "Execution", "status": "error", "message": f"Server error: {str(e)}"}
        ]
        return jsonify({
            "status": "error",
            "error": f"Server error: {str(e)}",
            "testResults": [],
            "summary": "Execution failed due to server error",
            "phases": error_phases
        }), 500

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

            # Get expected solution and parse it to extract the correct answer
            solution_text = question_data.get('solution', '').strip()
            
            # Parse the solution to extract the correct answer
            # Expected formats:
            # 1. "A) option1 | B) option2 | C) option3 | D) option4 answer:C"
            # 2. "A) option1 | B) option2 | answer:A"
            # 3. Just the letter "A" or "B", etc.
            
            def extract_correct_answer(solution):
                if not solution:
                    return ''
                
                # Strategy 1: Look for "answer:" pattern
                answer_match = re.search(r'answer:\s*([A-Za-z])', solution, re.IGNORECASE)
                if answer_match:
                    return answer_match.group(1).upper()
                
                # Strategy 2: Look for "correct:" pattern
                correct_match = re.search(r'correct:\s*([A-Za-z])', solution, re.IGNORECASE)
                if correct_match:
                    return correct_match.group(1).upper()
                
                # Strategy 3: If solution is just a single letter, use it
                if len(solution.strip()) == 1 and solution.strip().isalpha():
                    return solution.strip().upper()
                
                # Strategy 4: Look for the last single letter in the solution
                letters = re.findall(r'\b([A-Za-z])\b', solution)
                if letters:
                    return letters[-1].upper()
                
                # Fallback: return the whole solution for direct comparison
                return solution.strip()
            
            expected_answer = extract_correct_answer(solution_text)

            # Clean both answers for comparison (be more lenient with MCQ answers)
            # Clean user answer, but use original selected_answer for saving
            cleaned_user_answer_for_comp = clean_special_chars(selected_answer).strip().upper()
            cleaned_expected_answer = clean_special_chars(expected_answer).strip().upper()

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
                'comments': getattr(q, 'comments', ''),  # Include comments field from database
                'level': getattr(q, 'level', None),  # Include level field from database
                'time': getattr(q, 'time', 2),  # Include time field from database with default of 2
                'last_edit': getattr(q, 'last_edit', '')  # Include last_edit field from database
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
                question = %s, solution = %s, language = %s, time = %s
            WHERE id = %s
            """

            # Correctly map frontend fields to database columns based on question type
            question_description = data.get('question', '')  # This is the actual question text/prompt (goes to 'description')
            code_content = "" # This goes to the 'question' column in DB
            solution = data.get('solution', '')
            language = data.get('language', 'python').lower()
            time_value = data.get('time', 0)  # Get time value with default of 0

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
                time_value,  # Add time value parameter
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
                             question, solution, language, time)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
        """

        # Correctly map frontend fields to database columns based on question type
        question_description = data.get('question', '')  # This is the actual question text/prompt (goes to 'description')
        code_content = "" # This goes to the 'question' column in DB
        solution = data.get('solution', '')
        language = data.get('language', 'python').lower()
        time_value = data.get('time', 0)  # Get time value with default of 0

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
            language,
            time_value  # Add time value parameter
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
                    expected_output_val = tc.get('expected_output', tc.get('expected', ''))
                     # Format for storage (Input: ... → Output: ...)
                    formatted_tc_string = f"{input_val} → {expected_output_val}"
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

            # Use similarity-based comparison instead of exact matching
            # Set a strict similarity threshold (0.85 means 85% similarity required)
            similarity_threshold = 0.85
            
            # Calculate similarity and determine if answer is correct
            is_similar, similarity_score, comparison_details = is_similar_answer(
                user_answer, expected_solution, threshold=similarity_threshold
            )
            is_correct = is_similar

            # Clean both answers for display purposes
            cleaned_user_answer_for_comp = clean_special_chars(user_answer).lower()
            cleaned_expected_solution = clean_special_chars(expected_solution).lower()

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
                "comparison_details": comparison_details,
                "similarity_score": similarity_score,
                "similarity_threshold": similarity_threshold
            }

            # Prepare the response with similarity information
            if similarity_score == 1.0:
                message = "Your answer matches the solution exactly."
            elif is_correct:
                message = f"Your answer is similar enough to the solution (similarity: {similarity_score:.1%})."
            else:
                message = f"Your answer is not similar enough to the solution (similarity: {similarity_score:.1%}, threshold: {similarity_threshold:.1%})."
            
            result = {
                "status": "success", # Verification process completed successfully
                "isCorrect": is_correct,
                "summary": "Correct!" if is_correct else "Incorrect answer",
                "message": message,
                "testResults": [test_result], # Return as a list for consistency
                "phases": [
                    {"name": "Answer Verification", "status": "success", "message": "Answer checked with similarity analysis"}
                ],
                "similarity_info": {
                    "score": similarity_score,
                    "threshold": similarity_threshold,
                    "details": comparison_details
                }
            }

            return jsonify(result)

    except Exception as e:
        print(f"Error in check_trace_answer route: {e}")
        traceback.print_exc()
        return jsonify({
            "status": "error",
            "message": f"Server error: {str(e)}"
        }), 500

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
            SET status = %s, comments = %s, last_edit = %s
            WHERE id = %s
            """,
            (data['status'], data.get('comments', ''), data.get('last_edit', 'Unknown'), question_id)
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

@app.route('/api/admin/question/<int:question_id>/edit', methods=['OPTIONS'])
def options_question_edit(question_id):
    response = app.make_default_options_response()
    response.headers.add('Access-Control-Allow-Origin', '*')
    response.headers.add('Access-Control-Allow-Headers', 'Content-Type,Authorization')
    response.headers.add('Access-Control-Allow-Methods', 'PUT,OPTIONS')
    return response

@app.route('/api/admin/question/<int:question_id>/edit', methods=['PUT'])
def edit_question_field(question_id):
    """Update specific fields of a question during review"""
    try:
        # Parse the request data
        data = request.json
        
        if not data:
            return jsonify({"error": "No data provided"}), 400
        
        # Log what fields are being updated
        print(f"Updating question {question_id} with fields: {list(data.keys())}")
        
        # Connect to the database
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        
        # First, query to get the column names from the database
        try:
            cursor.execute("DESCRIBE questions")
            columns = [col['Field'] for col in cursor.fetchall()]
            print(f"Actual database columns: {columns}")
        except mysql.connector.Error as e:
            print(f"Error fetching table schema: {e}")
        
        # Map frontend field names to actual database column names
        # The mapping might need to be adjusted based on actual database schema
        field_mapping = {
            'question': 'question',         # Question text in frontend maps to question in DB
            'description': 'description',   # Description in frontend maps to description in DB
            'code': 'question',            # Code in frontend maps to question in DB
            'solution': 'solution',        # Direct mapping
            'topic': 'topic',              # Direct mapping
            'language': 'language',        # Direct mapping
            'time': 'time'                 # Time field direct mapping
        }
        
        # Check if the mapped columns actually exist in the database
        for frontend_field, db_field in list(field_mapping.items()):
            if db_field not in columns:
                print(f"Warning: Mapped field '{db_field}' for frontend field '{frontend_field}' doesn't exist in database")
                # Try to find a close match
                if frontend_field in columns:
                    print(f"Using frontend field name '{frontend_field}' directly as it exists in database")
                    field_mapping[frontend_field] = frontend_field
                elif frontend_field.lower() in [col.lower() for col in columns]:
                    matching_col = next(col for col in columns if col.lower() == frontend_field.lower())
                    print(f"Found case-insensitive match: '{matching_col}' for '{frontend_field}'")
                    field_mapping[frontend_field] = matching_col
        
        # Log the field mappings being applied
        if any(field in data for field in field_mapping):
            mapped_fields = {f: field_mapping[f] for f in data if f in field_mapping}
            print(f"Mapped fields: {mapped_fields}")
        
        # Handle test cases separately
        if 'test_cases' in data and isinstance(data['test_cases'], list):
            # Format test cases for storage in test_case_1 through test_case_4 columns
            test_cases_to_save = data['test_cases'][:4]  # Limit to 4 test cases
            
            # Prepare update values for test_case columns
            test_case_update_values = []
            for i in range(4):
                if i < len(test_cases_to_save):
                    tc = test_cases_to_save[i]
                    # Ensure input and expected_output or expected keys exist
                    input_val = tc.get('input', '')
                    # Check for both expected_output and expected (for compatibility)
                    expected_output_val = tc.get('expected_output', tc.get('expected', ''))
                    # Format for storage (Input: ... → Output: ...)
                    formatted_tc_string = f"{input_val} → {expected_output_val}"
                    test_case_update_values.append(formatted_tc_string)
                else:
                    # Use None for empty test case slots
                    test_case_update_values.append(None)
            
            try:
                # Check if test_case columns exist
                test_case_columns = [f'test_case_{i}' for i in range(1, 5)]
                missing_columns = [col for col in test_case_columns if col not in columns]
                
                if missing_columns:
                    print(f"Warning: Missing test case columns: {missing_columns}")
                    return jsonify({"error": f"Cannot update test cases. Missing database columns: {', '.join(missing_columns)}"}), 500
                
                # Update test case columns
                test_case_update_query = """
                UPDATE questions
                SET test_case_1 = %s, test_case_2 = %s, test_case_3 = %s, test_case_4 = %s
                WHERE id = %s
                """
                cursor.execute(test_case_update_query, (*test_case_update_values, question_id))
                conn.commit()
                print(f"Updated test cases for question {question_id}")
            except mysql.connector.Error as e:
                # Log the specific error for test cases
                print(f"Error updating test cases: {e}")
                return jsonify({"error": f"Database error updating test cases: {str(e)}"}), 500
        
        # Build the query dynamically based on what fields were provided
        update_fields = []
        params = []
        
        for frontend_field, db_field in field_mapping.items():
            if frontend_field in data and db_field in columns:  # Only include if column exists
                update_fields.append(f"{db_field} = %s")
                params.append(data[frontend_field])
        
        # Only proceed with field update if there are fields to update
        if update_fields:
            # Add the question_id to params
            params.append(question_id)
            
            # Build the query
            query = f"UPDATE questions SET {', '.join(update_fields)} WHERE id = %s"
            print(f"Executing query: {query} with params: {params}")
            
            try:
                # Execute the query
                cursor.execute(query, params)
                conn.commit()
                print(f"Updated fields for question {question_id}")
            except mysql.connector.Error as e:
                # Handle database errors explicitly
                error_msg = str(e)
                print(f"Database error: {error_msg}")
                
                # Check for specific error types
                if "Unknown column" in error_msg:
                    # Extract the column name from the error
                    import re
                    match = re.search(r"Unknown column '([^']+)'", error_msg)
                    bad_column = match.group(1) if match else "unknown"
                    
                    return jsonify({
                        "error": f"Database schema mismatch: The column '{bad_column}' doesn't exist in the database. Please check the field mappings."
                    }), 500
                
                return jsonify({"error": f"Database error: {error_msg}"}), 500
        
        # Check if any updates were made (either to fields or test cases)
        if cursor.rowcount == 0 and 'test_cases' not in data:
            # No rows affected, question might not exist or no changes were made
            cursor.close()
            conn.close()
            return jsonify({"error": "Question not found or no changes made"}), 404
        
        # Force reload questions after edit to update in-memory cache
        question_service.force_reload()
        
        # Fetch the updated question to return
        cursor.execute("SELECT * FROM questions WHERE id = %s", (question_id,))
        updated_question = cursor.fetchone()
        
        # Close the database connection
        cursor.close()
        conn.close()
        
        # Map the database question to frontend format
        if updated_question:
            # Get the test cases if any
            test_cases = []
            for i in range(1, 5):  # Check test_case_1 through test_case_4
                test_case_key = f'test_case_{i}'
                if test_case_value := updated_question.get(test_case_key):
                    parts = test_case_value.split('→')
                    if len(parts) >= 2:
                        test_case = {
                            'input': parts[0].replace('Input:', '').strip(),
                            'expected': parts[1].replace('Output:', '').strip(),
                            'expected_output': parts[1].replace('Output:', '').strip()
                        }
                        test_cases.append(test_case)
            
            updated_question['test_cases'] = test_cases
            
            # Map to frontend format
            frontend_type = map_db_type_to_frontend(updated_question.get('question_type', ''))
            frontend_question = format_question_for_frontend(updated_question, frontend_type)
            
            return jsonify({
                "message": "Question updated successfully", 
                "id": question_id,
                "question": frontend_question
            }), 200
        else:
            return jsonify({"message": "Question updated but could not fetch the updated data"}), 200
        
    except Exception as e:
        print(f"Error updating question fields: {e}")
        traceback.print_exc()
        return jsonify({"error": f"Server error: {str(e)}"}), 500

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
                output, error_msg = execute_student_code(solution, language, input_data, temp_dir, mode='submit')
                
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

@app.route('/api/admin/exams', methods=['GET'])
def get_exams():
    """Get all exams with question counts and details."""
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        
        # Fetch all exams
        cursor.execute("""
            SELECT e.*,
                COUNT(DISTINCT q.id) as question_count,
                SUM(q.time) as calculated_total_time
            FROM exams e
            LEFT JOIN questions q ON q.exam_id = e.exam_id
            GROUP BY e.exam_id
            ORDER BY e.exam_id DESC
        """)
        
        exams = cursor.fetchall()
        
        # Get additional details for each exam
        for exam in exams:
            # Ensure both time fields exist
            if 'actual_time' not in exam or exam['actual_time'] is None:
                exam['actual_time'] = exam.get('calculated_total_time', 0) or 0
                
            if 'estimated_time' not in exam or exam['estimated_time'] is None:
                exam['estimated_time'] = exam.get('total_time', 60)
                
            # Calculate time progress percentage
            if exam['estimated_time'] > 0:
                exam['time_usage_percentage'] = round((exam['actual_time'] / exam['estimated_time']) * 100, 1)
            else:
                exam['time_usage_percentage'] = 0
            
            # Get question types distribution
            cursor.execute("""
                SELECT question_type, COUNT(*) as count 
                FROM questions 
                WHERE exam_id = %s 
                GROUP BY question_type
            """, (exam['exam_id'],))
            type_distribution = cursor.fetchall()
            exam['type_distribution'] = type_distribution
            
            # Get topic distribution
            cursor.execute("""
                SELECT topic, COUNT(*) as count 
                FROM questions 
                WHERE exam_id = %s 
                GROUP BY topic
            """, (exam['exam_id'],))
            topic_distribution = cursor.fetchall()
            exam['topic_distribution'] = topic_distribution
        
        cursor.close()
        conn.close()
        
        return jsonify({
            "message": "Exams retrieved successfully",
            "exams": exams
        })
    except Exception as e:
        print(f"Error getting exams: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/admin/exams', methods=['POST'])
def create_exam():
    """Create a new exam."""
    try:
        data = request.json
        if not data:
            return jsonify({"error": "No data provided"}), 400
            
        # Validate required fields
        if 'exam_name' not in data:
            return jsonify({"error": "Exam name is required"}), 400
            
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        
        # Insert new exam with estimated_time and actual_time
        cursor.execute("""
            INSERT INTO exams (exam_name, description, total_time, estimated_time, actual_time)
            VALUES (%s, %s, %s, %s, %s)
        """, (
            data['exam_name'],
            data.get('exam_description', ''),
            data.get('total_time', 60),  # Kept for backward compatibility
            data.get('estimated_time', data.get('total_time', 60)),  # Use total_time if estimated_time not provided
            0  # Initialize actual_time to 0
        ))
        
        exam_id = cursor.lastrowid
        conn.commit()
        
        # Get the newly created exam
        cursor.execute("SELECT * FROM exams WHERE exam_id = %s", (exam_id,))
        new_exam = cursor.fetchone()
        
        cursor.close()
        conn.close()
        
        return jsonify({
            "message": "Exam created successfully",
            "exam": new_exam
        }), 201
    except Exception as e:
        print(f"Error creating exam: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/admin/exams/<int:exam_id>', methods=['GET'])
def get_exam(exam_id):
    """Get exam details including questions."""
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        
        # Get exam details
        cursor.execute("SELECT * FROM exams WHERE exam_id = %s", (exam_id,))
        exam = cursor.fetchone()
        
        if not exam:
            return jsonify({"error": "Exam not found"}), 404
            
        # Ensure time fields exist
        if 'actual_time' not in exam or exam['actual_time'] is None:
            # Calculate actual time from questions if not stored
            cursor.execute("""
                SELECT SUM(time) as total_question_time
                FROM questions
                WHERE exam_id = %s
            """, (exam_id,))
            time_result = cursor.fetchone()
            exam['actual_time'] = time_result['total_question_time'] if time_result['total_question_time'] else 0
            
        if 'estimated_time' not in exam or exam['estimated_time'] is None:
            exam['estimated_time'] = exam.get('total_time', 60)
            
        # Calculate time progress percentage
        if exam['estimated_time'] > 0:
            exam['time_usage_percentage'] = round((exam['actual_time'] / exam['estimated_time']) * 100, 1)
        else:
            exam['time_usage_percentage'] = 0
            
        # Get questions in this exam
        cursor.execute("""
            SELECT q.*, qv.question_type as type, qv.topic as category,
                   qv.description as question_text 
            FROM questions q
            LEFT JOIN questions qv ON q.id = qv.id 
            WHERE q.exam_id = %s
        """, (exam_id,))
        
        questions = cursor.fetchall()
        
        # Format questions for frontend
        formatted_questions = []
        for q in questions:
            # Map database fields to frontend expected format
            frontend_type = map_db_type_to_frontend(q.get('question_type', ''))
            
            # Extract test cases
            test_cases = []
            for i in range(1, 5):
                test_case_field = f'test_case_{i}'
                if test_case_value := q.get(test_case_field):
                    parts = test_case_value.split('→')
                    if len(parts) >= 2:
                        test_case = {
                            'input': parts[0].strip(),
                            'expected_output': parts[1].strip()
                        }
                        test_cases.append(test_case)
            
            question = {
                'id': q.get('id'),
                'type': frontend_type,
                'category': q.get('topic'),
                'topic': q.get('topic'),
                'question': q.get('description'),
                'solution': q.get('solution', ''),
                'language': q.get('language', 'python').lower(),
                'test_cases': test_cases,
                'time': q.get('time', 2)
            }
            
            formatted_questions.append(question)
        
        # Add questions to exam data
        exam['questions'] = formatted_questions
        
        # Get statistics
        cursor.execute("""
            SELECT 
                COUNT(*) as total_questions,
                SUM(time) as total_minutes,
                COUNT(DISTINCT topic) as topic_count,
                COUNT(DISTINCT question_type) as type_count
            FROM questions
            WHERE exam_id = %s
        """, (exam_id,))
        
        stats = cursor.fetchone()
        exam['stats'] = stats
        
        cursor.close()
        conn.close()
        
        return jsonify({
            "message": "Exam retrieved successfully",
            "exam": exam
        })
    except Exception as e:
        print(f"Error getting exam: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/admin/exams/<int:exam_id>', methods=['PUT'])
def update_exam(exam_id):
    """Update exam details."""
    try:
        data = request.json
        if not data:
            return jsonify({"error": "No data provided"}), 400
            
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        
        # Check if exam exists
        cursor.execute("SELECT * FROM exams WHERE exam_id = %s", (exam_id,))
        exam = cursor.fetchone()
        
        if not exam:
            return jsonify({"error": "Exam not found"}), 404
            
        # Update exam fields
        update_fields = []
        params = []
        
        if 'exam_name' in data:
            update_fields.append("exam_name = %s")
            params.append(data['exam_name'])
            
        if 'description' in data:
            update_fields.append("description = %s")
            params.append(data['description'])
            
        if 'total_time' in data:
            update_fields.append("total_time = %s")
            params.append(data['total_time'])
            
        # Add support for updating estimated_time
        if 'estimated_time' in data:
            update_fields.append("estimated_time = %s")
            params.append(data['estimated_time'])
            
            # Also update total_time for backward compatibility if not explicitly provided
            if 'total_time' not in data:
                update_fields.append("total_time = %s")
                params.append(data['estimated_time'])
            
        if not update_fields:
            return jsonify({"message": "No changes to update"}), 200
            
        # Add exam_id to params
        params.append(exam_id)
        
        # Build and execute update query
        query = f"UPDATE exams SET {', '.join(update_fields)} WHERE exam_id = %s"
        cursor.execute(query, params)
        
        conn.commit()
        
        # Get updated exam
        cursor.execute("SELECT * FROM exams WHERE exam_id = %s", (exam_id,))
        updated_exam = cursor.fetchone()
        
        cursor.close()
        conn.close()
        
        return jsonify({
            "message": "Exam updated successfully",
            "exam": updated_exam
        })
    except Exception as e:
        print(f"Error updating exam: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/admin/exams/<int:exam_id>', methods=['DELETE'])
def delete_exam(exam_id):
    """Delete an exam."""
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        
        # Check if exam exists
        cursor.execute("SELECT * FROM exams WHERE exam_id = %s", (exam_id,))
        exam = cursor.fetchone()
        
        if not exam:
            return jsonify({"error": "Exam not found"}), 404
            
        # Remove exam_id reference from questions
        cursor.execute("UPDATE questions SET exam_id = NULL WHERE exam_id = %s", (exam_id,))
        
        # Delete the exam
        cursor.execute("DELETE FROM exams WHERE exam_id = %s", (exam_id,))
        
        conn.commit()
        cursor.close()
        conn.close()
        
        return jsonify({
            "message": "Exam deleted successfully"
        })
    except Exception as e:
        print(f"Error deleting exam: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/admin/exams/<int:exam_id>/questions', methods=['POST'])
def add_question_to_exam(exam_id):
    """Add a question to an exam."""
    try:
        data = request.json
        if not data:
            return jsonify({"error": "No data provided"}), 400
            
        # Validate required fields
        if 'question_id' not in data:
            return jsonify({"error": "Question ID is required"}), 400
            
        question_id = data['question_id']
        
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        
        # Check if exam exists and get its estimated time
        cursor.execute("SELECT * FROM exams WHERE exam_id = %s", (exam_id,))
        exam = cursor.fetchone()
        
        if not exam:
            return jsonify({"error": "Exam not found"}), 404
            
        estimated_time = exam.get('estimated_time', exam.get('total_time', 60))
        current_actual_time = exam.get('actual_time', 0)
            
        # Check if question exists and get its time
        cursor.execute("SELECT * FROM questions WHERE id = %s", (question_id,))
        question = cursor.fetchone()
        
        if not question:
            return jsonify({"error": "Question not found"}), 404
        
        question_time = question.get('time', 2)  # Default to 2 minutes if not specified
        
        # Check if adding this question would exceed the estimated time
        new_total_time = current_actual_time + question_time
        
        if new_total_time > estimated_time:
            return jsonify({
                "error": "Adding this question would exceed the exam's estimated time limit",
                "currentTime": current_actual_time,
                "questionTime": question_time,
                "estimatedTime": estimated_time,
                "exceedBy": new_total_time - estimated_time
            }), 400
            
        # Update question to associate with exam
        cursor.execute("UPDATE questions SET exam_id = %s WHERE id = %s", (exam_id, question_id))
        
        # Update the exam's actual_time
        cursor.execute("UPDATE exams SET actual_time = %s WHERE exam_id = %s", (new_total_time, exam_id))
        
        conn.commit()
        
        # Get updated question with exam id
        cursor.execute("SELECT * FROM questions WHERE id = %s", (question_id,))
        updated_question = cursor.fetchone()
        
        # Get updated exam with new actual_time
        cursor.execute("SELECT * FROM exams WHERE exam_id = %s", (exam_id,))
        updated_exam = cursor.fetchone()
        
        cursor.close()
        conn.close()
        
        return jsonify({
            "message": "Question added to exam successfully",
            "question": updated_question,
            "exam": {
                "exam_id": updated_exam.get('exam_id'),
                "actual_time": updated_exam.get('actual_time'),
                "estimated_time": updated_exam.get('estimated_time', updated_exam.get('total_time'))
            }
        })
    except Exception as e:
        print(f"Error adding question to exam: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/admin/exams/<int:exam_id>/questions/<int:question_id>', methods=['DELETE'])
def remove_question_from_exam(exam_id, question_id):
    """Remove a question from an exam."""
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        
        # Check if exam exists
        cursor.execute("SELECT * FROM exams WHERE exam_id = %s", (exam_id,))
        exam = cursor.fetchone()
        
        if not exam:
            return jsonify({"error": "Exam not found"}), 404
            
        # Check if question exists and belongs to this exam
        cursor.execute("SELECT * FROM questions WHERE id = %s AND exam_id = %s", (question_id, exam_id))
        question = cursor.fetchone()
        
        if not question:
            return jsonify({"error": "Question not found in this exam"}), 404
            
        # Get question time to subtract from actual_time
        question_time = question.get('time', 0)
        current_actual_time = exam.get('actual_time', 0)
        
        # Calculate new actual time (prevent negative values)
        new_actual_time = max(0, current_actual_time - question_time)
        
        # Remove question from exam
        cursor.execute("UPDATE questions SET exam_id = NULL WHERE id = %s", (question_id,))
        
        # Update the exam's actual_time
        cursor.execute("UPDATE exams SET actual_time = %s WHERE exam_id = %s", (new_actual_time, exam_id))
        
        conn.commit()
        
        # Get updated exam with new actual_time
        cursor.execute("SELECT * FROM exams WHERE exam_id = %s", (exam_id,))
        updated_exam = cursor.fetchone()
        
        cursor.close()
        conn.close()
        
        return jsonify({
            "message": "Question removed from exam successfully",
            "exam": {
                "exam_id": updated_exam.get('exam_id'),
                "actual_time": updated_exam.get('actual_time'),
                "estimated_time": updated_exam.get('estimated_time', updated_exam.get('total_time'))
            }
        })
    except Exception as e:
        print(f"Error removing question from exam: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/admin/exams/<int:exam_id>/generate-test', methods=['GET'])
def generate_exam_test(exam_id):
    """Generate a test from questions in a specific exam."""
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        
        # Check if exam exists
        cursor.execute("SELECT * FROM exams WHERE exam_id = %s", (exam_id,))
        exam = cursor.fetchone()
        
        if not exam:
            return jsonify({"error": "Exam not found"}), 404
            
        # Get all questions in this exam
        cursor.execute("SELECT * FROM questions WHERE exam_id = %s", (exam_id,))
        exam_questions = cursor.fetchall()
        
        if not exam_questions:
            return jsonify({
                "message": "No questions found in this exam",
                "error": "Exam is empty"
            }), 404
            
        # Format questions for frontend
        formatted_questions = []
        total_question_time = 0  # To track actual time from questions
        
        for q in exam_questions:
            # Map database fields to frontend expected format
            frontend_type = map_db_type_to_frontend(q.get('question_type', ''))
            question_time = q.get('time', 2)  # Default to 2 minutes if not specified
            total_question_time += question_time
            
            # Extract test cases
            test_cases = []
            for i in range(1, 5):
                test_case_field = f'test_case_{i}'
                if test_case_value := q.get(test_case_field):
                    parts = test_case_value.split('→')
                    if len(parts) >= 2:
                        test_case = {
                            'input': parts[0].strip(),
                            'expected_output': parts[1].strip()
                        }
                        test_cases.append(test_case)
            
            question = {
                'id': q.get('id'),
                'type': frontend_type,
                'category': q.get('topic'),
                'topic': q.get('topic'),
                'question': q.get('description'),
                'solution': q.get('solution', ''),
                'language': q.get('language', 'python').lower(),
                'test_cases': test_cases,
                'time': question_time
            }
            
            # Add type-specific fields based on question type
            if frontend_type == 'complete-code':
                question['completeCodeTask'] = q.get('question')
                question['completeCodeSolution'] = q.get('solution', '')
            elif frontend_type == 'trace':
                question['traceFindOutputTask'] = q.get('question')
                question['traceFindOutputSolution'] = q.get('solution', '')
            elif frontend_type == 'debug':
                question['debugCorrectTask'] = q.get('question')
                question['debugCorrectSolution'] = q.get('solution', '')
            elif frontend_type == 'mcq':
                question['answer'] = q.get('solution', '')
            
            formatted_questions.append(question)
        
        # Ensure time fields exist in exam
        estimated_time = exam.get('estimated_time', exam.get('total_time', 60))
        actual_time = exam.get('actual_time', total_question_time)
        
        # Calculate time usage percentage
        time_usage_percentage = 0
        if estimated_time > 0:
            time_usage_percentage = round((actual_time / estimated_time) * 100, 1)
        
        # Calculate total time in seconds for the frontend (for countdown timer)
        total_time_seconds = estimated_time * 60
        
        # Get type and topic distribution for the exam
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
        
        cursor.close()
        conn.close()
        
        return jsonify({
            "questions": formatted_questions,
            "totalTime": total_time_seconds,
            "estimatedTime": estimated_time,  # In minutes
            "actualTime": actual_time,        # In minutes
            "timeUsagePercentage": time_usage_percentage,
            "typeDistribution": type_counts,
            "topicDistribution": topic_counts,
            "examName": exam.get('exam_name'),
            "examDescription": exam.get('description', '')
        })
    except Exception as e:
        print(f"Error generating exam test: {e}")
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, port=5001, host='127.0.0.1')

