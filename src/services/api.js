const config = require("../../utils/config");
const logger = require("../../utils/logger");
const API = `https://api.splus.ir/bot${config.TestBotToken}`;

class ApiHandler {
    constructor() {
        this.API = API
    }
    async api(method, body = null) {
        try{
            const response = await fetch(`${this.API}/${method}`, {
                method: body ? "POST" : "GET",
                headers: { "Content-Type": "application/json" },
                body: body ? JSON.stringify(body) : undefined
            });
            return response.json();
        }catch(err){
            logger.error(`[API] ERROR : ${err}`)
        }
    }

    // آپلود فایل به صورت multipart/form-data (مثلاً sendDocument)
    // fields: فیلدهای متنی (chat_id, caption, ...) | file: { field, buffer, filename, mime }
    async upload(method, fields, file) {
        try {
            const form = new FormData();
            for (const [key, value] of Object.entries(fields)) {
                if (value !== undefined && value !== null) form.append(key, String(value));
            }
            form.append(
                file.field,
                new Blob([file.buffer], { type: file.mime || "application/octet-stream" }),
                file.filename
            );

            // Content-Type (با boundary) توسط fetch تنظیم می‌شود
            const response = await fetch(`${this.API}/${method}`, {
                method: "POST",
                body: form
            });
            return response.json();
        } catch (err) {
            logger.error(`[API] UPLOAD ERROR : ${err}`)
        }
    }

}

module.exports = ApiHandler