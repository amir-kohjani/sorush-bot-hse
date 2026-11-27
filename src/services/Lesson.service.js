const logger = require('../../utils/logger');
const SendMessageService = require('./SendMessage.service')
const LessonReop = require("../repository/Lesson.repository")
const ApiHandler = require('./api')
const ScoreRepo = require('../repository/Score.repository')
const QuestionRepo = require('../repository/Question.repository')
class LessonService {
    constructor(db) {
        this.db = db;
        this.apiHandler = new ApiHandler;
        this.sendMessageService = new SendMessageService(db);
        this.lessonRepo = new LessonReop(db)
        this.scoreRepo = new ScoreRepo(db)
        this.questionRepo = new QuestionRepo(db)
        this.LESSONS = []
    }
    async getDailyLessondsFromDB() {
        try {
            const lessons = await this.lessonRepo.getDailyLesson()
            if (!lessons)
                return false
            this.LESSONS = lessons
            return this.LESSONS;
        } catch (err) {
            logger.error(`[Lesson] Get Daily Lesson Error : ${err}`)
        }
    }
    async getLesson(lessonId) {
        try {
            const lesson = await this.lessonRepo.getLesson(lessonId)
            if (!lesson)
                return false
            return lesson;
        } catch (err) {
            logger.error(`[Lesson] Get Lesson Error : ${err}`)
        }
    }
    async sendEducationalFile(chatId, file) {
        let method;
        const body = {
            chat_id: chatId,
            caption: file?.caption || ""
        };

        switch (file.type) {
            case "photo":
                method = "sendPhoto";
                body.photo = file.file_id;
                break;
            case "video":
                method = "sendVideo";
                body.video = file.file_id;
                break;
            case "audio":
                method = "sendAudio";
                body.audio = file.file_id;
                break;
            case "document":
            default:
                method = "sendDocument";
                body.document = file.file_id;
                break;
        }

        return this.apiHandler.api(method, body);
    }

    async sendLesson(chatId, lesson, { withQuiz = true } = {}) {
        // await this.sendMessage(chatId, LESSON.text);
        if (lesson.file_id) {
            try {
                await this.sendEducationalFile(chatId, lesson);
            } catch (err) {
                console.error("File send error:", err);
            }
            await new Promise(r => setTimeout(r, 1000))
        }
        if (!withQuiz) return;
        await this.sendMessageService.sendMessage(
            chatId,
            "👇 آماده‌ای؟ آزمون رو شروع کن:",
            {
                inline_keyboard: [
                    [{ text: "🚀 شروع آزمون", callback_data: `start_quiz:${lesson.id}` }]
                ]
            }
        );
    }

    // -------------------------
    // دروس پیش‌فرض
    // -------------------------
    async getDefaultLessons() {
        try {
            return await this.lessonRepo.getDefaultLessons();
        } catch (err) {
            logger.error(`[Lesson] Get Default Lessons Error : ${err}`)
            return [];
        }
    }

    // نمایش منوی دروس پیش‌فرض به صورت دکمه‌های شیشه‌ای (inline)
    async sendDefaultLessonsMenu(chatId, username, text = "📚 یکی از دروس زیر را انتخاب کنید:") {
        const lessons = await this.getDefaultLessons();
        if (lessons.length === 0) {
            return this.sendMessageService.sendMessage(chatId, "هنوز درسی تعریف نشده است.");
        }
        let scores = {};
        try {
            scores = await this.scoreRepo.getUserScoresMap(username);
        } catch (err) {
            logger.error(`[Lesson] Get User Scores Error : ${err}`)
        }
        const inline_keyboard = lessons.map(l => [{
            text: `${scores[l.id] !== undefined ? "✅" : "📘"} ${l.name}`,
            callback_data: `default_lesson:${l.id}`
        }]);
        return this.sendMessageService.sendMessage(chatId, text, { inline_keyboard });
    }

    // باز کردن یک درس پیش‌فرض: فایل آموزشی + دکمه شروع آزمون
    async openDefaultLesson(chatId, lessonId) {
        const lesson = await this.lessonRepo.getLesson(lessonId);
        if (!lesson || !lesson.is_default) return false;

        const questions = await this.questionRepo.getQuestion(lessonId);
        if (!lesson.file_id && questions.length === 0) {
            await this.sendMessageService.sendMessage(
                chatId,
                `📭 محتوای درس «${lesson.name}» هنوز آماده نشده است.\nبه زودی اضافه می‌شود.`,
                { inline_keyboard: [[{ text: "🔙 بازگشت به دروس", callback_data: "default_lessons_menu" }]] }
            );
            return true;
        }
        await this.sendLesson(
            chatId,
            { ...lesson, caption: lesson.caption || lesson.name },
            { withQuiz: questions.length > 0 }
        );
        return true;
    }

    async setDefaultLessonFile(lessonId, fileId, type, caption) {
        try {
            return await this.lessonRepo.updateDefaultLessonFile(lessonId, fileId, type, caption);
        } catch (err) {
            logger.error(`[Lesson] Set Default Lesson File Error : ${err}`)
        }
    }

    async existLesson(lesson_id) {
        try {
            const result = await this.lessonRepo.existLesson(lesson_id)
            return result;
        } catch (err) {
            logger.error("[Lesson] Exist Lesson Error :", err);
        }
    }
}

module.exports = LessonService;