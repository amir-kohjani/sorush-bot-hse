class LessonRepository {
    constructor(db) {
        this.db = db;
    }

    async getDailyLesson() {
        const sql = "SELECT id, caption, file_id,type, chat_id FROM lessons ORDER BY created_at DESC LIMIT 1";
        const values = [];
        const result = await this.db.read(sql)

        return result.rows[0]
    }
    async getLesson(lessonId) {
        const sql = "SELECT id, name, caption, file_id, type, chat_id, is_default FROM lessons WHERE id = $1";
        const values = [lessonId];
        const result = await this.db.read(sql, values)

        return result.rows[0]
    }
    // دروس پیش‌فرض که بعد از ثبت‌نام به همه کاربران نمایش داده می‌شود
    async getDefaultLessons() {
        const sql = `SELECT id, name FROM lessons
                     WHERE is_default = TRUE
                     ORDER BY sort_order, id`;
        const result = await this.db.read(sql);
        return result.rows;
    }
    // تنظیم/تغییر فایل آموزشی یک درس پیش‌فرض
    async updateDefaultLessonFile(lessonId, fileId, type, caption = null) {
        const sql = `UPDATE lessons
                     SET file_id = $2, type = $3, caption = COALESCE($4, caption)
                     WHERE id = $1 AND is_default = TRUE
                     RETURNING id, name, file_id, type`;
        const result = await this.db.write(sql, [lessonId, fileId, type, caption]);
        return result.rows[0];
    }
    async existLesson(leeson_id) {
        const sql = 'SELECT * FROM lessons WHERE id = $1';
        const values = [leeson_id];
        const result = await this.db.read(sql, values)
        return result.rows[0]
    }
    async createLesson(file_id, type, name, jobCategory, durationTraining, chat_id) {
        const sql = `INSERT INTO lessons (file_id, type, name, job_category,duration_training,chat_id)
                 VALUES ($1, $2, $3, $4,$5,$6)
                 RETURNING *`;
        const values = [file_id, type, name, jobCategory, durationTraining, chat_id];
        const result = await this.db.write(sql, values)

        return result.rows[0]
    }
}

module.exports = LessonRepository;