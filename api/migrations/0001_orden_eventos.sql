CREATE TABLE `orden_eventos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orden_id` int NOT NULL,
	`tipo` enum('creada','estado_cambiado') NOT NULL,
	`estado_anterior` enum('pendiente','listo','enviado','confirmado','cancelado'),
	`estado_nuevo` enum('pendiente','listo','enviado','confirmado','cancelado') NOT NULL,
	`usuario_id` int,
	`fecha` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `orden_eventos_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `orden_eventos` ADD CONSTRAINT `orden_eventos_orden_id_ordenes_id_fk` FOREIGN KEY (`orden_id`) REFERENCES `ordenes`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_orden_eventos_orden_fecha` ON `orden_eventos` (`orden_id`,`fecha`);--> statement-breakpoint
-- Las órdenes que ya existían arrancan su historial con el evento de creación.
INSERT INTO `orden_eventos` (`orden_id`, `tipo`, `estado_anterior`, `estado_nuevo`, `fecha`)
SELECT `id`, 'creada', NULL, 'pendiente', `fecha` FROM `ordenes`;--> statement-breakpoint
-- Si ya no están pendientes, se registra su estado actual. El estado anterior no se conoce.
INSERT INTO `orden_eventos` (`orden_id`, `tipo`, `estado_anterior`, `estado_nuevo`, `fecha`)
SELECT `id`, 'estado_cambiado', NULL, `estado`, COALESCE(`estado_actualizado`, `fecha`)
FROM `ordenes` WHERE `estado` <> 'pendiente';
