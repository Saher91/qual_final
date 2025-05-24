import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Award, CheckCircle, Clock, Star, BookOpen, Trophy, ArrowRight } from 'lucide-react';
import DemoExam from '../components/DemoExam';
import PaymentModal from '../components/PaymentModal';

const certifications = [
  {
    title: 'Python Professional Certification',
    level: 'Advanced',
    duration: '3 hours',
    questions: 120,
    price: 4000,
    topics: [
      'Python Core Concepts',
      'Object-Oriented Programming',
      'Data Structures & Algorithms',
      'Web Development with Django/Flask',
      'Database Integration',
      'Testing and Debugging'
    ]
  },
  {
    title: 'Python Data Science Certification',
    level: 'Intermediate',
    duration: '2.5 hours',
    questions: 100,
    price: 4000,
    topics: [
      'Data Analysis with Pandas',
      'Data Visualization',
      'Machine Learning Basics',
      'Statistical Analysis',
      'NumPy and SciPy',
      'Real-world Projects'
    ]
  },
  {
    title: 'Full Stack JavaScript Certification',
    level: 'Advanced',
    duration: '3 hours',
    questions: 130,
    price: 4500,
    topics: [
      'Modern JavaScript',
      'React & Redux',
      'Node.js & Express',
      'Database Design',
      'API Development',
      'Security & Authentication'
    ]
  },
  {
    title: 'Java Enterprise Developer Certification',
    level: 'Advanced',
    duration: '3.5 hours',
    questions: 140,
    price: 5000,
    topics: [
      'Spring Framework',
      'Hibernate ORM',
      'Microservices',
      'Enterprise Patterns',
      'Security',
      'Performance Optimization'
    ]
  }
];

const Certificates = () => {
  const [showDemoExam, setShowDemoExam] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedCert, setSelectedCert] = useState<{title: string; price: number} | null>(null);

  const handleGetCertified = (cert: { title: string; price: number }) => {
    setSelectedCert(cert);
    setShowPaymentModal(true);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="container mx-auto px-4 py-12">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">
            Professional Certifications
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mb-8">
            Validate your skills with industry-recognized certifications
          </p>
          <button
            onClick={() => setShowDemoExam(true)}
            className="bg-purple-600 text-white px-6 py-3 rounded-lg hover:bg-purple-700 transition-colors inline-flex items-center"
          >
            <BookOpen className="w-5 h-5 mr-2" />
            Try Demo Exam
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-8">
          {certifications.map((cert, index) => (
            <motion.div
              key={cert.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6"
            >
              <div className="flex items-center mb-4">
                <Award className="w-8 h-8 text-blue-500 mr-3" />
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white">{cert.title}</h2>
              </div>
              <div className="space-y-4">
                <div className="flex items-center">
                  <Star className="w-5 h-5 text-yellow-500 mr-2" />
                  <span className="text-gray-600 dark:text-gray-300">Level: {cert.level}</span>
                </div>
                <div className="flex items-center">
                  <Clock className="w-5 h-5 text-gray-500 mr-2" />
                  <span className="text-gray-600 dark:text-gray-300">Duration: {cert.duration}</span>
                </div>
                <div className="flex items-center">
                  <CheckCircle className="w-5 h-5 text-green-500 mr-2" />
                  <span className="text-gray-600 dark:text-gray-300">Questions: {cert.questions}</span>
                </div>
                <div>
                  <div className="flex items-center mb-2">
                    <BookOpen className="w-5 h-5 text-purple-500 mr-2" />
                    <span className="text-gray-700 dark:text-gray-200 font-medium">Topics Covered:</span>
                  </div>
                  <ul className="list-disc list-inside space-y-1 text-gray-600 dark:text-gray-300 ml-7">
                    {cert.topics.map((topic) => (
                      <li key={topic}>{topic}</li>
                    ))}
                  </ul>
                </div>
                <div className="flex items-center justify-between mt-6">
                  <span className="text-2xl font-bold text-gray-900 dark:text-white">EGP {cert.price}</span>
                  <button
                    onClick={() => handleGetCertified(cert)}
                    className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <Trophy className="w-5 h-5 mr-2" />
                    Get Certified
                    <ArrowRight className="w-5 h-5 ml-2" />
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
      {showDemoExam && (
        <DemoExam onClose={() => setShowDemoExam(false)} />
      )}
      {showPaymentModal && selectedCert && (
        <PaymentModal
          isOpen={showPaymentModal}
          onClose={() => {
            setShowPaymentModal(false);
            setSelectedCert(null);
          }}
          certificationTitle={selectedCert.title}
          price={selectedCert.price}
        />
      )}
    </div>
  );
};

export default Certificates;