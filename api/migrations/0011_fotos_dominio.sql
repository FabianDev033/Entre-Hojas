-- Las fotos ya subidas pasan de la dirección de prueba de R2 a la del dominio. Los archivos no se mueven.
UPDATE `imagenes` SET `url` = CONCAT('https://fotos.entre-hojas.com/', SUBSTRING(`url`, CHAR_LENGTH('https://pub-bd4fa39d02c14fdaa09e9d4c6a9aa234.r2.dev/') + 1)) WHERE `url` LIKE 'https://pub-bd4fa39d02c14fdaa09e9d4c6a9aa234.r2.dev/%';
--> statement-breakpoint
UPDATE `combo_imagenes` SET `url` = CONCAT('https://fotos.entre-hojas.com/', SUBSTRING(`url`, CHAR_LENGTH('https://pub-bd4fa39d02c14fdaa09e9d4c6a9aa234.r2.dev/') + 1)) WHERE `url` LIKE 'https://pub-bd4fa39d02c14fdaa09e9d4c6a9aa234.r2.dev/%';
--> statement-breakpoint
UPDATE `familias` SET `imagen` = CONCAT('https://fotos.entre-hojas.com/', SUBSTRING(`imagen`, CHAR_LENGTH('https://pub-bd4fa39d02c14fdaa09e9d4c6a9aa234.r2.dev/') + 1)) WHERE `imagen` LIKE 'https://pub-bd4fa39d02c14fdaa09e9d4c6a9aa234.r2.dev/%';
