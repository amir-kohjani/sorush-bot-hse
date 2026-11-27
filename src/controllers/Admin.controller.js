// src/controllers/Admin.controller.js
const AdminService = require('../services/Admin.service');
const LessonService = require('../services/Lesson.service');
const AdminStates = require('../states/AdminState');
const UserService = require('../services/User.service')
const SendMessageService = require('../services/SendMessage.service');
const ExportService = require('../services/Export.service');
class AdminController {
    constructor(db) {
        this.db = db;
        this.adminService = new AdminService(db);
        this.lessonService = new LessonService(db);
        this.adminStates = new AdminStates(db);
        this.userService = new UserService(db);
        this.sendMessageService = new SendMessageService(db);
        this.exportService = new ExportService(db);
    }



    // -------------------------
    // منوی اصلی ادمین
    // -------------------------
    async showAdminMenu(chatId) {
        await this.sendMessageService.sendMessage(
            chatId,
            `👨‍💼 پنل مدیریت\n\n` +
            `لطفاً یکی از گزینه‌ها را انتخاب کنید:`,
            {
                inline_keyboard: [
                    [{ text: "📚 آپلود درس جدید", callback_data: "admin_upload_lesson" }],
                    [{ text: "❓ افزودن سؤال", callback_data: "admin_add_question" }],
                    [{ text: "📌 دروس پیش‌فرض", callback_data: "admin_default_lessons" }],
                    [{ text: "📢 ارسال هشدار آزمون", callback_data: "admin_send_alert" }],
                    [{ text: "📊 آمار ربات", callback_data: "admin_stats" }],
                    [{ text: "📥 خروجی Excel", callback_data: "admin_export_excel" }],
                    [{ text: "👷‍♂️ ثبت کاربر جدید", callback_data: "admin_add_user" }]
                ]
            }
        );
    }

    // -------------------------
    // پردازش پیام‌های ادمین
    // -------------------------
    async handleMessage(message) {
        const chatId = message.chat.id;
        const username = message.from?.username;

        if (!(await this.adminService.isAdmin(username))) {
            return false; // ادمین نیست
        }

        const state = await this.adminStates.getState(chatId);

        // اگر حالت خاصی ندارد → منو
        if (!state) {
            await this.showAdminMenu(chatId);
            return true;
        }

        // بر اساس حالت فعلی
        switch (state.state) {
            case 'wait_lesson_file':
                return this.handleLessonFile(message, state);
            case 'wait_lesson_name':
                return this.handleLessonName(message, state);
            case 'wait_lesson_jobCategory':
                return this.handleLessonJobCategory(message, state);
            case 'wait_question_text':
                return this.handleQuestionText(message, state);
            case 'wait_question_options':
                return this.handleQuestionOptions(message, state);
            case 'wait_question_correct':
                return this.handleQuestionCorrect(message, state);
            case 'wait_alert_lesson':
                return this.handleAlertLesson(message, state);
            case 'wait_phone_user':
                return this.handleGetPhoneUSer(message, state);
            case 'wait_lesson_durationTraining':
                return this.handleLessonDurationTraining(message, state);
            case 'wait_default_file':
                return this.handleDefaultLessonFile(message, state);
            default:
                await this.adminStates.clearState(chatId);
                await this.showAdminMenu(chatId);
                return true;
        }
    }

    // ============================================
    // 📚 آپلود درس
    // ============================================

    async handleLessonFile(message, state) {
        const chatId = message.chat.id;

        // اگر فایل ارسال شده
        if (message.photo || message.video || message.document) {
            let file_id, type;

            if (message.photo) {
                // بزرگ‌ترین سایز
                const photo = message.photo[message.photo.length - 1];
                file_id = photo.file_id;
                type = 'photo';
            } else if (message.video) {
                file_id = message.video.file_id;
                type = 'video';
            } else if (message.document) {
                file_id = message.document.file_id;
                type = 'document';
            }

            await this.adminStates.setState(chatId, 'wait_lesson_name', {
                file_id,
                type
            });

            await this.sendMessageService.sendMessage(
                chatId,
                `✅ فایل دریافت شد (${type}).\n\n` +
                `حالا نام درس را ارسال کنید (مثلاً: اصول ایمنی کارگاه):`
            );
            return true;
        }

        // اگر متن ارسال شد (نه فایل)
        await this.sendMessageService.sendMessage(
            chatId,
            `⚠️ لطفاً یک فایل (عکس، ویدیو یا PDF) ارسال کنید.\n` +
            `برای انصراف /cancel را بزنید.`
        );
        return true;
    }

    async handleLessonName(message, state) {
        const chatId = message.chat.id;
        const name = message.text?.trim();

        if (!name) {
            await this.sendMessageService.sendMessage(chatId, 'لطفاً نام درس را به صورت متن ارسال کنید.');
            return true;
        }

        await this.adminStates.setState(chatId, 'wait_lesson_jobCategory', {
            ...state.data,
            name
        });

        await this.sendMessageService.sendMessage(
            chatId,
            `✅ نام درس ثبت شد: «${name}»\n\n` +
            `حالا گروه شغلی درس مورد نظر را وارد نمایید.\n` +
            `دقت مایید دسته بندی شغلی باید یکی از این دو مورد باشد : اجرایی / اداری`
        );
        return true;
    }

    async handleLessonJobCategory(message, state) {
        const chatId = message.chat.id;
        const text = message.text?.trim();
        const { file_id, type, name } = state.data;
        if (!this.reviewJobCategory(text)) {
            await this.sendMessageService.sendMessage(chatId, "مقدار دسته بندی شغلی را  صحیح وارد نمایید!", {
                inline_keyboard: [
                    [{ text: "📚 آپلود درس جدید", callback_data: "admin_upload_lesson" }]]
            })
            return true;
        }
        try {
            await this.adminStates.setState(chatId, 'wait_lesson_durationTraining', {
                ...state.data,
                jobCategory: text
            });
            await this.sendMessageService.sendMessage(
                chatId,
                `✅ دست بندی درس ثبت شد: «${text}»\n\n` +
                `حالا مدت زمان آموزش  مورد نظر را وارد نمایید.🕒\n` +
                `دقت مایید مدت زمان برحسب دقیقه می باشد!`
            );

            return true;

        } catch (err) {
            console.error(err);
            await this.sendMessageService.sendMessage(chatId, '❌ خطا در ذخیره درس.');
            await this.adminStates.clearState(chatId);
        }
        return true;
    }
    async handleLessonDurationTraining(message, state) {
        const chatId = message.chat.id;
        let durationTraining = message.text?.trim();
        const { file_id, type, name, jobCategory } = state.data;
        if (durationTraining <= 0) {
            await this.sendMessageService.sendMessage(chatId, "مقدار مدت زمان آموزشی را  صحیح وارد نمایید!", {
                inline_keyboard: [
                    [{ text: "📚 آپلود درس جدید", callback_data: "admin_upload_lesson" }]]
            })
            return true;
        }

        durationTraining = this.toEnglishDigits(durationTraining);
        console.log("🚀 ~ AdminController ~ handleLessonDurationTraining ~ durationTraining:", durationTraining)
        try {
            const lesson = await this.adminService.createLesson({
                file_id,
                type,
                name,
                jobCategory,
                durationTraining,
                chatId
            });

            await this.adminStates.clearState(chatId);

            await this.sendMessageService.sendMessage(
                chatId,
                `✅ درس با موفقیت ذخیره شد!\n\n` +
                `📚 نام: ${lesson.name}\n` +
                `🆔 شناسه: ${lesson.id}\n\n` +
                `حالا می‌توانید سؤال اضافه کنید.`,
                {
                    inline_keyboard: [
                        [{ text: "❓ افزودن سؤال", callback_data: `admin_add_question:${lesson.id}` }],
                        [{ text: "🔙 بازگشت به منو", callback_data: "admin_menu" }]
                    ]
                }
            );
        } catch (err) {
            console.error(err);
            await this.sendMessageService.sendMessage(chatId, '❌ خطا در ذخیره درس.');
            await this.adminStates.clearState(chatId);
        }
        return true;
    }

    // ============================================
    // 📌 دروس پیش‌فرض (نمایش‌داده‌شده به همه کاربران)
    // ============================================

    async showDefaultLessons(chatId) {
        const lessons = await this.lessonService.getDefaultLessons();
        if (lessons.length === 0) {
            await this.sendMessageService.sendMessage(
                chatId,
                '⚠️ درس پیش‌فرضی یافت نشد. فایل migrations/001_default_lessons.sql را اجرا کنید.'
            );
            return;
        }
        await this.sendMessageService.sendMessage(chatId, '📌 یک درس پیش‌فرض را انتخاب کنید:', {
            inline_keyboard: lessons.map(l => [
                { text: l.name, callback_data: `admin_default_lesson:${l.id}` }
            ]).concat([[{ text: "🔙 بازگشت", callback_data: "admin_menu" }]])
        });
    }

    async showDefaultLessonActions(chatId, lessonId) {
        const lesson = await this.lessonService.existLesson(lessonId);
        if (!lesson || !lesson.is_default) {
            await this.sendMessageService.sendMessage(chatId, '❌ درس پیش‌فرض یافت نشد.');
            return;
        }
        await this.sendMessageService.sendMessage(
            chatId,
            `📌 ${lesson.name}\n` +
            `فایل آموزشی: ${lesson.file_id ? '✅ ثبت شده' : '❌ ثبت نشده'}`,
            {
                inline_keyboard: [
                    [{ text: "📎 آپلود/تغییر فایل آموزشی", callback_data: `admin_default_file:${lesson.id}` }],
                    [{ text: "❓ افزودن سؤال", callback_data: `admin_add_question:${lesson.id}` }],
                    [{ text: "🔙 بازگشت", callback_data: "admin_default_lessons" }]
                ]
            }
        );
    }

    async startSetDefaultLessonFile(chatId, lessonId) {
        const lesson = await this.lessonService.existLesson(lessonId);
        if (!lesson || !lesson.is_default) {
            await this.sendMessageService.sendMessage(chatId, '❌ درس پیش‌فرض یافت نشد.');
            return;
        }
        await this.adminStates.setState(chatId, 'wait_default_file', { lessonId: lesson.id });
        await this.sendMessageService.sendMessage(
            chatId,
            `📎 فایل درس «${lesson.name}» را ارسال کنید (عکس، ویدیو یا PDF).\n` +
            `اگر برای فایل کپشن بنویسید، به عنوان توضیح درس ذخیره می‌شود.\n` +
            `برای انصراف /cancel را بزنید.`
        );
    }

    async handleDefaultLessonFile(message, state) {
        const chatId = message.chat.id;
        let file_id, type;
        if (message.photo) {
            file_id = message.photo[message.photo.length - 1].file_id;
            type = 'photo';
        } else if (message.video) {
            file_id = message.video.file_id;
            type = 'video';
        } else if (message.document) {
            file_id = message.document.file_id;
            type = 'document';
        } else {
            await this.sendMessageService.sendMessage(
                chatId,
                `⚠️ لطفاً یک فایل (عکس، ویدیو یا PDF) ارسال کنید.\nبرای انصراف /cancel را بزنید.`
            );
            return true;
        }

        const lesson = await this.lessonService.setDefaultLessonFile(
            state.data.lessonId, file_id, type, message.caption?.trim() || null
        );
        await this.adminStates.clearState(chatId);
        if (!lesson) {
            await this.sendMessageService.sendMessage(chatId, '❌ ذخیره فایل انجام نشد.');
            return true;
        }
        await this.sendMessageService.sendMessage(
            chatId,
            `✅ فایل درس «${lesson.name}» ذخیره شد.`,
            {
                inline_keyboard: [
                    [{ text: "❓ افزودن سؤال", callback_data: `admin_add_question:${lesson.id}` }],
                    [{ text: "📌 دروس پیش‌فرض", callback_data: "admin_default_lessons" }]
                ]
            }
        );
        return true;
    }

    // ============================================
    // ❓ افزودن سؤال
    // ============================================

    async startAddQuestion(chatId, lessonId) {
        // بررسی وجود درس
        let lesson;

        lesson = await this.lessonService.existLesson(lessonId)

        if (!lesson) {
            await this.sendMessageService.sendMessage(chatId, '❌ درسی با این شناسه یافت نشد.');
            return;
        }

        await this.adminStates.setState(chatId, 'wait_question_text', { lessonId });

        await this.sendMessageService.sendMessage(
            chatId,
            `❓ افزودن سؤال برای درس: «${lesson.name}»\n\n` +
            `متن سؤال را ارسال کنید:`
        );
    }

    async handleQuestionText(message, state) {
        const chatId = message.chat.id;
        const question = message.text?.trim();

        if (!question) {
            await this.sendMessageService.sendMessage(chatId, 'لطفاً متن سؤال را ارسال کنید.');
            return true;
        }

        await this.adminStates.setState(chatId, 'wait_question_options', {
            ...state.data,
            question
        });

        await this.sendMessageService.sendMessage(
            chatId,
            `✅ سؤال ثبت شد.\n\n` +
            `حالا ۴ گزینه را در ۴ خط جداگانه ارسال کنید:\n\n` +
            `مثال:\n` +
            `سیستم ترمز\n` +
            `رنگ دستگاه\n` +
            `شماره پلاک\n` +
            `مدل دستگاه`
        );
        return true;
    }

    async handleQuestionOptions(message, state) {
        const chatId = message.chat.id;
        const text = message.text?.trim();

        if (!text) {
            await this.sendMessageService.sendMessage(chatId, 'لطفاً ۴ گزینه را ارسال کنید.');
            return true;
        }

        const options = text.split('\n').map(o => o.trim()).filter(Boolean);

        if (options.length !== 4) {
            await this.sendMessageService.sendMessage(
                chatId,
                `⚠️ باید دقیقاً ۴ گزینه ارسال کنید. شما ${options.length} گزینه فرستادید.\n` +
                `دوباره تلاش کنید.`
            );
            return true;
        }

        await this.adminStates.setState(chatId, 'wait_question_correct', {
            ...state.data,
            options
        });

        await this.sendMessageService.sendMessage(
            chatId,
            `✅ گزینه‌ها ثبت شدند:\n\n` +
            `1️⃣ ${options[0]}\n` +
            `2️⃣ ${options[1]}\n` +
            `3️⃣ ${options[2]}\n` +
            `4️⃣ ${options[3]}\n\n` +
            `حالا شماره گزینه صحیح را ارسال کنید (1 تا 4):`
        );
        return true;
    }

    async handleQuestionCorrect(message, state) {
        const chatId = message.chat.id;
        const num = parseInt(message.text?.trim(), 10);

        if (isNaN(num) || num < 1 || num > 4) {
            await this.sendMessageService.sendMessage(
                chatId,
                '⚠️ لطفاً یک عدد بین 1 تا 4 ارسال کنید.'
            );
            return true;
        }

        const { lessonId, question, options } = state.data;
        const correctIndex = num - 1;

        try {
            await this.adminService.createQuestion({
                lessonId,
                question,
                options,
                correctIndex
            });

            await this.adminStates.clearState(chatId);

            await this.sendMessageService.sendMessage(
                chatId,
                `✅ سؤال با موفقیت ذخیره شد!\n\n` +
                `📝 سؤال: ${question}\n` +
                `✅ پاسخ صحیح: ${options[correctIndex]}`,
                {
                    inline_keyboard: [
                        [{ text: "❓ افزودن سؤال دیگر", callback_data: `admin_add_question:${lessonId}` }],
                        [{ text: "🔙 بازگشت به منو", callback_data: "admin_menu" }]
                    ]
                }
            );
        } catch (err) {
            console.error(err);
            await this.sendMessageService.sendMessage(chatId, '❌ خطا در ذخیره سؤال.');
            await this.adminStates.clearState(chatId);
        }
        return true;
    }

    // ============================================
    // 📢 ارسال هشدار آزمون
    // ============================================

    async startSendAlert(chatId) {
        const lessons = await this.adminService.getRecentLessons(10);

        if (lessons.length === 0) {
            await this.sendMessageService.sendMessage(
                chatId,
                '⚠️ هنوز درسی آپلود نکرده‌اید.'
            );
            return;
        }

        const keyboard = {
            inline_keyboard: lessons.map(lesson => [
                {
                    text: `📚 ${lesson.name} (ID: ${lesson.id})`,
                    callback_data: `admin_alert_lesson:${lesson.id}`
                }
            ]).concat([
                [{ text: "🔙 بازگشت", callback_data: "admin_menu" }]
            ])
        };

        await this.sendMessageService.sendMessage(
            chatId,
            `📢 کدام درس را برای کاربران هشدار بدهیم؟`,
            keyboard
        );
    }

    async sendAlertToAll(chatId, lessonId) {
        // دریافت اطلاعات درس
        let lesson;
        lesson = await this.lessonService.existLesson(lessonId)
        const jobCategory = lesson.job_category || '';
        console.log("🚀 ~ AdminController ~ sendAlertToAll ~ jobCategory:", jobCategory)
        if (!lesson) {
            await this.sendMessageService.sendMessage(chatId, '❌ درس یافت نشد.');
            return;
        }

        // دریافت همه کاربران
        const chatIds = await this.adminService.getUsersChatIdsByJobCategory(jobCategory);
        console.log("🚀 ~ AdminController ~ sendAlertToAll ~ chatIds:", chatIds)

        if (chatIds.length === 0) {
            await this.sendMessageService.sendMessage(chatId, '⚠️ هیچ کاربری ثبت‌نام نکرده است.');
            return;
        }

        await this.sendMessageService.sendMessage(
            chatId,
            `⏳ در حال ارسال هشدار به ${chatIds.length} کاربر...`
        );

        let success = 0;
        let failed = 0;

        for (const userChatId of chatIds) {
            try {
                await this.sendMessageService.sendMessage(
                    userChatId,
                    `📢 هشدار!\n\n` +
                    `درس جدیدی با عنوان «${lesson.name}» آپلود شد.\n` +
                    `برای مشاهده و شرکت در آزمون، روی دکمه زیر بزنید 👇`,
                    {
                        inline_keyboard: [
                            [{
                                text: "🚀 شروع درس جدید",
                                callback_data: `start_lesson:${lessonId}`
                            }]
                        ]
                    }
                );
                success++;
                // تاخیر کوچک برای جلوگیری از rate limit
                await new Promise(r => setTimeout(r, 100));
            } catch (err) {
                console.error(`Failed to send to ${userChatId}:`, err.message);
                failed++;
            }
        }

        await this.sendMessageService.sendMessage(
            chatId,
            `✅ ارسال هشدار به پایان رسید.\n\n` +
            `📤 موفق: ${success}\n` +
            `❌ ناموفق: ${failed}`,
            {
                inline_keyboard: [
                    [{ text: "🔙 بازگشت به منو", callback_data: "admin_menu" }]
                ]
            }
        );
    }

    // ============================================
    // 📊 آمار
    // ============================================

    async showStats(chatId) {
        const stats = await this.adminService.getStats();

        await this.sendMessageService.sendMessage(
            chatId,
            `📊 آمار ربات\n\n` +
            `👥 کاربران: ${stats.users_count}\n` +
            `📚 دروس: ${stats.lessons_count}\n` +
            `❓ سؤالات: ${stats.questions_count}\n` +
            `📝 آزمون‌های انجام‌شده: ${stats.scores_count}`,
            {
                inline_keyboard: [
                    [{ text: "🔙 بازگشت به منو", callback_data: "admin_menu" }]
                ]
            }
        );
    }

    // ============================================
    // 📥 خروجی Excel
    // ============================================

    async exportExcel(chatId) {
        const backKeyboard = {
            inline_keyboard: [[{ text: "🔙 بازگشت به منو", callback_data: "admin_menu" }]]
        };

        await this.sendMessageService.sendMessage(chatId, '⏳ در حال تهیه فایل Excel ...');

        const report = await this.exportService.buildScoresReport();
        if (!report) {
            await this.sendMessageService.sendMessage(chatId, '❌ خطا در تهیه فایل خروجی.', backKeyboard);
            return;
        }

        if (report.count === 0) {
            await this.sendMessageService.sendMessage(
                chatId,
                '⚠️ هنوز هیچ کاربری درسی را نگذرانده است؛ داده‌ای برای خروجی وجود ندارد.',
                backKeyboard
            );
            return;
        }

        const res = await this.sendMessageService.sendDocumentBuffer(
            chatId,
            report.buffer,
            report.filename,
            `📊 گزارش آموزش HSE\n📅 ${report.date} - ${report.time}\n🧾 تعداد ردیف: ${report.count}`,
            report.mime
        );

        if (!res?.ok) {
            console.error('exportExcel sendDocument failed:', res);
            await this.sendMessageService.sendMessage(chatId, '❌ ارسال فایل با خطا مواجه شد.', backKeyboard);
            return;
        }

        await this.sendMessageService.sendMessage(chatId, '✅ فایل ارسال شد.', backKeyboard);
    }

    async addUser(chatId) {
        await this.adminStates.setState(chatId, 'wait_phone_user');
        await this.sendMessageService.sendMessage(chatId, "شماره تلفن \n نام کاربر \n دسته بندی شغلی(اجرایی/اداری) \n نوع همکاری (قراردادی/پیمانکاری)\n عنوان شغلی \n را ارسال نمایید ")
    }

    async handleGetPhoneUSer(message, state = null) {
        const chatId = message.chat.id;
        const text = message.text?.trim();
        let phone = null;


        await this.adminStates.clearState(chatId);
        let options = text.split('\n').map(o => o.trim()).filter(Boolean);
        if (options.length != 5) {
            await this.sendMessageService.sendMessage(chatId, "!لطفا دوباره امتحان کنید ", {
                inline_keyboard: [
                    [{ text: "👷‍♂️ ثبت کاربر جدید", callback_data: "admin_add_user" }]
                ]
            })
            return true;
        }
        phone = this.normalizePhone(options[0]);
        if (!this.reviewParameters(options[2], options[3])) {
            await this.sendMessageService.sendMessage(chatId, "مقادیر دسته بندی شغلی و نوع همکاری را  صحیح وارد نمایید!", {
                inline_keyboard: [
                    [{ text: "👷‍♂️ ثبت کاربر جدید", callback_data: "admin_add_user" }]
                ]
            })
            return true;
        }
        options[0] = phone
        const existUser = await this.userService.getUserByPhone(phone)
        if (existUser) {
            await this.sendMessageService.sendMessage(chatId, "این شماره تلفن قبلا برای کاربر زیر تعریف شده است :\n" + existUser.full_name)
            return true;
        }
        const newUser = await this.userService.createUser(options);
        if (!newUser) {
            await this.sendMessageService.sendMessage(chatId, "ایجاد کاربر به مشکل برخورد\n\nبا ادمین تماس بگیرید")
            return true;
        }
        await this.sendMessageService.sendMessage(chatId, `کاربری جدید با مشخصات زیر ایجاد گردید :\n\n
            نام کاربر : ${options[1]}\nشماره تلفن کاربر : ${options[0]} \n گروه شغلی:${options[2]}\nنوع همکاری:${options[3]}\nعنوان شغلی:${options[4]}`)
        return true;
    }

    reviewJobCategory(jobCategory) {
        if (!jobCategory) return false;

        const validJobCategories = ["اجرایی", "اداری"];
        if (!validJobCategories.includes(jobCategory)) return false;

        return true;
    }
    reviewParameters(jobCategory, cooperation) {
        if (!jobCategory || !cooperation) return false;

        const validJobCategories = ["اجرایی", "اداری"];
        const validCooperations = ["قراردادی", "پیمانکار"];

        if (!validJobCategories.includes(jobCategory)) return false;
        if (!validCooperations.includes(cooperation)) return false;

        return true;
    }

    normalizePhone(phone) {
        if (!phone) return '';

        // حذف کاراکترهای غیرعددی (به جز +)
        let cleaned = this.toEnglishDigits(phone).replace(/[^\d+]/g, '');
        // حذف + از ابتدا
        if (cleaned.startsWith('+')) {
            cleaned = cleaned.substring(1);
        }

        // تبدیل 98 به 0 (ایران)
        if (cleaned.startsWith('98')) {
            cleaned = '0' + cleaned.substring(2);
        }

        // اگر با 9 شروع شد، 0 اضافه کن
        if (cleaned.startsWith('9') && cleaned.length === 10) {
            cleaned = '0' + cleaned;
        }

        return cleaned;
    }

    toEnglishDigits(str) {
        return str
            .replace(/[۰-۹]/g, d => String.fromCharCode(d.charCodeAt(0) - 0x06F0 + 48))
            .replace(/[٠-٩]/g, d => String.fromCharCode(d.charCodeAt(0) - 0x0660 + 48));
    }
}

module.exports = AdminController;