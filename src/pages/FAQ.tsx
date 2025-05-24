import React from 'react';
import { motion } from 'framer-motion';
import { BookOpen, CreditCard, HelpCircle, Users, Shield, Headphones } from 'lucide-react';

interface FAQItem {
  question: string;
  answer: string;
}

interface FAQCategory {
  icon: React.ReactNode;
  title: string;
  items: FAQItem[];
}

const faqCategories: FAQCategory[] = [
  {
    icon: <BookOpen className="h-6 w-6" />,
    title: 'Course Information',
    items: [
      {
        question: 'How do I access my courses after enrollment?',
        answer: 'After enrolling, you can access your courses through your student dashboard. Simply log in to your account and click on "My Courses" to see all your enrolled courses.'
      },
      {
        question: 'Are the courses self-paced?',
        answer: 'Yes, most of our courses are self-paced, allowing you to learn at your own convenience. However, some courses may have specific start and end dates, which will be clearly indicated in the course description.'
      },
      {
        question: 'Do I get a certificate upon completion?',
        answer: 'Yes, you will receive a digital certificate of completion for each course you successfully finish. These certificates can be downloaded, shared on social media, or added to your LinkedIn profile.'
      }
    ]
  },
  {
    icon: <CreditCard className="h-6 w-6" />,
    title: 'Payment & Pricing',
    items: [
      {
        question: 'What payment methods do you accept?',
        answer: 'We accept all major credit cards (Visa, MasterCard, American Express), PayPal, and bank transfers. Some regions may have additional local payment options available.'
      },
      {
        question: 'Do you offer refunds?',
        answer: "Yes, we offer a 30-day money-back guarantee for most courses. If you are not satisfied with your course, you can request a full refund within 30 days of purchase."
      },
      {
        question: 'Are there any hidden fees?',
        answer: "No, there are no hidden fees. The price you see is the total amount you will pay for the course, including all materials and lifetime access to the content."
      }
    ]
  },
  {
    icon: <HelpCircle className="h-6 w-6" />,
    title: 'Technical Support',
    items: [
      {
        question: 'What technical requirements do I need?',
        answer: 'A stable internet connection and a modern web browser are the basic requirements. Some courses might require specific software, which will be listed in the course description.'
      },
      {
        question: 'How can I get technical support?',
        answer: 'Our support team is available 24/7 through our help center, email, or live chat. We typically respond to inquiries within 24 hours.'
      }
    ]
  }
];

const FAQ = () => {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Hero Section */}
      <section className="relative bg-gradient-to-br from-purple-600 to-indigo-600 py-20 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center"
          >
            <h1 className="text-4xl md:text-5xl font-bold mb-6">Frequently Asked Questions</h1>
            <p className="text-xl text-gray-200 max-w-3xl mx-auto">
              Find answers to common questions about our platform, courses, and services
            </p>
          </motion.div>
        </div>
      </section>

      {/* FAQ Categories */}
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8">
            {faqCategories.map((category, categoryIndex) => (
              <motion.div
                key={categoryIndex}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: categoryIndex * 0.1 }}
                className="bg-white dark:bg-gray-800 rounded-xl shadow-lg overflow-hidden"
              >
                <div className="p-6 border-b border-gray-200 dark:border-gray-700">
                  <div className="flex items-center">
                    <div className="text-purple-600 dark:text-purple-400 mr-4">
                      {category.icon}
                    </div>
                    <h2 className="text-2xl font-semibold text-gray-900 dark:text-white">
                      {category.title}
                    </h2>
                  </div>
                </div>
                <div className="divide-y divide-gray-200 dark:divide-gray-700">
                  {category.items.map((item, itemIndex) => (
                    <div key={itemIndex} className="p-6">
                      <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                        {item.question}
                      </h3>
                      <p className="text-gray-600 dark:text-gray-400">
                        {item.answer}
                      </p>
                    </div>
                  ))}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default FAQ;