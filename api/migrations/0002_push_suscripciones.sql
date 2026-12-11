CREATE TABLE `push_suscripciones` (
	`id` int AUTO_INCREMENT NOT NULL,
	`endpoint` varchar(500) NOT NULL,
	`p256dh` varchar(255) NOT NULL,
	`auth` varchar(255) NOT NULL,
	`usuario_id` int,
	`creada` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `push_suscripciones_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_push_suscripciones_endpoint` UNIQUE(`endpoint`)
);
