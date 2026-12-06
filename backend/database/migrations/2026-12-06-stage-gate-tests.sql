-- Migration: Stage Gate Tests, User Stage Progress, and CEFR/Bloom Question Metadata
-- Safe to run on existing databases without deleting user data.

-- 1. Enrich stages with CEFR level and Can-Do descriptors
ALTER TABLE `stages`
  ADD COLUMN IF NOT EXISTS `cefr_level` enum('A1','A2','B1','B2','C1','C2') NOT NULL DEFAULT 'A1' AFTER `description`,
  ADD COLUMN IF NOT EXISTS `can_do_vi` text DEFAULT NULL AFTER `cefr_level`,
  ADD COLUMN IF NOT EXISTS `can_do_en` text DEFAULT NULL AFTER `can_do_vi`;

-- 2. Enrich questions with stage_id, CEFR, skill, topic, grammar_point, difficulty_level (1-5), Bloom cognitive_level, source_reference, is_for_final_test, archived_at
ALTER TABLE `questions`
  MODIFY COLUMN `lesson_id` bigint(20) unsigned DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `stage_id` bigint(20) unsigned DEFAULT NULL AFTER `id`,
  ADD COLUMN IF NOT EXISTS `cefr_level` enum('A1','A2','B1','B2','C1','C2') NOT NULL DEFAULT 'A1' AFTER `difficulty`,
  ADD COLUMN IF NOT EXISTS `skill` enum('vocabulary','grammar','reading','listening','speaking','writing') NOT NULL DEFAULT 'vocabulary' AFTER `cefr_level`,
  ADD COLUMN IF NOT EXISTS `topic` varchar(120) DEFAULT NULL AFTER `skill`,
  ADD COLUMN IF NOT EXISTS `grammar_point` varchar(160) DEFAULT NULL AFTER `topic`,
  ADD COLUMN IF NOT EXISTS `difficulty_level` tinyint(3) unsigned NOT NULL DEFAULT 1 AFTER `grammar_point`,
  ADD COLUMN IF NOT EXISTS `cognitive_level` enum('remember','understand','apply','analyze') NOT NULL DEFAULT 'remember' AFTER `difficulty_level`,
  ADD COLUMN IF NOT EXISTS `source_reference` varchar(255) DEFAULT NULL AFTER `cognitive_level`,
  ADD COLUMN IF NOT EXISTS `is_for_final_test` tinyint(1) NOT NULL DEFAULT 0 AFTER `source_reference`,
  ADD COLUMN IF NOT EXISTS `archived_at` timestamp NULL DEFAULT NULL AFTER `created_at`;

-- Backfill stage_id on existing lesson questions
UPDATE `questions` q
JOIN `lessons` l ON l.id = q.lesson_id
SET q.stage_id = l.stage_id
WHERE q.stage_id IS NULL;

-- Index and FK for questions.stage_id
ALTER TABLE `questions`
  ADD INDEX IF NOT EXISTS `idx_questions_stage_final` (`stage_id`, `is_for_final_test`, `archived_at`),
  ADD INDEX IF NOT EXISTS `idx_questions_cefr_skill` (`cefr_level`, `skill`, `difficulty_level`);

-- 3. Stage Gate Tests table
CREATE TABLE IF NOT EXISTS `stage_tests` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `stage_id` bigint(20) unsigned NOT NULL,
  `title` varchar(160) NOT NULL,
  `description` varchar(600) DEFAULT NULL,
  `pass_score` tinyint(3) unsigned NOT NULL DEFAULT 75,
  `min_lesson_completion_pct` tinyint(3) unsigned NOT NULL DEFAULT 80,
  `time_limit_minutes` smallint(5) unsigned NOT NULL DEFAULT 15,
  `question_count` smallint(5) unsigned NOT NULL DEFAULT 10,
  `shuffle_questions` tinyint(1) NOT NULL DEFAULT 1,
  `shuffle_options` tinyint(1) NOT NULL DEFAULT 1,
  `retake_cooldown_minutes` smallint(5) unsigned NOT NULL DEFAULT 5,
  `blueprint_json` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`blueprint_json`)),
  `is_published` tinyint(1) NOT NULL DEFAULT 0,
  `archived_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_stage_tests_stage_pub` (`stage_id`, `is_published`, `archived_at`),
  CONSTRAINT `fk_stage_tests_stage` FOREIGN KEY (`stage_id`) REFERENCES `stages` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Stage Test <-> Question pool mapping
CREATE TABLE IF NOT EXISTS `stage_test_questions` (
  `stage_test_id` bigint(20) unsigned NOT NULL,
  `question_id` bigint(20) unsigned NOT NULL,
  `sort_order` smallint(5) unsigned NOT NULL DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`stage_test_id`, `question_id`),
  KEY `idx_stq_question` (`question_id`),
  CONSTRAINT `fk_stq_test` FOREIGN KEY (`stage_test_id`) REFERENCES `stage_tests` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_stq_question` FOREIGN KEY (`question_id`) REFERENCES `questions` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Stage Test Attempts (server-side timer, snapshot of questions, skill breakdown)
CREATE TABLE IF NOT EXISTS `stage_test_attempts` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) unsigned NOT NULL,
  `stage_test_id` bigint(20) unsigned NOT NULL,
  `stage_id` bigint(20) unsigned NOT NULL,
  `status` enum('in_progress','submitted','expired') NOT NULL DEFAULT 'in_progress',
  `question_ids_json` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`question_ids_json`)),
  `option_order_json` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`option_order_json`)),
  `answers_json` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`answers_json`)),
  `skill_breakdown_json` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`skill_breakdown_json`)),
  `recommended_lesson_ids_json` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`recommended_lesson_ids_json`)),
  `score` decimal(5,2) DEFAULT NULL,
  `correct_count` smallint(5) unsigned DEFAULT NULL,
  `total_questions` smallint(5) unsigned NOT NULL,
  `passed` tinyint(1) NOT NULL DEFAULT 0,
  `started_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `expires_at` datetime NOT NULL,
  `submitted_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_sta_user_test` (`user_id`, `stage_test_id`, `started_at`),
  KEY `idx_sta_test_status` (`stage_test_id`, `status`, `passed`),
  KEY `idx_sta_stage` (`stage_id`),
  CONSTRAINT `fk_sta_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_sta_test` FOREIGN KEY (`stage_test_id`) REFERENCES `stage_tests` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_sta_stage` FOREIGN KEY (`stage_id`) REFERENCES `stages` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. User Stage Progress (locked / unlocked / in_progress / completed)
CREATE TABLE IF NOT EXISTS `user_stage_progress` (
  `user_id` bigint(20) unsigned NOT NULL,
  `stage_id` bigint(20) unsigned NOT NULL,
  `status` enum('locked','unlocked','in_progress','completed') NOT NULL DEFAULT 'locked',
  `unlocked_at` timestamp NULL DEFAULT NULL,
  `completed_at` timestamp NULL DEFAULT NULL,
  `best_score` decimal(5,2) DEFAULT NULL,
  `passed_attempt_id` bigint(20) unsigned DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`user_id`, `stage_id`),
  KEY `idx_usp_stage_status` (`stage_id`, `status`),
  CONSTRAINT `fk_usp_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_usp_stage` FOREIGN KEY (`stage_id`) REFERENCES `stages` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_usp_attempt` FOREIGN KEY (`passed_attempt_id`) REFERENCES `stage_test_attempts` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Backfill existing users' stage progress so no existing learner loses access:
--    - Stage 1 is unlocked for all users.
--    - Any stage strictly before a user's furthest stage with completed lessons is marked completed (grandfathered).
--    - The user's furthest stage with completed lessons is marked in_progress (or unlocked).
INSERT IGNORE INTO `user_stage_progress` (`user_id`, `stage_id`, `status`, `unlocked_at`)
SELECT u.id, s.id, 'unlocked', NOW()
FROM `users` u
JOIN `stages` s ON s.sort_order = 1;

INSERT INTO `user_stage_progress` (`user_id`, `stage_id`, `status`, `unlocked_at`, `completed_at`)
SELECT
  u.id,
  s.id,
  CASE
    WHEN s.sort_order < max_prog.max_order THEN 'completed'
    ELSE 'in_progress'
  END AS status,
  NOW() AS unlocked_at,
  CASE
    WHEN s.sort_order < max_prog.max_order THEN NOW()
    ELSE NULL
  END AS completed_at
FROM `users` u
JOIN (
  SELECT p.user_id, MAX(st.sort_order) AS max_order
  FROM `progress` p
  JOIN `lessons` l ON l.id = p.lesson_id
  JOIN `stages` st ON st.id = l.stage_id
  WHERE p.status = 'completed' AND p.score = 100
  GROUP BY p.user_id
) max_prog ON max_prog.user_id = u.id
JOIN `stages` s ON s.sort_order <= max_prog.max_order
ON DUPLICATE KEY UPDATE
  `status` = IF(VALUES(`status`) = 'completed', 'completed', IF(`status` = 'completed', 'completed', VALUES(`status`))),
  `unlocked_at` = COALESCE(`unlocked_at`, VALUES(`unlocked_at`)),
  `completed_at` = COALESCE(`completed_at`, VALUES(`completed_at`));
