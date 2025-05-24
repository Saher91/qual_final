const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;
const JWT_SECRET = 'your-secret-key'; // Change this to a secure secret in production

// Middleware - simplified CORS to accept all origins
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());

// Handle preflight OPTIONS requests explicitly
app.options('*', (req, res) => {
  res.sendStatus(200);
});

// Database connection
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'eduvibe',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Authentication middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'No token provided' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ message: 'Invalid token' });
    }
    req.user = user;
    next();
  });
};

// Chatbot responses
const chatbotResponses = {
  greetings: [
    "Hello! How can I help you today?",
    "Hi there! What can I assist you with?",
    "Welcome! How may I help you?"
  ],
  courses: [
    "We offer a wide range of courses in programming, design, and business. Would you like me to tell you more about a specific area?",
    "Our most popular courses include Web Development, Data Science, and UI/UX Design. Which interests you?",
    "You can browse all our courses at /courses. Would you like me to help you find something specific?"
  ],
  pricing: [
    "Our course prices start from $49. Premium courses range from $99 to $199. Would you like to know about any specific course?",
    "We offer flexible payment plans and student discounts. Would you like more information about pricing options?",
    "You can find detailed pricing on each course page. Is there a specific course you're interested in?"
  ],
  certificates: [
    "We offer professional certifications in various fields. Each certification includes a comprehensive exam and hands-on projects.",
    "Our certificates are industry-recognized and can help advance your career. Would you like to learn more about a specific certification?",
    "You can view all available certifications at /certificates. Would you like me to explain the certification process?"
  ],
  account: [
    "You can manage your account settings at any time through your profile dashboard. Need help with something specific?",
    "For account-related issues, you can visit your settings page or contact our support team. What would you like to know?",
    "I can help you with account settings, password reset, or profile updates. What do you need assistance with?"
  ],
  technical: [
    "For technical issues, first try refreshing your browser or clearing your cache. Is the problem still persisting?",
    "I can help you troubleshoot common technical problems. Could you describe what's happening?",
    "If you're experiencing technical difficulties, our support team is available 24/7. Would you like me to connect you?"
  ],
  default: [
    "I'm here to help! Could you please be more specific about what you need?",
    "I'm not sure I understand. Could you rephrase that or choose from: courses, pricing, certificates, account help, or technical support?",
    "I want to help but need more information. What specifically would you like to know about?"
  ]
};

// Helper function to get chatbot response
const getChatbotResponse = (message) => {
  const msg = message.toLowerCase();
  
  // Check for greetings
  if (msg.includes('hi') || msg.includes('hello') || msg.includes('hey')) {
    return chatbotResponses.greetings[Math.floor(Math.random() * chatbotResponses.greetings.length)];
  }
  
  // Check for course-related queries
  if (msg.includes('course') || msg.includes('learn') || msg.includes('study') || msg.includes('class')) {
    return chatbotResponses.courses[Math.floor(Math.random() * chatbotResponses.courses.length)];
  }
  
  // Check for pricing queries
  if (msg.includes('price') || msg.includes('cost') || msg.includes('fee') || msg.includes('payment')) {
    return chatbotResponses.pricing[Math.floor(Math.random() * chatbotResponses.pricing.length)];
  }
  
  // Check for certificate queries
  if (msg.includes('certificate') || msg.includes('certification') || msg.includes('exam')) {
    return chatbotResponses.certificates[Math.floor(Math.random() * chatbotResponses.certificates.length)];
  }
  
  // Check for account-related queries
  if (msg.includes('account') || msg.includes('profile') || msg.includes('password') || msg.includes('login')) {
    return chatbotResponses.account[Math.floor(Math.random() * chatbotResponses.account.length)];
  }
  
  // Check for technical issues
  if (msg.includes('error') || msg.includes('problem') || msg.includes('issue') || msg.includes('bug')) {
    return chatbotResponses.technical[Math.floor(Math.random() * chatbotResponses.technical.length)];
  }
  
  // Default response
  return chatbotResponses.default[Math.floor(Math.random() * chatbotResponses.default.length)];
};

// Routes
app.post('/api/auth/register', async (req, res) => {
  try {
    const { full_name, email, password } = req.body;
    const connection = await pool.getConnection();

    // Check if user exists
    const [existingUsers] = await connection.execute(
      'SELECT * FROM users WHERE email = ?',
      [email]
    );

    if (existingUsers.length > 0) {
      connection.release();
      return res.status(400).json({ message: 'User already exists' });
    }

    // For now, store password as plain text to match existing database data
    // In a production system, you would use:
    // const hashedPassword = await bcrypt.hash(password, 10);
    const passwordToStore = password;

    // Create user
    const [result] = await connection.execute(
      'INSERT INTO users (full_name, email, password, role) VALUES (?, ?, ?, ?)',
      [full_name, email, passwordToStore, 'student']
    );

    connection.release();

    const token = jwt.sign(
      { id: result.insertId, email, role: 'student' },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.status(201).json({
      message: 'Registration successful',
      token,
      user: {
        id: result.insertId,
        full_name,
        email,
        role: 'student'
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    console.log('Login request received:', req.body);
    const { email, password } = req.body;
    
    if (!email || !password) {
      console.log('Missing email or password');
      return res.status(400).json({ message: 'Email and password are required' });
    }
    
    const connection = await pool.getConnection();
    console.log(`Connecting to database for user: ${email}`);

    // Find user
    const [users] = await connection.execute(
      'SELECT * FROM users WHERE email = ?',
      [email]
    );

    connection.release();

    if (users.length === 0) {
      console.log(`User not found: ${email}`);
      return res.status(401).json({ message: 'Invalid credentials - user not found' });
    }

    const user = users[0];
    console.log(`User found: ${user.email}, checking password`);
    
    // Check if the stored password is already hashed (begins with $2a$ or $2b$)
    let validPassword;
    if (user.password.startsWith('$2a$') || user.password.startsWith('$2b$')) {
      // If password is hashed, use bcrypt compare
      validPassword = await bcrypt.compare(password, user.password);
    } else {
      // If password is plain text (as shown in phpMyAdmin), compare directly
      validPassword = (password === user.password);
    }

    if (!validPassword) {
      console.log('Invalid password');
      return res.status(401).json({ 
        message: 'Invalid credentials - password mismatch',
        debug: { 
          providedEmail: email,
          providedPassword: password.substring(0, 3) + '...',
          // Include part of stored password for debugging
          storedPasswordStart: user.password.substring(0, 3) + '...'
        }
      });
    }

    console.log(`Login successful for: ${user.email}`);
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Chatbot endpoint
app.post('/api/chat', authenticateToken, async (req, res) => {
  try {
    const { message } = req.body;
    const response = getChatbotResponse(message);
    res.json({ response });
  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({ message: 'Error processing chat request' });
  }
});

// Protected routes
app.get('/api/user/profile', authenticateToken, async (req, res) => {
  try {
    const connection = await pool.getConnection();
    const [users] = await connection.execute(
      'SELECT id, full_name, email, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    connection.release();

    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json(users[0]);
  } catch (error) {
    console.error('Profile fetch error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Test database connection
app.get('/api/test-db', async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT 1 as test');
    res.json({ message: 'Database connection successful', data: rows });
  } catch (error) {
    console.error('Database connection error:', error);
    res.status(500).json({ message: 'Database connection failed', error: error.message });
  }
});

// Start server
app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});