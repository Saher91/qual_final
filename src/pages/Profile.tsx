import React from 'react';
import { motion } from 'framer-motion';
import { User, Mail, Phone, MapPin, Calendar, BookOpen, Award, Clock } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const Profile = () => {
  const { user } = useAuth();

  const stats = [
    { icon: <BookOpen />, label: 'Courses Enrolled', value: '12' },
    { icon: <Award />, label: 'Certificates', value: '5' },
    { icon: <Clock />, label: 'Hours Learned', value: '156' }
  ];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg overflow-hidden">
          {/* Cover Image */}
          <div className="h-48 bg-gradient-to-r from-purple-600 to-indigo-600"></div>
          
          {/* Profile Info */}
          <div className="relative px-6 py-8">
            <div className="absolute -top-16 left-6">
              <div className="w-32 h-32 rounded-full bg-white dark:bg-gray-700 p-2">
                <div className="w-full h-full rounded-full bg-purple-100 dark:bg-purple-900 flex items-center justify-center">
                  <User className="h-16 w-16 text-purple-600 dark:text-purple-400" />
                </div>
              </div>
            </div>

            <div className="ml-36">
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{user?.name}</h1>
              <p className="text-gray-600 dark:text-gray-400">Software Developer</p>
            </div>
          </div>

          {/* Stats */}
          <div className="border-t border-gray-200 dark:border-gray-700">
            <div className="grid grid-cols-3 divide-x divide-gray-200 dark:divide-gray-700">
              {stats.map((stat, index) => (
                <div key={index} className="p-6 text-center">
                  <div className="flex justify-center text-purple-600 dark:text-purple-400 mb-2">
                    {stat.icon}
                  </div>
                  <div className="text-2xl font-bold text-gray-900 dark:text-white mb-1">
                    {stat.value}
                  </div>
                  <div className="text-sm text-gray-600 dark:text-gray-400">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Contact Information */}
          <div className="p-6 border-t border-gray-200 dark:border-gray-700">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
              Contact Information
            </h2>
            <div className="space-y-4">
              <div className="flex items-center">
                <Mail className="h-5 w-5 text-gray-400 mr-3" />
                <span className="text-gray-600 dark:text-gray-400">{user?.email}</span>
              </div>
              <div className="flex items-center">
                <Phone className="h-5 w-5 text-gray-400 mr-3" />
                <span className="text-gray-600 dark:text-gray-400">+1 (555) 123-4567</span>
              </div>
              <div className="flex items-center">
                <MapPin className="h-5 w-5 text-gray-400 mr-3" />
                <span className="text-gray-600 dark:text-gray-400">San Francisco, CA</span>
              </div>
              <div className="flex items-center">
                <Calendar className="h-5 w-5 text-gray-400 mr-3" />
                <span className="text-gray-600 dark:text-gray-400">Joined January 2024</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;