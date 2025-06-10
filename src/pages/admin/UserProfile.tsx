import React, { useState, useEffect } from 'react';
import { User, Mail, Save, RefreshCw, Camera, X } from 'lucide-react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import AdminLayout from '../../components/AdminLayout';

const UserProfile = () => {
  const { user } = useAuth();
  const [isEditMode, setIsEditMode] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [profileData, setProfileData] = useState({
    full_name: '',
    email: '',
    avatar_url: '',
    role: '',
    bio: '',
    title: '',
    department: ''
  });

  // Load user data when component mounts
  useEffect(() => {
    if (user) {
      setProfileData({
        full_name: user.full_name || '',
        email: user.email || '',
        avatar_url: user.avatar_url || '',
        role: user.role || 'admin',
        bio: user.bio || '',
        title: user.title || '',
        department: user.department || ''
      });
    }
  }, [user]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setProfileData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSaveProfile = async () => {
    setIsLoading(true);
    
    try {
      // In a real application, you would send this data to your backend API
      // const response = await fetch('http://localhost:5001/api/user/profile/update', {
      //   method: 'PUT',
      //   headers: {
      //     'Content-Type': 'application/json',
      //     'Authorization': `Bearer ${localStorage.getItem('token')}`
      //   },
      //   body: JSON.stringify(profileData)
      // });
      
      // For now, let's just simulate a successful update
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Update local storage with the new user data to persist changes
      const updatedUser = {
        ...user,
        ...profileData
      };
      
      localStorage.setItem('user', JSON.stringify(updatedUser));
      
      toast.success('Profile updated successfully!');
      setIsEditMode(false);
    } catch (error) {
      console.error('Failed to update profile:', error);
      toast.error('Failed to update profile. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n.charAt(0))
      .join('')
      .toUpperCase();
  };

  return (
    <AdminLayout>
      <div className="max-w-4xl mx-auto">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden">
          {/* Header */}
          <div className="relative h-32 bg-gradient-to-r from-blue-500 to-purple-600">
            <div className="absolute -bottom-12 left-6">
              <div className="relative">
                {profileData.avatar_url ? (
                  <img 
                    src={profileData.avatar_url}
                    alt={profileData.full_name}
                    className="w-24 h-24 rounded-full border-4 border-white dark:border-gray-800 object-cover"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-full bg-blue-700 flex items-center justify-center text-xl font-bold text-white border-4 border-white dark:border-gray-800">
                    {getInitials(profileData.full_name)}
                  </div>
                )}
                {isEditMode && (
                  <button
                    className="absolute bottom-0 right-0 bg-blue-600 text-white p-1.5 rounded-full hover:bg-blue-700"
                    title="Change profile picture"
                  >
                    <Camera className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="pt-16 px-6 pb-6">
            {/* Profile Actions */}
            <div className="flex justify-end mb-4">
              {isEditMode ? (
                <div className="flex space-x-2">
                  <button
                    onClick={() => setIsEditMode(false)}
                    className="flex items-center px-3 py-1.5 text-sm font-medium text-gray-600 bg-gray-100 rounded-md hover:bg-gray-200 dark:text-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600"
                  >
                    <X className="h-4 w-4 mr-1" />
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveProfile}
                    disabled={isLoading}
                    className="flex items-center px-3 py-1.5 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-70"
                  >
                    {isLoading ? (
                      <RefreshCw className="h-4 w-4 mr-1 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4 mr-1" />
                    )}
                    {isLoading ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setIsEditMode(true)}
                  className="flex items-center px-3 py-1.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 dark:text-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600"
                >
                  Edit Profile
                </button>
              )}
            </div>

            {/* Basic Info */}
            <div className="mb-6">
              <div className="mb-4">
                <h1 className="text-xl font-bold text-gray-900 dark:text-white">
                  {isEditMode ? (
                    <input
                      type="text"
                      name="full_name"
                      value={profileData.full_name}
                      onChange={handleChange}
                      className="w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md text-gray-900 dark:text-white"
                      placeholder="Your Name"
                    />
                  ) : profileData.full_name}
                </h1>
                <div className="flex items-center mt-1 text-gray-500 dark:text-gray-400 text-sm">
                  <Mail className="h-4 w-4 mr-1" />
                  {isEditMode ? (
                    <input
                      type="email"
                      name="email"
                      value={profileData.email}
                      onChange={handleChange}
                      className="w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md text-gray-900 dark:text-white"
                      placeholder="email@example.com"
                    />
                  ) : profileData.email}
                </div>
              </div>

              <div className="flex flex-wrap mb-4 gap-2">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                  {profileData.role}
                </span>
                {profileData.department && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200">
                    {profileData.department}
                  </span>
                )}
                {profileData.title && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                    {profileData.title}
                  </span>
                )}
              </div>
            </div>

            {/* Additional Information */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 mb-2">Title</h3>
                {isEditMode ? (
                  <input
                    type="text"
                    name="title"
                    value={profileData.title}
                    onChange={handleChange}
                    className="w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md text-gray-900 dark:text-white"
                    placeholder="e.g., Professor, Instructor"
                  />
                ) : (
                  <p className="text-gray-900 dark:text-white">{profileData.title || 'Not specified'}</p>
                )}
              </div>

              <div>
                <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 mb-2">Department</h3>
                {isEditMode ? (
                  <input
                    type="text"
                    name="department"
                    value={profileData.department}
                    onChange={handleChange}
                    className="w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md text-gray-900 dark:text-white"
                    placeholder="e.g., Computer Science"
                  />
                ) : (
                  <p className="text-gray-900 dark:text-white">{profileData.department || 'Not specified'}</p>
                )}
              </div>
            </div>

            {/* Bio */}
            <div className="mt-6">
              <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 mb-2">Bio</h3>
              {isEditMode ? (
                <textarea
                  name="bio"
                  value={profileData.bio}
                  onChange={handleChange}
                  className="w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md text-gray-900 dark:text-white"
                  placeholder="Tell us about yourself"
                  rows={4}
                />
              ) : (
                <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                  {profileData.bio || 'No bio information available.'}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Activity Summary Card */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow mt-6 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Recent Activity</h2>
          
          <div className="space-y-4">
            <p className="text-gray-700 dark:text-gray-300">
              Activity tracking will be implemented in a future update.
            </p>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};

export default UserProfile; 