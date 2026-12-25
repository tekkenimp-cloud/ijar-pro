-- Migration 0002: Add building owner_name for per-building treasury management & owner payouts
ALTER TABLE buildings ADD COLUMN owner_name TEXT NOT NULL DEFAULT '';
