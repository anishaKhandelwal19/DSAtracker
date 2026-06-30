-- DSABuddy PostgreSQL Schema
-- Run once on fresh Supabase project

-- Enable pgcrypto for gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Questions table
CREATE TABLE IF NOT EXISTS questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  leetcode_url TEXT DEFAULT '',
  difficulty TEXT CHECK (difficulty IN ('Easy', 'Medium', 'Hard')) NOT NULL DEFAULT 'Medium',
  topic TEXT NOT NULL DEFAULT 'Array',
  algorithm TEXT DEFAULT '',
  date_solved DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT DEFAULT '',
  is_weak BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Revisions table
CREATE TABLE IF NOT EXISTS revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  revision_date DATE NOT NULL,
  is_completed BOOLEAN DEFAULT false,
  is_overdue BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_questions_user_id ON questions(user_id);
CREATE INDEX IF NOT EXISTS idx_questions_date_solved ON questions(date_solved);
CREATE INDEX IF NOT EXISTS idx_revisions_user_date ON revisions(user_id, revision_date);
CREATE INDEX IF NOT EXISTS idx_revisions_question_id ON revisions(question_id);
CREATE INDEX IF NOT EXISTS idx_revisions_overdue ON revisions(is_overdue, is_completed);
