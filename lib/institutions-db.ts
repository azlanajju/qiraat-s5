import { getPool } from "@/lib/db";

let ready: Promise<unknown> | null = null;
/** Creates the table on first use. */
export function ensureInstitutionsTable(): Promise<unknown> {
  ready ??= getPool()
    .query(
      `CREATE TABLE IF NOT EXISTS institutions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        type VARCHAR(100) NULL,
        state VARCHAR(100) NULL,
        email VARCHAR(190) NOT NULL UNIQUE,
        source_url VARCHAR(500) NULL,
        status ENUM('new', 'emailed', 'replied', 'do_not_contact') NOT NULL DEFAULT 'new',
        notes TEXT NULL,
        email_error VARCHAR(500) NULL,
        updated_by VARCHAR(255) NULL,
        updated_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
    )
    .catch((e) => {
      ready = null;
      throw e;
    });
  return ready;
}
