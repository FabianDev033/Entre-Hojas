CREATE TABLE `ofertas` (
	`id` int AUTO_INCREMENT NOT NULL,
	`planta_id` int NOT NULL,
	`cantidad` int NOT NULL,
	`precio` decimal(10,2) NOT NULL,
	`activa` boolean NOT NULL DEFAULT true,
	`destacada` boolean NOT NULL DEFAULT false,
	`hasta` date,
	`cupo` int,
	`actualizado` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `ofertas_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_ofertas_planta` UNIQUE(`planta_id`)
);
--> statement-breakpoint
ALTER TABLE `orden_detalle` ADD `oferta_id` int;--> statement-breakpoint
ALTER TABLE `orden_detalle` ADD `packs` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `orden_detalle` ADD `descuento` decimal(10,2) DEFAULT '0.00' NOT NULL;--> statement-breakpoint
ALTER TABLE `ofertas` ADD CONSTRAINT `ofertas_planta_id_plantas_id_fk` FOREIGN KEY (`planta_id`) REFERENCES `plantas`(`id`) ON DELETE no action ON UPDATE no action;