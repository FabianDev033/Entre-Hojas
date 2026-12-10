CREATE TABLE `clientes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`nombre` varchar(100) NOT NULL,
	`telefono` varchar(50),
	`direccion` text,
	CONSTRAINT `clientes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `compras` (
	`id` int AUTO_INCREMENT NOT NULL,
	`fecha` date NOT NULL,
	`proveedor` varchar(100),
	`total` decimal(10,2) NOT NULL,
	`observaciones` text,
	`anulada` boolean NOT NULL DEFAULT false,
	`stock_aplicado` boolean NOT NULL DEFAULT false,
	`version` int NOT NULL DEFAULT 1,
	CONSTRAINT `compras_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `compras_detalle` (
	`id` int AUTO_INCREMENT NOT NULL,
	`compra_id` int NOT NULL,
	`descripcion` varchar(150) NOT NULL,
	`tipo` enum('planta','maceta','insumo','herramienta','otro') NOT NULL,
	`cantidad` int NOT NULL,
	`precio_unitario` decimal(10,2) NOT NULL,
	`subtotal` decimal(10,2) NOT NULL,
	`planta_id` int,
	CONSTRAINT `compras_detalle_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `imagenes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`url` varchar(255) NOT NULL,
	`plantas_id` int NOT NULL,
	`tipo` varchar(45) NOT NULL,
	CONSTRAINT `imagenes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `monthly_statistics` (
	`month` date NOT NULL,
	`sales` decimal(12,2) NOT NULL DEFAULT '0.00',
	`orders` int unsigned NOT NULL DEFAULT 0,
	`confirmed_orders` int unsigned NOT NULL DEFAULT 0,
	`average_order_value` decimal(12,2) NOT NULL DEFAULT '0.00',
	`purchases` decimal(12,2) NOT NULL DEFAULT '0.00',
	`profit` decimal(12,2) NOT NULL DEFAULT '0.00',
	`pending_orders` int unsigned NOT NULL DEFAULT 0,
	`ready_orders` int unsigned NOT NULL DEFAULT 0,
	`shipped_orders` int unsigned NOT NULL DEFAULT 0,
	`cancelled_orders` int unsigned NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `monthly_statistics_month` PRIMARY KEY(`month`)
);
--> statement-breakpoint
CREATE TABLE `orden_detalle` (
	`plantas_id` int NOT NULL,
	`ordenes_id` int NOT NULL,
	`cantidad` int NOT NULL,
	`precio_unitario` decimal(10,2) NOT NULL,
	CONSTRAINT `orden_detalle_ordenes_id_plantas_id_pk` PRIMARY KEY(`ordenes_id`,`plantas_id`)
);
--> statement-breakpoint
CREATE TABLE `ordenes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`fecha` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`estado` enum('pendiente','listo','enviado','confirmado','cancelado') NOT NULL DEFAULT 'pendiente',
	`estado_actualizado` datetime,
	`total` decimal(10,2) NOT NULL,
	`clientes_id` int NOT NULL,
	`direccion_entrega` text,
	`detalle_ubicacion` varchar(255),
	`latitud` decimal(10,7),
	`longitud` decimal(10,7),
	`medio_pago` enum('transferencia','mercado_pago','efectivo'),
	`codigo_seguimiento` char(36) NOT NULL,
	CONSTRAINT `ordenes_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_ordenes_codigo_seguimiento` UNIQUE(`codigo_seguimiento`)
);
--> statement-breakpoint
CREATE TABLE `plantas` (
	`id` int AUTO_INCREMENT NOT NULL,
	`nombre` varchar(100) NOT NULL,
	`familia` varchar(100),
	`stock` int NOT NULL,
	`habilitado` boolean NOT NULL DEFAULT true,
	`actualizado` datetime,
	`precio` decimal(10,2) NOT NULL,
	`discount` int NOT NULL DEFAULT 0,
	`etiqueta` varchar(50),
	`etiquetas` json,
	`origen` varchar(100),
	`tipo` varchar(50),
	`iluminacion` varchar(50),
	`resistencia` varchar(50),
	`tamano` varchar(50),
	`cuidado` text,
	`petFriendly` boolean,
	`descripcion` text,
	CONSTRAINT `plantas_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`user` varchar(45) NOT NULL,
	`password` varchar(255) NOT NULL,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_users_user` UNIQUE(`user`)
);
--> statement-breakpoint
ALTER TABLE `compras_detalle` ADD CONSTRAINT `compras_detalle_compra_id_compras_id_fk` FOREIGN KEY (`compra_id`) REFERENCES `compras`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `compras_detalle` ADD CONSTRAINT `compras_detalle_planta_id_plantas_id_fk` FOREIGN KEY (`planta_id`) REFERENCES `plantas`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `imagenes` ADD CONSTRAINT `imagenes_plantas_id_plantas_id_fk` FOREIGN KEY (`plantas_id`) REFERENCES `plantas`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `orden_detalle` ADD CONSTRAINT `orden_detalle_plantas_id_plantas_id_fk` FOREIGN KEY (`plantas_id`) REFERENCES `plantas`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `orden_detalle` ADD CONSTRAINT `orden_detalle_ordenes_id_ordenes_id_fk` FOREIGN KEY (`ordenes_id`) REFERENCES `ordenes`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ordenes` ADD CONSTRAINT `ordenes_clientes_id_clientes_id_fk` FOREIGN KEY (`clientes_id`) REFERENCES `clientes`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_compras_fecha` ON `compras` (`fecha`);--> statement-breakpoint
CREATE INDEX `compra_id` ON `compras_detalle` (`compra_id`);--> statement-breakpoint
CREATE INDEX `planta_id` ON `compras_detalle` (`planta_id`);--> statement-breakpoint
CREATE INDEX `fk_imagenes_plantas_idx` ON `imagenes` (`plantas_id`);--> statement-breakpoint
CREATE INDEX `fk_orden_detalle_plantas1_idx` ON `orden_detalle` (`plantas_id`);--> statement-breakpoint
CREATE INDEX `fk_ordenes_clientes1_idx` ON `ordenes` (`clientes_id`);--> statement-breakpoint
CREATE INDEX `idx_ordenes_fecha` ON `ordenes` (`fecha`);--> statement-breakpoint
CREATE INDEX `idx_ordenes_estado_fecha` ON `ordenes` (`estado`,`fecha`);