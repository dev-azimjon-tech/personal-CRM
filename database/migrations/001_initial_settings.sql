-- Migration 001: Initial schema baseline
-- Tables are created from schema.sql; this migration ensures default settings exist.
INSERT OR IGNORE INTO settings (key, value) VALUES
  ('theme', 'light'),
  ('dateFormat', 'MMM D, YYYY'),
  ('currency', 'USD'),
  ('weekStartDay', 'monday'),
  ('defaultView', 'dashboard'),
  ('windowBounds', '{"width":1340,"height":860}');
