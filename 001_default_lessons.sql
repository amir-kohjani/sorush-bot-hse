-- دروس پیش‌فرض ربات HSE
-- چندبار اجرا کردن این فایل مشکلی ایجاد نمی‌کند (idempotent)
BEGIN;

ALTER TABLE lessons ADD COLUMN IF NOT EXISTS is_default BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE lessons ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0;

-- دروس پیش‌فرض تا زمانی که ادمین فایل آن‌ها را آپلود کند فایل ندارند
ALTER TABLE lessons ALTER COLUMN file_id DROP NOT NULL;
ALTER TABLE lessons ALTER COLUMN type DROP NOT NULL;
ALTER TABLE lessons ALTER COLUMN chat_id DROP NOT NULL;
ALTER TABLE lessons ALTER COLUMN job_category DROP NOT NULL;
ALTER TABLE lessons ALTER COLUMN duration_training DROP NOT NULL;

INSERT INTO lessons (name, is_default, sort_order)
SELECT v.name, TRUE, v.sort_order
FROM (VALUES
    ('آموزش اطفا حریق', 1),
    ('واکنش در شرایط اضطراری', 2),
    ('نحوه استفاده از وسایل حفاظت فردی', 3),
    ('بهداشت فردی و محیط', 4),
    ('کمک های اولیه', 5)
) AS v(name, sort_order)
WHERE NOT EXISTS (
    SELECT 1 FROM lessons l WHERE l.is_default = TRUE AND l.name = v.name
);

COMMIT;
