package com.project.iread_back.service;

import com.project.iread_back.controller.response.ConsultedWordResponse;
import com.project.iread_back.controller.response.StoryResultsResponse;
import com.project.iread_back.controller.response.StudentResultResponse;
import org.apache.poi.ss.usermodel.BorderStyle;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.FillPatternType;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.HorizontalAlignment;
import org.apache.poi.ss.usermodel.IndexedColors;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.VerticalAlignment;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.stream.Collectors;

/**
 * Escribe los resultados de una historia en un libro de Excel para que el docente los guarde
 * o los pase a su registro: un resumen de la clase y una fila por estudiante.
 */
@Component
public class ResultsSpreadsheet {

    private static final String[] HEADERS = {
            "N.°", "Estudiante", "Puntaje", "Correctas", "Preguntas", "Estado",
            "Palabras consultadas", "Empezó", "Terminó"};
    /** Ancho de cada columna en caracteres. */
    private static final int[] WIDTHS = {6, 30, 10, 11, 11, 22, 40, 18, 18};
    private static final DateTimeFormatter EXPORTED_AT = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    public byte[] write(StoryResultsResponse results, ZoneId zone, Instant exportedAt) {
        try (Workbook book = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Styles styles = new Styles(book);
            Sheet sheet = book.createSheet("Resultados");
            for (int i = 0; i < WIDTHS.length; i++) {
                sheet.setColumnWidth(i, WIDTHS[i] * 256);
            }

            int r = 0;
            text(sheet.createRow(r++), 0, results.title(), styles.title);
            text(sheet.createRow(r++), 0,
                    "Exportado el " + EXPORTED_AT.format(exportedAt.atZone(zone)), styles.muted);
            r++;

            r = summary(sheet, r, "Estudiantes", results.totalStudents(), styles);
            r = summary(sheet, r, "Terminaron", results.finishedStudents(), styles);
            Row average = sheet.createRow(r++);
            text(average, 0, "Promedio de la clase (de " + results.maxScore() + ")", styles.label);
            if (results.averageScore() == null) {
                text(average, 3, "—", styles.plain);
            } else {
                number(average, 3, results.averageScore().doubleValue(), styles.plain);
            }
            Row words = sheet.createRow(r++);
            text(words, 0, "Palabras más consultadas", styles.label);
            text(words, 3, results.mostConsultedWords().isEmpty()
                    ? "Ninguna"
                    : wordList(results.mostConsultedWords()), styles.plain);
            r++;

            int headerRow = r;
            Row header = sheet.createRow(r++);
            for (int i = 0; i < HEADERS.length; i++) {
                text(header, i, HEADERS[i], styles.header);
            }
            if (results.students().isEmpty()) {
                text(sheet.createRow(r++), 1, "Ningún estudiante respondió esta historia.", styles.muted);
            }
            int n = 1;
            for (StudentResultResponse student : results.students()) {
                Row row = sheet.createRow(r++);
                number(row, 0, n++, styles.cell);
                text(row, 1, student.studentName(), styles.cell);
                if (student.finished()) {
                    number(row, 2, student.score().doubleValue(), styles.cell);
                    number(row, 3, student.correctCount(), styles.cell);
                } else {
                    text(row, 2, "", styles.cell);
                    text(row, 3, "", styles.cell);
                }
                number(row, 4, student.totalQuestions(), styles.cell);
                text(row, 5, status(student), styles.cell);
                text(row, 6, student.consultedWords().isEmpty()
                        ? "Ninguna"
                        : wordList(student.consultedWords()), styles.wrapped);
                dateTime(row, 7, student.startedAt(), zone, styles);
                dateTime(row, 8, student.finishedAt(), zone, styles);
            }

            // El docente puede ordenar o filtrar la tabla sin perder de vista los encabezados.
            sheet.createFreezePane(0, headerRow + 1);
            if (!results.students().isEmpty()) {
                sheet.setAutoFilter(new CellRangeAddress(headerRow, r - 1, 0, HEADERS.length - 1));
            }

            book.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException("No se pudo generar el Excel de resultados", e);
        }
    }

    private static String status(StudentResultResponse student) {
        if (!student.finished()) {
            return "Respondiendo";
        }
        return student.timeUp() ? "Se le acabó el tiempo" : "Terminó";
    }

    private static String wordList(List<ConsultedWordResponse> words) {
        return words.stream()
                .map(w -> w.word() + " (" + w.count() + ")")
                .collect(Collectors.joining(", "));
    }

    private static int summary(Sheet sheet, int r, String label, int value, Styles styles) {
        Row row = sheet.createRow(r);
        text(row, 0, label, styles.label);
        number(row, 3, value, styles.plain);
        return r + 1;
    }

    private static void text(Row row, int column, String value, CellStyle style) {
        Cell cell = row.createCell(column);
        cell.setCellValue(value);
        cell.setCellStyle(style);
    }

    private static void number(Row row, int column, double value, CellStyle style) {
        Cell cell = row.createCell(column);
        cell.setCellValue(value);
        cell.setCellStyle(style);
    }

    private static void dateTime(Row row, int column, Instant value, ZoneId zone, Styles styles) {
        Cell cell = row.createCell(column);
        cell.setCellStyle(styles.dateTime);
        if (value != null) {
            cell.setCellValue(LocalDateTime.ofInstant(value, zone));
        }
    }

    /** Estilos del libro (Excel limita cuántos se pueden crear, por eso se comparten). */
    private static final class Styles {

        final CellStyle title;
        final CellStyle muted;
        final CellStyle label;
        final CellStyle plain;
        final CellStyle header;
        final CellStyle cell;
        final CellStyle wrapped;
        final CellStyle dateTime;

        Styles(Workbook book) {
            Font titleFont = book.createFont();
            titleFont.setBold(true);
            titleFont.setFontHeightInPoints((short) 16);
            title = book.createCellStyle();
            title.setFont(titleFont);

            Font mutedFont = book.createFont();
            mutedFont.setColor(IndexedColors.GREY_50_PERCENT.getIndex());
            muted = book.createCellStyle();
            muted.setFont(mutedFont);

            Font bold = book.createFont();
            bold.setBold(true);
            label = book.createCellStyle();
            label.setFont(bold);

            plain = book.createCellStyle();
            plain.setAlignment(HorizontalAlignment.LEFT);

            header = bordered(book);
            header.setFont(bold);
            header.setFillForegroundColor(IndexedColors.PALE_BLUE.getIndex());
            header.setFillPattern(FillPatternType.SOLID_FOREGROUND);

            cell = bordered(book);

            wrapped = bordered(book);
            wrapped.setWrapText(true);

            dateTime = bordered(book);
            dateTime.setDataFormat(book.getCreationHelper().createDataFormat().getFormat("dd/mm/yyyy hh:mm"));
        }

        private static CellStyle bordered(Workbook book) {
            CellStyle style = book.createCellStyle();
            style.setBorderBottom(BorderStyle.THIN);
            style.setBottomBorderColor(IndexedColors.GREY_25_PERCENT.getIndex());
            style.setVerticalAlignment(VerticalAlignment.TOP);
            return style;
        }
    }
}
