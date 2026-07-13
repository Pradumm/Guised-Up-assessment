-- Runs once on first container boot (docker-entrypoint-initdb.d).
-- Creates the separate database used by integration tests so both the app DB
-- and the test DB exist out of the box.
CREATE DATABASE guised_up_test;
