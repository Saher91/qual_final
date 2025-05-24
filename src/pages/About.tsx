import React from 'react';
import { motion } from 'framer-motion';
import { Users, BookOpen, Globe, Award, Target, Heart, Briefcase, GraduationCap, Mail, BookOpenCheck, Brain, Database } from 'lucide-react';

const About = () => {
  const stats = [
    { icon: <Users />, value: '50,000+', label: 'Active Students' },
    { icon: <BookOpen />, value: '300+', label: 'Courses' },
    { icon: <Globe />, value: '150+', label: 'Countries' },
    { icon: <Award />, value: '15+', label: 'Years Experience' },
  ];

  const values = [
    {
      icon: <Target />,
      title: 'Our Mission',
      description: 'To provide accessible, high-quality education that empowers individuals to achieve their full potential and make a positive impact in the world.'
    },
    {
      icon: <Heart />,
      title: 'Our Values',
      description: 'We believe in integrity, innovation, inclusivity, and the transformative power of education to change lives.'
    },
    {
      icon: <Briefcase />,
      title: 'Our Approach',
      description: 'Combining cutting-edge technology with expert instruction to deliver engaging, practical, and effective learning experiences.'
    },
    {
      icon: <GraduationCap />,
      title: 'Our Impact',
      description: 'Creating opportunities for lifelong learning and career advancement through quality education and skills development.'
    }
  ];

  const team = [
    {
      name: 'Dr. Tamer Arafa',
      role: 'Assistant Professor, ITCS',
      image: 'https://i.postimg.cc/prCyykK2/tamerarafa.jpg',
      bio: 'Dr. Tamer Arafa received B.Sc. and M.Sc. in Electronics and Communications from Cairo University, followed by master\'s in information systems and MBA from California State University. He earned his Ph.D. from Cairo University in 2020. His research interests include Image Processing, Forensic Analysis, Machine Learning, Intelligent Systems, and IoT.',
      email: 'tarafa[at]nu.edu.eg',
      expertise: ['Image Processing', 'Machine Learning', 'IoT']
    },
    {
      name: 'Dr. Ghada Khoriba',
      role: 'Associate Professor, ITCS',
      image: 'https://i.postimg.cc/ncVCNbtM/nu200239-ghada-khoriba-01.png',
      bio: 'Dr. Ghada Khoriba, an IEEE and ACM member, specializes in Medical Image Analysis, Machine Learning, Deep Learning Models, and Natural Language Processing. She received her Ph.D. from the University of Tsukuba, Japan, and brings extensive expertise in Swarm Algorithms and Knowledge Graphs.',
      email: 'ghadakhoriba[at]nu.edu.eg',
      expertise: ['Medical Image Analysis', 'Deep Learning', 'NLP']
    },
    {
      name: 'Dr. Walaa Medhat',
      role: 'Associate Professor & Program Director of CS',
      image: 'https://i.postimg.cc/rw3sdDRt/WalaaM.jpg',
      bio: 'Dr. Walaa Medhat leads the Computer Science program at Nile University. With a Ph.D. from Ain Shams University, she specializes in Natural Language Processing, Data Mining, and Software Engineering. She is an active member of the Egyptian Society of Language Engineering.',
      email: 'wmedhat[at]nu.edu.eg',
      expertise: ['NLP', 'Data Mining', 'Software Engineering']
    },
    {
      name: 'Dr. Ensaf Mohamed',
      role: 'Associate Professor, ITCS',
      image: 'https://i.postimg.cc/brncBvN4/Ensaf-Mohamed-2.jpg',
      bio: 'Dr. Ensaf H. Mohamed focuses on Natural Language Processing, Text Mining, and Medical Image Analysis. She holds a Ph.D. from Helwan University and actively researches large language models (LLMs), ontology, and knowledge graphs.',
      email: 'enmohamed[at]nu.edu.eg',
      expertise: ['NLP', 'Medical Image Analysis', 'Knowledge Graphs']
    },
    {
      name: 'Saher Mohamed Abdelaziz',
      role: 'Research Assistant',
      image: 'https://i.postimg.cc/P5yGc9Tf/626dacbc-eab4-4179-a954-3b236b0acd35.jpg',
      bio: 'Research Assistant contributing to cutting-edge research in computer science and information technology.',
      expertise: ['Research', 'Computer Science']
    },
    {
      name: 'Mohamed Ibrahim',
      role: 'Research Assistant',
      image: 'https://i.postimg.cc/wM8JJpZq/3f95d799-8828-4896-a5e4-a7c21b7ec7f0.jpg',
      bio: 'Research Assistant supporting various research initiatives in computer science and technology.',
      expertise: ['Research', 'Technology']
    },
    {
      name: 'Abdelrahman Mahmoud',
      role: 'Research Assistant',
      image: 'https://i.postimg.cc/CMGcmDFS/70c3223a-cf6e-45a9-9b87-92ae84ed4516.jpg',
      bio: 'Research Assistant working on innovative projects in information technology and computer science.',
      expertise: ['Research', 'Information Technology']
    }
  ];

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
            <h1 className="text-4xl md:text-5xl font-bold mb-6">About EduVibe</h1>
            <p className="text-xl text-gray-200 max-w-3xl mx-auto">
              Transforming lives through innovative online education and creating a community of lifelong learners.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((stat, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className="bg-white dark:bg-gray-800 rounded-xl p-6 text-center shadow-lg"
              >
                <div className="text-purple-600 dark:text-purple-400 mb-4 flex justify-center">
                  {stat.icon}
                </div>
                <div className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                  {stat.value}
                </div>
                <div className="text-gray-600 dark:text-gray-400">{stat.label}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Values Section */}
      <section className="py-16 bg-white dark:bg-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
              Our Vision & Values
            </h2>
            <p className="text-gray-600 dark:text-gray-400 max-w-3xl mx-auto">
              We're driven by a commitment to excellence and innovation in education
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {values.map((value, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className="bg-gray-50 dark:bg-gray-700 rounded-xl p-6 shadow-lg"
              >
                <div className="text-purple-600 dark:text-purple-400 mb-4">
                  {value.icon}
                </div>
                <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                  {value.title}
                </h3>
                <p className="text-gray-600 dark:text-gray-400">
                  {value.description}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Team Section */}
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
              Meet Our Team
            </h2>
            <p className="text-gray-600 dark:text-gray-400 max-w-3xl mx-auto">
              Our expert faculty and researchers are dedicated to advancing education and technology
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {team.map((member, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className="bg-white dark:bg-gray-800 rounded-xl overflow-hidden shadow-lg hover:shadow-xl transition-all"
              >
                <div className="aspect-w-16 aspect-h-9">
                  <img
                    src={member.image}
                    alt={member.name}
                    className="w-full h-64 object-cover"
                  />
                </div>
                <div className="p-6">
                  <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-1">
                    {member.name}
                  </h3>
                  <p className="text-purple-600 dark:text-purple-400 mb-3">
                    {member.role}
                  </p>
                  <p className="text-gray-600 dark:text-gray-400 text-sm mb-4">
                    {member.bio}
                  </p>
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      {member.expertise.map((skill, skillIndex) => (
                        <span
                          key={skillIndex}
                          className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                    {member.email && (
                      <div className="flex items-center text-gray-600 dark:text-gray-400 text-sm">
                        <Mail className="h-4 w-4 mr-2" />
                        {member.email}
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default About;