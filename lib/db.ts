import mysql, { Pool } from "mysql2/promise";

// Database connection pool
let pool: Pool | null = null;

export function getPool(): mysql.Pool {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DATABASE_HOST || "localhost",
      port: parseInt(process.env.DATABASE_PORT || "3306"),
      user: process.env.DATABASE_USER || "root",
      password: process.env.DATABASE_PASSWORD || "",
      database: process.env.DATABASE_NAME || "quran_competition_s5",
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
    });
  }
  return pool;
}

/** Page visit counter (landing and registration pages). Safe to call repeatedly. */
export async function ensurePageVisitsTable(conn: Pick<mysql.Pool, "execute"> = getPool()): Promise<void> {
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS page_visits (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      page VARCHAR(32) NOT NULL,
      visitor_id CHAR(36) NOT NULL,
      visit_date DATE NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_page_date (page, visit_date),
      INDEX idx_page_visitor (page, visitor_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
}

let sourceColumnsReady: Promise<void> | null = null;
/** Adds the "where did they come from" columns to tables that already exist on the live server. Runs once per process. */
export function ensureSourceColumns(): Promise<void> {
  sourceColumnsReady ??= (async () => {
    const pool = getPool();
    await ensurePageVisitsTable(pool);
    const [cols] = (await pool.query(
      `SELECT TABLE_NAME AS t, COLUMN_NAME AS c FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND ((TABLE_NAME = 'page_visits' AND COLUMN_NAME = 'src') OR (TABLE_NAME = 'students' AND COLUMN_NAME IN ('src', 'heard_from')))`
    )) as any[];
    const has = (t: string, c: string) => cols.some((r: any) => r.t === t && r.c === c);
    if (!has("page_visits", "src")) await pool.query(`ALTER TABLE page_visits ADD COLUMN src VARCHAR(40) NULL, ADD INDEX idx_page_src (page, src)`);
    if (!has("students", "src")) await pool.query(`ALTER TABLE students ADD COLUMN src VARCHAR(40) NULL, ADD INDEX idx_students_src (src)`);
    if (!has("students", "heard_from")) await pool.query(`ALTER TABLE students ADD COLUMN heard_from VARCHAR(20) NULL`);
  })().catch((e) => {
    sourceColumnsReady = null;
    throw e;
  });
  return sourceColumnsReady;
}

// Initialize database schema
export async function initializeDatabase(): Promise<void> {
  // First, create database if it doesn't exist (connect without database)
  const dbName = process.env.DATABASE_NAME || "quran_competition_s5";
  const tempPool = mysql.createPool({
    host: process.env.DATABASE_HOST || "localhost",
    port: parseInt(process.env.DATABASE_PORT || "3306"),
    user: process.env.DATABASE_USER || "root",
    password: process.env.DATABASE_PASSWORD || "",
    waitForConnections: true,
    connectionLimit: 1,
  });

  try {
    const tempConnection = await tempPool.getConnection();
    try {
      // Create database if it doesn't exist
      await tempConnection.execute(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
      console.log(`Database '${dbName}' created or already exists`);
    } finally {
      tempConnection.release();
    }
  } finally {
    await tempPool.end();
  }

  // Now connect to the database and create tables
  const connection = await getPool().getConnection();

  try {
    // Create students table
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS students (
        id INT AUTO_INCREMENT PRIMARY KEY,
        full_name VARCHAR(255) NOT NULL,
        phone VARCHAR(20) NOT NULL UNIQUE,
        date_of_birth DATE NOT NULL,
        address TEXT NULL,
        city VARCHAR(100) NULL,
        state VARCHAR(100) NULL,
        zip_code VARCHAR(20) NULL,
        id_card_key VARCHAR(500),
        id_card_url VARCHAR(500),
        status ENUM('pending', 'submitted', 'reviewed', 'approved', 'rejected') DEFAULT 'submitted',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_phone (phone),
        INDEX idx_status (status),
        INDEX idx_created_at (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    console.log("Students table created or already exists");

    // Address fields are optional in the form; relax older NOT NULL columns.
    await connection.execute(
      `ALTER TABLE students MODIFY address TEXT NULL, MODIFY city VARCHAR(100) NULL, MODIFY state VARCHAR(100) NULL, MODIFY zip_code VARCHAR(20) NULL`
    );

    // Create video_submissions table
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS video_submissions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        student_id INT NOT NULL,
        original_video_key VARCHAR(500),
        original_video_url VARCHAR(500),
        hls_master_playlist_key VARCHAR(500),
        hls_master_playlist_url VARCHAR(500),
        video_resolution VARCHAR(20) DEFAULT '360p',
        processing_status ENUM('pending', 'processing', 'completed', 'failed') DEFAULT 'pending',
        processing_error TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
        INDEX idx_student_id (student_id),
        INDEX idx_processing_status (processing_status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    console.log("Video submissions table created or already exists");

    // Create judges table
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS judges (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(255) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        full_name VARCHAR(255) NOT NULL,
        is_active BOOLEAN DEFAULT TRUE,
        score_type ENUM('A', 'B', 'C') DEFAULT NULL,
        sequence_from INT DEFAULT NULL,
        sequence_to INT DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_username (username),
        INDEX idx_is_active (is_active),
        INDEX idx_score_type (score_type),
        INDEX idx_sequence (sequence_from, sequence_to)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    console.log("Judges table created or already exists");

    // Add new columns if they don't exist (for existing databases)
    try {
      // Check if columns exist first
      const [columns] = (await connection.execute(
        `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS 
         WHERE TABLE_SCHEMA = DATABASE() 
         AND TABLE_NAME = 'judges' 
         AND COLUMN_NAME IN ('score_type', 'sequence_from', 'sequence_to')`
      )) as any[];

      const existingColumns = columns.map((col: any) => col.COLUMN_NAME);

      if (!existingColumns.includes("score_type")) {
        await connection.execute(`ALTER TABLE judges ADD COLUMN score_type ENUM('A', 'B', 'C') DEFAULT NULL`);
        console.log("Added score_type column to judges table");
      }

      if (!existingColumns.includes("sequence_from")) {
        await connection.execute(`ALTER TABLE judges ADD COLUMN sequence_from INT DEFAULT NULL`);
        console.log("Added sequence_from column to judges table");
      }

      if (!existingColumns.includes("sequence_to")) {
        await connection.execute(`ALTER TABLE judges ADD COLUMN sequence_to INT DEFAULT NULL`);
        console.log("Added sequence_to column to judges table");
      }

      // Add indexes if columns were added
      if (!existingColumns.includes("score_type") || !existingColumns.includes("sequence_from")) {
        try {
          await connection.execute(`ALTER TABLE judges ADD INDEX idx_score_type (score_type)`);
        } catch (e: any) {
          if (!e.message?.includes("Duplicate key")) {
            console.log("Note: Index may already exist");
          }
        }

        try {
          await connection.execute(`ALTER TABLE judges ADD INDEX idx_sequence (sequence_from, sequence_to)`);
        } catch (e: any) {
          if (!e.message?.includes("Duplicate key")) {
            console.log("Note: Index may already exist");
          }
        }
      }
    } catch (error: any) {
      console.log("Note: Columns may already exist in judges table or error adding columns:", error.message);
    }

    // Create judge_scores table
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS judge_scores (
        id INT AUTO_INCREMENT PRIMARY KEY,
        submission_id INT NOT NULL,
        judge_id INT NOT NULL,
        judge_name VARCHAR(255) NOT NULL,
        score_type ENUM('A', 'B', 'C') NOT NULL,
        score DECIMAL(5,2) NOT NULL,
        description TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (submission_id) REFERENCES video_submissions(id) ON DELETE CASCADE,
        FOREIGN KEY (judge_id) REFERENCES judges(id) ON DELETE CASCADE,
        UNIQUE KEY unique_judge_submission_type (submission_id, judge_id, score_type),
        INDEX idx_submission_id (submission_id),
        INDEX idx_judge_id (judge_id),
        INDEX idx_judge_name (judge_name),
        INDEX idx_score_type (score_type)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    console.log("Judge scores table created or already exists");

    // Who uploaded a video on a student's behalf (NULL = the student uploaded it)
    const [uploadCols] = (await connection.execute(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'video_submissions'
       AND COLUMN_NAME IN ('uploaded_by_admin_id', 'uploaded_by_admin_name')`
    )) as any[];
    if (uploadCols.length < 2) {
      await connection.execute(
        `ALTER TABLE video_submissions ADD COLUMN uploaded_by_admin_id INT NULL, ADD COLUMN uploaded_by_admin_name VARCHAR(255) NULL`
      );
      console.log("Added uploaded_by_admin columns to video_submissions");
    }

    // Activity log (admin portal → Logs)
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS activity_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        actor_type ENUM('admin', 'judge', 'student', 'system') NOT NULL,
        actor_id INT NULL,
        actor_name VARCHAR(255) NULL,
        action VARCHAR(64) NOT NULL,
        entity_type VARCHAR(32) NULL,
        entity_id INT NULL,
        details TEXT NULL,
        ip_address VARCHAR(64) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_created_at (created_at),
        INDEX idx_actor (actor_type, actor_id),
        INDEX idx_action (action),
        INDEX idx_entity (entity_type, entity_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    console.log("Activity logs table created or already exists");

    await ensurePageVisitsTable(connection);
    console.log("Page visits table created or already exists");

    console.log("Database schema initialized successfully");
  } catch (error) {
    console.error("Error initializing database:", error);
    throw error;
  } finally {
    connection.release();
  }
}

// Test database connection
export async function testConnection(): Promise<boolean> {
  try {
    const connection = await getPool().getConnection();
    await connection.ping();
    connection.release();
    return true;
  } catch (error) {
    console.error("Database connection test failed:", error);
    return false;
  }
}
