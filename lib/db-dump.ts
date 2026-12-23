// Writes the whole database as SQL text, piece by piece, so a big table never has to fit in memory.
// Done over the normal database connection, so the server does not need the mysqldump program.
import mysql, { type Connection } from "mysql2/promise";

const BINARY_TYPES = new Set(["binary", "varbinary", "tinyblob", "blob", "mediumblob", "longblob", "bit"]);
const NUMBER_TYPES = new Set(["tinyint", "smallint", "mediumint", "int", "bigint", "decimal", "float", "double", "year"]);
const MAX_INSERT_CHARS = 500_000; // keeps each INSERT below the server's max_allowed_packet when restoring

/** A separate connection for the dump: UTC times, and every value exactly as the database prints it. */
export function openDumpConnection(): Promise<Connection> {
  return mysql.createConnection({
    host: process.env.DATABASE_HOST || "localhost",
    port: parseInt(process.env.DATABASE_PORT || "3306"),
    user: process.env.DATABASE_USER || "root",
    password: process.env.DATABASE_PASSWORD || "",
    database: process.env.DATABASE_NAME || "quran_competition_s5",
    charset: "utf8mb4",
  });
}

export async function* dumpDatabase(conn: Connection): AsyncGenerator<string> {
  // One snapshot for all tables, so registrations made during the download cannot leave them out of step.
  await conn.query("SET time_zone = '+00:00'");
  await conn.query("SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ");
  await conn.query("START TRANSACTION WITH CONSISTENT SNAPSHOT");

  yield `-- Qira'at Season 5 database backup\n-- Created: ${new Date().toISOString()} (UTC)\n-- Contains personal data. Keep it private.\n\n` +
    `SET NAMES utf8mb4;\nSET @OLD_TIME_ZONE=@@TIME_ZONE, TIME_ZONE='+00:00';\nSET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0;\n` +
    `SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0;\nSET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO';\n`;

  const [tables] = (await conn.query({ sql: "SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'", rowsAsArray: true })) as any[];
  for (const [table] of tables as string[][]) {
    const name = mysql.escapeId(table, true);
    const [[created]] = (await conn.query({ sql: `SHOW CREATE TABLE ${name}`, rowsAsArray: true })) as any[];
    yield `\n--\n-- Table ${name}\n--\nDROP TABLE IF EXISTS ${name};\n${created[1]};\n`;

    const [info] = (await conn.query(
      `SELECT COLUMN_NAME AS name, DATA_TYPE AS type, EXTRA AS extra FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION`,
      [table]
    )) as any[];
    const columns = (info as { name: string; type: string; extra: string }[]).filter((c) => !/(VIRTUAL|STORED|PERSISTENT) GENERATED/i.test(c.extra));
    const kinds = columns.map((c) => (BINARY_TYPES.has(c.type) ? "binary" : NUMBER_TYPES.has(c.type) ? "number" : "text"));
    const list = columns.map((c) => mysql.escapeId(c.name, true)).join(", ");
    const kindOf = new Map(columns.map((c, i) => [c.name, kinds[i]]));

    // The callback-style connection underneath is the one that can stream rows.
    const rows = (conn as any).connection
      .query({
        sql: `SELECT ${list} FROM ${name}`,
        rowsAsArray: true,
        typeCast: (field: any) => (kindOf.get(field.name) === "binary" ? field.buffer() : field.string("utf8")),
      })
      .stream({ highWaterMark: 200 });

    let batch = "";
    for await (const row of rows as AsyncIterable<(string | Buffer | null)[]>) {
      const values = row.map((v, i) => {
        if (v === null) return "NULL";
        if (kinds[i] === "number") return v as string;
        return Buffer.isBuffer(v) ? (v.length ? `0x${v.toString("hex")}` : "''") : mysql.escape(v);
      });
      batch += `${batch ? ",\n" : `INSERT INTO ${name} (${list}) VALUES\n`}(${values.join(", ")})`;
      if (batch.length > MAX_INSERT_CHARS) {
        yield `${batch};\n`;
        batch = "";
      }
    }
    if (batch) yield `${batch};\n`;
  }

  yield `\nSET SQL_MODE=@OLD_SQL_MODE;\nSET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS;\nSET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS;\nSET TIME_ZONE=@OLD_TIME_ZONE;\n-- Backup complete\n`;
}
