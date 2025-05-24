import mysql from 'mysql2/promise';

// Create a connection pool to the MySQL database
const pool = mysql.createPool({
  host: 'localhost',      // MySQL server hostname
  user: 'root',           // MySQL username
  password: '',           // MySQL password (empty by default)
  database: 'eduvibe',    // Database name
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Helper function to execute SQL queries
export async function query(sql: string, params: any[] = []) {
  try {
    const [results] = await pool.execute(sql, params);
    return results;
  } catch (error) {
    console.error('Database error:', error);
    throw error;
  }
}

// User-related database functions
export async function getUserByEmail(email: string) {
  const users = await query(
    'SELECT id, full_name, email, password, role FROM users WHERE email = ?',
    [email]
  ) as any[];
  return users.length > 0 ? users[0] : null;
}

export async function createUser(full_name: string, email: string, password: string, role: string = 'student') {
  const result = await query(
    'INSERT INTO users (full_name, email, password, role) VALUES (?, ?, ?, ?)',
    [full_name, email, password, role]
  );
  
  return result;
}

export async function verifyPassword(providedPassword: string, storedPassword: string) {
  // This is a simple password comparison - in production, you'd use a proper hashing library
  return providedPassword === storedPassword;
} 