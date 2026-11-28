-- Daily Work Update & Monthly Summary tables

CREATE TABLE "daily_updates" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "business_date" DATE NOT NULL,
    "submission_count" INTEGER NOT NULL DEFAULT 1,
    "edit_count" INTEGER NOT NULL DEFAULT 0,
    "total_hours" DECIMAL(4,2) NOT NULL,
    "is_half_leave" BOOLEAN NOT NULL DEFAULT false,
    "is_sick_leave" BOOLEAN NOT NULL DEFAULT false,
    "is_other_leave" BOOLEAN NOT NULL DEFAULT false,
    "leave_note" VARCHAR(250),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daily_updates_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "update_entries" (
    "id" SERIAL NOT NULL,
    "daily_update_id" INTEGER NOT NULL,
    "submission_no" INTEGER NOT NULL DEFAULT 1,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "hours" DECIMAL(4,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "update_entries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "monthly_user_summary" (
    "user_id" INTEGER NOT NULL,
    "month" CHAR(7) NOT NULL,
    "total_hours" DECIMAL(6,2) NOT NULL,
    "half_leave_hours" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "sick_leave_hours" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "other_leave_hours" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "monthly_user_summary_pkey" PRIMARY KEY ("user_id","month")
);

CREATE INDEX "daily_updates_business_date_user_id_idx" ON "daily_updates"("business_date", "user_id");
CREATE UNIQUE INDEX "daily_updates_user_id_business_date_key" ON "daily_updates"("user_id", "business_date");
CREATE INDEX "update_entries_daily_update_id_idx" ON "update_entries"("daily_update_id");
CREATE INDEX "monthly_user_summary_month_idx" ON "monthly_user_summary"("month");

ALTER TABLE "daily_updates"
    ADD CONSTRAINT "daily_updates_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "update_entries"
    ADD CONSTRAINT "update_entries_daily_update_id_fkey"
    FOREIGN KEY ("daily_update_id") REFERENCES "daily_updates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "monthly_user_summary"
    ADD CONSTRAINT "monthly_user_summary_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
