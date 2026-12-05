import { pool } from "../src/db.js";

const characters: Array<[string, number]> = [
  ["A", 1], ["B", 3], ["C", 9], ["D", 25], ["E", 17],
  ["F", 11], ["G", 27], ["H", 19], ["I", 10], ["J", 26],
];

try {
  await pool.query("BEGIN");
  await pool.query("INSERT INTO device (serial_number, firmware_version) VALUES ('VIRTUAL-001', 'virtual-1') ON CONFLICT (serial_number) DO NOTHING");
  await pool.query("INSERT INTO lesson (title, sequence_number, description) VALUES ('First shapes', 1, 'Learn A through E using the six-dot cell.'), ('Building patterns', 2, 'Practice F through J and strengthen recall.') ON CONFLICT (sequence_number) DO NOTHING");
  for (const [letter, mask] of characters) {
    await pool.query("INSERT INTO character (letter, braille_mask) VALUES ($1, $2) ON CONFLICT (letter) DO UPDATE SET braille_mask = EXCLUDED.braille_mask", [letter, mask]);
  }
  await pool.query("INSERT INTO lesson_character (lesson_id, character_id) SELECT l.lesson_id, c.character_id FROM lesson l JOIN character c ON c.letter = ANY(CASE WHEN l.sequence_number = 1 THEN ARRAY['A','B','C','D','E'] ELSE ARRAY['F','G','H','I','J'] END) WHERE l.sequence_number IN (1,2) ON CONFLICT DO NOTHING");
  await pool.query("COMMIT");
  console.log("Seeded two lessons and ten Braille characters.");
} catch (error) {
  await pool.query("ROLLBACK");
  throw error;
} finally {
  await pool.end();
}
