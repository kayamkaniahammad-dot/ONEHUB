ALTER TABLE `users`
  ADD COLUMN `google_name` VARCHAR(100) NULL,
  ADD COLUMN `display_name` VARCHAR(100) NOT NULL DEFAULT 'ONEHUB user',
  ADD COLUMN `username` VARCHAR(30) NULL;

UPDATE `users`
SET `display_name` = `name`;

UPDATE `users` AS user_row
JOIN `user_identities` AS identity_row
  ON identity_row.`userId` = user_row.`id`
  AND identity_row.`provider` = 'google'
SET user_row.`google_name` = user_row.`name`;

CREATE UNIQUE INDEX `users_username_key` ON `users`(`username`);
