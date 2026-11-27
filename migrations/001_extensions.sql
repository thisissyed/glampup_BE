-- 001_extensions.sql
-- Enable UUID and B-Tree GiST extensions for composite exclusions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "btree_gist";
