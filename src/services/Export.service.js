const ExcelJS = require('exceljs');
const ScoreRepo = require('../repository/Score.repository');
const logger = require('../../utils/logger');

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

class ExportService {
    constructor(db) {
        this.scoreRepo = new ScoreRepo(db);
    }

    // تاریخ شمسی با ارقام لاتین: { date: '1405-09-03', time: '22:10' }
    jalaliNow() {
        const parts = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', {
            timeZone: 'Asia/Tehran',
            year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
        }).formatToParts(new Date());
        const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
        return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
    }

    // -------------------------
    // ساخت فایل Excel گزارش دروس گذرانده‌شده
    // ستون‌ها: ردیف | نام کامل کاربر | نام درس | امتیاز | مدت زمان آموزش درس
    // -------------------------
    async buildScoresReport() {
        try {
            const rows = await this.scoreRepo.getScoresReport();
            const { date, time } = this.jalaliNow();

            const workbook = new ExcelJS.Workbook();
            workbook.creator = 'HSE Bot';
            workbook.created = new Date();

            const sheet = workbook.addWorksheet('گزارش آموزش', {
                views: [{ rightToLeft: true, state: 'frozen', ySplit: 1 }]
            });

            sheet.columns = [
                { header: 'ردیف', key: 'index', width: 8 },
                { header: 'نام کامل کاربر', key: 'full_name', width: 28 },
                { header: 'نام درس گذرانده شده', key: 'lesson_name', width: 36 },
                { header: 'امتیاز گرفته شده در درس', key: 'score', width: 24 },
                { header: 'مدت زمان آموزش درس (دقیقه)', key: 'duration', width: 28 }
            ];

            rows.forEach((r, i) => {
                sheet.addRow({
                    index: i + 1,
                    full_name: r.full_name,
                    lesson_name: r.lesson_name,
                    score: Number(r.score),
                    duration: Number(r.duration_training)
                });
            });

            // استایل
            const thin = { style: 'thin', color: { argb: 'FFBFBFBF' } };
            const border = { top: thin, left: thin, bottom: thin, right: thin };

            sheet.eachRow((row, rowNumber) => {
                row.eachCell(cell => {
                    cell.font = { name: 'Tahoma', size: 11, bold: rowNumber === 1, color: rowNumber === 1 ? { argb: 'FFFFFFFF' } : undefined };
                    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
                    cell.border = border;
                    if (rowNumber === 1) {
                        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E78' } };
                    }
                });
            });
            sheet.getRow(1).height = 26;
            sheet.autoFilter = { from: 'A1', to: 'E1' };

            const buffer = Buffer.from(await workbook.xlsx.writeBuffer());

            return {
                buffer,
                count: rows.length,
                filename: `HSE-report-${date}.xlsx`,
                date,
                time,
                mime: XLSX_MIME
            };
        } catch (err) {
            logger.error(`[Export] Build scores report Error : ${err}`);
            return null;
        }
    }
}

module.exports = ExportService;
