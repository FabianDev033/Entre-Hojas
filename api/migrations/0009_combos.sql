CREATE TABLE `combo_imagenes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`combo_id` int NOT NULL,
	`url` varchar(255) NOT NULL,
	`tipo` varchar(45) NOT NULL,
	CONSTRAINT `combo_imagenes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `combo_items` (
	`combo_id` int NOT NULL,
	`planta_id` int NOT NULL,
	`cantidad` int NOT NULL,
	CONSTRAINT `combo_items_combo_id_planta_id_pk` PRIMARY KEY(`combo_id`,`planta_id`)
);
--> statement-breakpoint
CREATE TABLE `combos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`nombre` varchar(100) NOT NULL,
	`descripcion` text,
	`precio` decimal(10,2) NOT NULL,
	`visible` boolean NOT NULL DEFAULT true,
	`destacado` boolean NOT NULL DEFAULT false,
	`hasta` date,
	`cupo` int,
	`actualizado` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `combos_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `orden_combos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orden_id` int NOT NULL,
	`combo_id` int NOT NULL,
	`nombre` varchar(100) NOT NULL,
	`cantidad` int NOT NULL,
	`precio_unitario` decimal(10,2) NOT NULL,
	CONSTRAINT `orden_combos_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
-- orden_detalle pasa a tener un id propio: la misma planta puede ir suelta y dentro de un combo.
-- Primero el índice nuevo, así la foreign key de ordenes_id nunca se queda sin índice.
CREATE INDEX `idx_orden_detalle_orden_planta` ON `orden_detalle` (`ordenes_id`,`plantas_id`);--> statement-breakpoint
ALTER TABLE `orden_detalle` DROP PRIMARY KEY, ADD `id` int AUTO_INCREMENT NOT NULL FIRST, ADD PRIMARY KEY(`id`), ADD `orden_combo_id` int;--> statement-breakpoint
ALTER TABLE `combo_imagenes` ADD CONSTRAINT `combo_imagenes_combo_id_combos_id_fk` FOREIGN KEY (`combo_id`) REFERENCES `combos`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `combo_items` ADD CONSTRAINT `combo_items_combo_id_combos_id_fk` FOREIGN KEY (`combo_id`) REFERENCES `combos`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `combo_items` ADD CONSTRAINT `combo_items_planta_id_plantas_id_fk` FOREIGN KEY (`planta_id`) REFERENCES `plantas`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `orden_combos` ADD CONSTRAINT `orden_combos_orden_id_ordenes_id_fk` FOREIGN KEY (`orden_id`) REFERENCES `ordenes`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `fk_combo_imagenes_combo_idx` ON `combo_imagenes` (`combo_id`);--> statement-breakpoint
CREATE INDEX `fk_combo_items_planta_idx` ON `combo_items` (`planta_id`);--> statement-breakpoint
CREATE INDEX `fk_orden_combos_orden_idx` ON `orden_combos` (`orden_id`);--> statement-breakpoint
ALTER TABLE `orden_detalle` ADD CONSTRAINT `orden_detalle_orden_combo_id_orden_combos_id_fk` FOREIGN KEY (`orden_combo_id`) REFERENCES `orden_combos`(`id`) ON DELETE no action ON UPDATE no action;