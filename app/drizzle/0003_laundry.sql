CREATE TABLE "laundry_bookings" (
	"room" varchar NOT NULL,
	"day" date NOT NULL,
	"hour" smallint NOT NULL,
	"machine" smallint NOT NULL,
	"username" varchar NOT NULL,
	CONSTRAINT "laundry_bookings_day_hour_room_machine_pk" PRIMARY KEY("day","hour","room","machine")
);
--> statement-breakpoint
CREATE TABLE "laundry_changes" (
	"id" varchar(24) PRIMARY KEY NOT NULL,
	"room" varchar NOT NULL,
	"day" date NOT NULL,
	"hour" smallint NOT NULL,
	"machine" smallint NOT NULL,
	"username" varchar NOT NULL,
	"action" varchar NOT NULL,
	"changed_by" varchar NOT NULL,
	"changed_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "laundry_faults" (
	"id" varchar(24) PRIMARY KEY NOT NULL,
	"room" varchar NOT NULL,
	"kind" varchar NOT NULL,
	"machine" smallint NOT NULL,
	"note" text NOT NULL,
	"started_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"fixed_at" timestamp (3) with time zone
);
--> statement-breakpoint
CREATE TABLE "laundry_statistics" (
	"room" varchar NOT NULL,
	"day" date NOT NULL,
	"hour" smallint NOT NULL,
	"machine" smallint NOT NULL,
	"person" smallint NOT NULL,
	CONSTRAINT "laundry_statistics_day_hour_room_machine_pk" PRIMARY KEY("day","hour","room","machine")
);
--> statement-breakpoint
CREATE UNIQUE INDEX "laundry_faults_open_unique" ON "laundry_faults" USING btree ("room","kind","machine") WHERE fixed_at IS NULL;