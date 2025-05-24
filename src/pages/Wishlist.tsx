import React from 'react';
import { motion } from 'framer-motion';
import { Heart, Star, Clock, Users, Trash2, ShoppingCart } from 'lucide-react';
import { Link } from 'react-router-dom';

const Wishlist = () => {
  const wishlistItems = [
    {
      id: 1,
      title: 'Advanced Machine Learning',
      instructor: 'Dr. Sarah Johnson',
      price: 99.99,
      rating: 4.8,
      students: 12500,
      image: 'https://images.unsplash.com/photo-1555949963-aa79dcee981c?auto=format&fit=crop&q=80&w=300',
      category: 'Data Science'
    },
    {
      id: 2,
      title: 'Full Stack Web Development',
      instructor: 'Michael Chen',
      price: 89.99,
      rating: 4.9,
      students: 15700,
      image: 'https://images.unsplash.com/photo-1547658719-da2b51169166?auto=format&fit=crop&q=80&w=300',
      category: 'Web Development'
    }
  ];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center">
            <Heart className="h-8 w-8 text-purple-600 mr-3" />
            My Wishlist
          </h1>
          <span className="text-gray-600 dark:text-gray-400">
            {wishlistItems.length} courses
          </span>
        </div>

        <div className="space-y-6">
          {wishlistItems.map((item) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white dark:bg-gray-800 rounded-xl shadow-lg overflow-hidden"
            >
              <div className="flex">
                <div className="w-48 h-48">
                  <img
                    src={item.image}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 p-6">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-sm font-medium text-purple-600 dark:text-purple-400">
                        {item.category}
                      </span>
                      <h3 className="text-xl font-semibold text-gray-900 dark:text-white mt-1">
                        {item.title}
                      </h3>
                      <p className="text-gray-600 dark:text-gray-400 mt-1">
                        by {item.instructor}
                      </p>
                    </div>
                    <button
                      className="text-gray-400 hover:text-red-500 transition-colors"
                      title="Remove from wishlist"
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="flex items-center mt-4 space-x-4">
                    <div className="flex items-center">
                      <Star className="h-5 w-5 text-yellow-400" />
                      <span className="ml-1 text-gray-600 dark:text-gray-400">
                        {item.rating}
                      </span>
                    </div>
                    <div className="flex items-center">
                      <Users className="h-5 w-5 text-gray-400" />
                      <span className="ml-1 text-gray-600 dark:text-gray-400">
                        {item.students.toLocaleString()} students
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between mt-6">
                    <span className="text-2xl font-bold text-gray-900 dark:text-white">
                      ${item.price}
                    </span>
                    <div className="space-x-4">
                      <Link
                        to={`/courses/${item.id}`}
                        className="text-purple-600 hover:text-purple-700 font-medium"
                      >
                        View Details
                      </Link>
                      <button className="bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700 transition-colors flex items-center">
                        <ShoppingCart className="h-5 w-5 mr-2" />
                        Add to Cart
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Wishlist;