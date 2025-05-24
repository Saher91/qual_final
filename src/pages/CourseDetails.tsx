import React from 'react';
import { useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Star, Clock, Users, Award, Play, Download } from 'lucide-react';
import { courses } from '../data/courses';

const CourseDetails = () => {
  const { id } = useParams();
  const course = courses.find(c => c.id === parseInt(id as string));

  if (!course) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">Course Not Found</h1>
          <p className="text-gray-600 dark:text-gray-400">The course you're looking for doesn't exist.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white dark:bg-gray-800 rounded-xl shadow-lg overflow-hidden"
            >
              <img src={course.image} alt={course.title} className="w-full h-64 object-cover" />
              <div className="p-6">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">{course.title}</h1>
                <div className="flex items-center mb-4">
                  <div className="flex items-center">
                    <Star className="h-5 w-5 text-yellow-400" />
                    <span className="ml-1 text-gray-600 dark:text-gray-400">{course.rating}</span>
                  </div>
                  <span className="mx-2 text-gray-400">•</span>
                  <span className="text-gray-600 dark:text-gray-400">{course.reviews} reviews</span>
                  <span className="mx-2 text-gray-400">•</span>
                  <span className="text-gray-600 dark:text-gray-400">{course.students.toLocaleString()} students</span>
                </div>
                <p className="text-gray-600 dark:text-gray-400 mb-6">{course.description}</p>
                
                <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
                  <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">What you'll learn</h2>
                  <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {course.topics.map((topic, index) => (
                      <li key={index} className="flex items-start">
                        <Award className="h-5 w-5 text-purple-600 dark:text-purple-400 mr-2 mt-1" />
                        <span className="text-gray-600 dark:text-gray-400">{topic}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="border-t border-gray-200 dark:border-gray-700 pt-6 mt-6">
                  <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">Requirements</h2>
                  <ul className="space-y-2">
                    {course.requirements.map((req, index) => (
                      <li key={index} className="flex items-start">
                        <span className="h-6 w-6 rounded-full bg-purple-100 dark:bg-purple-900 text-purple-600 dark:text-purple-400 flex items-center justify-center mr-2">
                          {index + 1}
                        </span>
                        <span className="text-gray-600 dark:text-gray-400">{req}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 sticky top-24"
            >
              <div className="flex items-center justify-between mb-6">
                <div className="text-3xl font-bold text-gray-900 dark:text-white">
                  {course.isFree ? (
                    <span className="text-green-600 dark:text-green-400">Free</span>
                  ) : (
                    `EGP ${course.price.toLocaleString()}`
                  )}
                </div>
                {course.isFree && (
                  <span className="bg-green-100 text-green-800 text-xs font-medium px-2.5 py-0.5 rounded-full dark:bg-green-900 dark:text-green-300">
                    Free Course
                  </span>
                )}
              </div>
              <button className="w-full bg-purple-600 text-white py-3 px-6 rounded-lg hover:bg-purple-700 transition-colors mb-4">
                {course.isFree ? 'Enroll Now - Free' : 'Enroll Now'}
              </button>
              <button className="w-full border-2 border-purple-600 text-purple-600 dark:text-purple-400 py-3 px-6 rounded-lg hover:bg-purple-50 dark:hover:bg-purple-900/20 transition-colors">
                Try Free Preview
              </button>

              <div className="mt-6 space-y-4">
                <div className="flex items-center text-gray-600 dark:text-gray-400">
                  <Clock className="h-5 w-5 mr-2" />
                  <span>{course.duration} of content</span>
                </div>
                <div className="flex items-center text-gray-600 dark:text-gray-400">
                  <Play className="h-5 w-5 mr-2" />
                  <span>24/7 Lifetime access</span>
                </div>
                <div className="flex items-center text-gray-600 dark:text-gray-400">
                  <Download className="h-5 w-5 mr-2" />
                  <span>Downloadable resources</span>
                </div>
                <div className="flex items-center text-gray-600 dark:text-gray-400">
                  <Award className="h-5 w-5 mr-2" />
                  <span>Certificate of completion</span>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CourseDetails;