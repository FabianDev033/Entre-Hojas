CREATE TABLE `sesiones` (
	`token_hash` char(64) NOT NULL,
	`usuario_id` int NOT NULL,
	`vence` datetime NOT NULL,
	CONSTRAINT `sesiones_token_hash` PRIMARY KEY(`token_hash`)
);
--> statement-breakpoint
ALTER TABLE `sesiones` ADD CONSTRAINT `sesiones_usuario_id_users_id_fk` FOREIGN KEY (`usuario_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;