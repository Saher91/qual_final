import random
from typing import List, Dict, Optional
import sys
import os

# Add parent directory to path to import from config
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from .QuestionService import QuestionService, Question
from config.exam_config import (
    QUESTION_DISTRIBUTION,
    TOPIC_DISTRIBUTION,
    QUESTIONS_PER_EXAM,
    TOPIC_ORDER
)

class ExamGenerator:
    def __init__(self, db_path: Optional[str] = None):
        # We don't need db_path anymore, but keep for backward compatibility
        self.question_service = QuestionService()
        self.loaded_questions = False
        self.db_status = self.question_service.get_database_status()

    def ensure_questions_loaded(self):
        """Ensure questions are loaded before generating exam."""
        if not self.loaded_questions:
            self.question_service.load_questions()
            self.loaded_questions = True
            self.db_status = self.question_service.get_database_status()
        
        # Check if database actually has questions
        if not self.db_status.get("database_exists", False):
            print("Warning: Database does not exist. Please run init_database.py first.")
            return False
            
        if not self.db_status.get("database_connected", False):
            print("Warning: Could not connect to database.")
            return False
            
        if self.db_status.get("total_questions_in_db", 0) == 0:
            print("Warning: Database contains no questions.")
            return False
            
        return True

    def generate_exam(self, course_id: str = "CSCI 102") -> List[Question]:
        """
        Generate an exam with the configured distribution of questions.
        
        Args:
            course_id: The course ID to generate questions for (default: "CSCI 102")
            
        Returns:
            A list of selected questions for the exam
        """
        if not self.ensure_questions_loaded():
            return []
            
        # First get all questions for the specified course
        course_questions = self.question_service.get_questions_by_course(course_id)
        if not course_questions:
            print(f"No questions found for course {course_id}")
            return []
            
        selected_questions = []
        
        # Get unique topics in the course
        course_topics = set(q.topic for q in course_questions)
        
        # First, select questions by type according to the distribution
        for question_type, count in QUESTION_DISTRIBUTION.items():
            # Filter questions by type
            type_questions = [q for q in course_questions if q.question_type == question_type]
            
            if not type_questions:
                print(f"Warning: No questions found for type {question_type}")
                continue
                
            # Distribute count across available topics according to TOPIC_DISTRIBUTION
            # but only for topics that actually have questions
            valid_topics = [topic for topic in TOPIC_ORDER if topic in course_topics]
            
            # Adjust distribution to only include valid topics
            valid_distribution = {}
            total_percentage = 0
            for topic in valid_topics:
                if topic in TOPIC_DISTRIBUTION:
                    valid_distribution[topic] = TOPIC_DISTRIBUTION[topic]
                    total_percentage += TOPIC_DISTRIBUTION[topic]
            
            # Normalize if needed
            if total_percentage > 0:
                for topic in valid_distribution:
                    valid_distribution[topic] /= total_percentage
            
            # Select questions for each topic
            remaining_count = count
            for topic in valid_topics:
                if topic not in valid_distribution:
                    continue
                    
                # Calculate how many questions to take from this topic
                topic_count = int(count * valid_distribution[topic])
                if topic_count == 0 and remaining_count > 0:
                    topic_count = 1
                
                # Don't take more than what's left
                topic_count = min(topic_count, remaining_count)
                
                # Get questions of this type and topic
                topic_type_questions = [q for q in type_questions if q.topic == topic]
                
                if topic_type_questions:
                    # Select randomly, but don't take more than available
                    selected = random.sample(
                        topic_type_questions,
                        min(topic_count, len(topic_type_questions))
                    )
                    selected_questions.extend(selected)
                    remaining_count -= len(selected)
            
            # If we still have remaining count, take from any topic
            if remaining_count > 0:
                # Exclude already selected questions
                available = [q for q in type_questions if q not in selected_questions]
                if available:
                    additional = random.sample(
                        available,
                        min(remaining_count, len(available))
                    )
                    selected_questions.extend(additional)

        # If we don't have enough questions, fill with random ones from the course
        if len(selected_questions) < QUESTIONS_PER_EXAM:
            remaining = QUESTIONS_PER_EXAM - len(selected_questions)
            available = [q for q in course_questions if q not in selected_questions]
            
            if available:
                additional = random.sample(available, min(remaining, len(available)))
                selected_questions.extend(additional)

        # Shuffle and limit to desired number
        random.shuffle(selected_questions)
        return selected_questions[:QUESTIONS_PER_EXAM]

    def get_topic_statistics(self, course_id: str = "CSCI 102") -> Dict[str, Dict[str, int]]:
        """Get statistics about available questions per topic and type."""
        if not self.ensure_questions_loaded():
            return {}
            
        # Get all questions for the specified course
        course_questions = self.question_service.get_questions_by_course(course_id)
        
        stats = {}
        
        # Group questions by topic
        for topic in TOPIC_ORDER:
            topic_questions = [q for q in course_questions if q.topic == topic]
            
            if not topic_questions:
                continue
                
            stats[topic] = {
                'total': len(topic_questions),
                'by_type': {}
            }
            
            # Count by question type
            for question_type in QUESTION_DISTRIBUTION.keys():
                type_count = len([q for q in topic_questions if q.question_type == question_type])
                stats[topic]['by_type'][question_type] = type_count
        
        return stats

    def validate_exam_generation(self, course_id: str = "CSCI 102") -> bool:
        """Validate that we have enough questions to generate a valid exam."""
        if not self.ensure_questions_loaded():
            return False
            
        # Get statistics for the specified course
        stats = self.get_topic_statistics(course_id)
        
        if not stats:
            return False
            
        # Calculate total questions available
        total_questions = sum(topic_stats['total'] for topic_stats in stats.values())
        
        if total_questions < QUESTIONS_PER_EXAM:
            print(f"Not enough questions available for course {course_id}. " 
                 f"Need {QUESTIONS_PER_EXAM}, but only have {total_questions}.")
            return False

        # Check if we have enough questions of each type
        for question_type, required_count in QUESTION_DISTRIBUTION.items():
            # Count questions of this type across all topics
            available_count = sum(
                topic_stats['by_type'].get(question_type, 0) 
                for topic_stats in stats.values()
            )
            
            if available_count < required_count:
                print(f"Not enough questions of type {question_type}. "
                     f"Need {required_count}, but only have {available_count}.")
                return False

        return True
        
    def get_database_status(self) -> Dict:
        """Get the status of the database."""
        return self.question_service.get_database_status() 