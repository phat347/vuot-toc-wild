CREATE TABLE `wild_rounds` (
	`ticket` text PRIMARY KEY NOT NULL,
	`started` integer NOT NULL,
	`finished` integer,
	`nickname` text,
	`score` integer
);
--> statement-breakpoint
CREATE INDEX `wild_leaders` ON `wild_rounds` (`score`,`finished`);--> statement-breakpoint
CREATE INDEX `wild_expiry` ON `wild_rounds` (`finished`,`started`);