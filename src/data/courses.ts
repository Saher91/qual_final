// Centralized course data
export interface Course {
  id: number;
  title: string;
  instructor: string;
  description: string;
  level: string;
  duration: string;
  students: number;
  rating: number;
  reviews: number;
  price: number;
  isFree: boolean;
  image: string;
  category: string;
  topics: string[];
  requirements: string[];
}

export const courses: Course[] = [
  // Free Courses
  {
    id: 1,
    title: 'Introduction to Python Programming',
    instructor: 'Dr. Sarah Johnson',
    description: 'Start your programming journey with Python. Learn the fundamentals through hands-on exercises and real-world examples.',
    level: 'Beginner',
    duration: '6 weeks',
    students: 25678,
    rating: 4.8,
    reviews: 1234,
    price: 0,
    isFree: true,
    image: 'https://images.unsplash.com/photo-1526379095098-d400fd0bf935?auto=format&fit=crop&q=80&w=500',
    category: 'Programming',
    topics: [
      'Python basics and syntax',
      'Control structures',
      'Functions and modules',
      'File handling',
      'Error handling',
      'Basic OOP concepts'
    ],
    requirements: [
      'No prior programming experience needed',
      'Basic computer skills',
      'Willingness to learn'
    ]
  },
  {
    id: 2,
    title: 'Data Structures Fundamentals',
    instructor: 'Prof. Michael Chen',
    description: 'Master essential data structures with clear explanations and practical implementations.',
    level: 'Beginner',
    duration: '8 weeks',
    students: 18945,
    rating: 4.9,
    reviews: 987,
    price: 0,
    isFree: true,
    image: 'https://images.unsplash.com/photo-1509228468518-180dd4864904?auto=format&fit=crop&q=80&w=500',
    category: 'Computer Science',
    topics: [
      'Arrays and Strings',
      'Linked Lists',
      'Stacks and Queues',
      'Trees and Graphs',
      'Hash Tables',
      'Implementation in Python'
    ],
    requirements: [
      'Basic programming knowledge',
      'Understanding of Python syntax',
      'Problem-solving mindset'
    ]
  },
  // Premium Courses
  {
    id: 3,
    title: 'Advanced Python Development',
    instructor: 'Dr. Sarah Johnson',
    description: 'Take your Python skills to the next level with advanced concepts and real-world applications.',
    level: 'Advanced',
    duration: '12 weeks',
    students: 1234,
    rating: 4.8,
    reviews: 256,
    price: 2999,
    isFree: false,
    image: 'https://images.unsplash.com/photo-1587620962725-abab7fe55159?auto=format&fit=crop&q=80&w=500',
    category: 'Programming',
    topics: [
      'Advanced OOP concepts',
      'Design patterns',
      'Concurrency and parallelism',
      'Network programming',
      'Testing and debugging',
      'Performance optimization'
    ],
    requirements: [
      'Intermediate Python knowledge',
      'Understanding of OOP principles',
      'Basic web development concepts'
    ]
  },
  {
    id: 4,
    title: 'Full Stack JavaScript Development',
    instructor: 'Alex Thompson',
    description: 'Become a full-stack developer with modern JavaScript, React, Node.js, and MongoDB.',
    level: 'Intermediate',
    duration: '16 weeks',
    students: 3567,
    rating: 4.9,
    reviews: 423,
    price: 3499,
    isFree: false,
    image: 'https://images.unsplash.com/photo-1627398242454-45a1465c2479?auto=format&fit=crop&q=80&w=500',
    category: 'Programming',
    topics: [
      'Modern JavaScript (ES6+)',
      'React & Redux',
      'Node.js & Express',
      'MongoDB & Mongoose',
      'RESTful APIs',
      'Authentication & Security'
    ],
    requirements: [
      'Basic JavaScript knowledge',
      'HTML & CSS fundamentals',
      'Understanding of web concepts'
    ]
  },
  {
    id: 5,
    title: 'Java Enterprise Development',
    instructor: 'Dr. Emily Rodriguez',
    description: 'Master enterprise Java development with Spring Boot, Hibernate, and microservices.',
    level: 'Advanced',
    duration: '14 weeks',
    students: 2890,
    rating: 4.7,
    reviews: 345,
    price: 3999,
    isFree: false,
    image: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&q=80&w=500',
    category: 'Programming',
    topics: [
      'Spring Boot',
      'Spring Security',
      'Hibernate ORM',
      'RESTful Web Services',
      'Microservices Architecture',
      'Docker & Kubernetes'
    ],
    requirements: [
      'Core Java knowledge',
      'Basic Spring Framework understanding',
      'SQL fundamentals'
    ]
  },
  {
    id: 6,
    title: 'Mobile App Development with Flutter',
    instructor: 'Mark Wilson',
    description: 'Build cross-platform mobile apps with Flutter and Dart.',
    level: 'Intermediate',
    duration: '10 weeks',
    students: 4567,
    rating: 4.8,
    reviews: 567,
    price: 2499,
    isFree: false,
    image: 'https://images.unsplash.com/photo-1551650975-87deedd944c3?auto=format&fit=crop&q=80&w=500',
    category: 'Programming',
    topics: [
      'Dart Programming',
      'Flutter Widgets',
      'State Management',
      'API Integration',
      'Firebase Backend',
      'App Publishing'
    ],
    requirements: [
      'Basic programming knowledge',
      'Understanding of mobile app concepts',
      'Computer with Flutter SDK'
    ]
  },
  {
    id: 7,
    title: 'DevOps Engineering',
    instructor: 'David Kumar',
    description: 'Learn modern DevOps practices, tools, and cloud technologies.',
    level: 'Advanced',
    duration: '12 weeks',
    students: 1890,
    rating: 4.9,
    reviews: 234,
    price: 4499,
    isFree: false,
    image: 'https://images.unsplash.com/photo-1667372393119-3d4c48d07fc9?auto=format&fit=crop&q=80&w=500',
    category: 'Programming',
    topics: [
      'CI/CD Pipelines',
      'Docker & Kubernetes',
      'AWS Services',
      'Infrastructure as Code',
      'Monitoring & Logging',
      'Security Best Practices'
    ],
    requirements: [
      'Linux fundamentals',
      'Basic cloud knowledge',
      'Programming experience'
    ]
  },
  {
    id: 8,
    title: 'UI/UX Design Masterclass',
    instructor: 'Michael Chen',
    description: 'Learn modern UI/UX design principles and tools.',
    level: 'Intermediate',
    duration: '8 weeks',
    students: 856,
    rating: 4.9,
    reviews: 156,
    price: 1999,
    isFree: false,
    image: 'https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&q=80&w=500',
    category: 'Design',
    topics: [
      'Design principles',
      'User research',
      'Wireframing',
      'Prototyping',
      'User testing',
      'Design systems'
    ],
    requirements: [
      'Basic design knowledge',
      'Familiarity with design tools',
      'Understanding of web technologies'
    ]
  }
];