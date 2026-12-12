CREATE TABLE `familias` (
	`nombre` varchar(100) NOT NULL,
	`imagen` varchar(255) NOT NULL,
	`actualizado` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `familias_nombre` PRIMARY KEY(`nombre`)
);
