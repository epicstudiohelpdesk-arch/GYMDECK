-- Migration 0012: Add profile_data JSONB column to gyms table
ALTER TABLE "gyms" ADD COLUMN IF NOT EXISTS "profile_data" jsonb;
