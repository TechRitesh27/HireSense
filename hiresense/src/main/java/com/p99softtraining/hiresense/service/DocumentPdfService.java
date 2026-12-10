package com.p99softtraining.hiresense.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.p99softtraining.hiresense.entity.CandidateDocument;
import com.p99softtraining.hiresense.entity.DocumentSignature;
import com.p99softtraining.hiresense.enums.SignerRole;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class DocumentPdfService {

    private static final float MARGIN = 50f;
    private static final float PAGE_WIDTH = PDRectangle.A4.getWidth();
    private static final float PAGE_HEIGHT = PDRectangle.A4.getHeight();
    private static final float CONTENT_WIDTH = PAGE_WIDTH - (2 * MARGIN);
    private static final float CANVAS_WIDTH = 794f;
    private static final DateTimeFormatter TS_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm 'UTC'");
    private final ObjectMapper objectMapper = new ObjectMapper();

    public byte[] renderPdf(CandidateDocument doc, List<DocumentSignature> signatures) {
        if (doc.getLayoutJson() != null && !doc.getLayoutJson().isBlank()) {
            try {
                byte[] canvasBytes = renderCanvasLayout(doc, signatures);
                if (canvasBytes != null) return canvasBytes;
            } catch (Exception ignored) {
                // Fall back to standard text renderer if layout JSON is malformed
            }
        }
        try (PDDocument pdf = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDType1Font fontRegular = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            PDType1Font fontBold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);

            PDPage page = new PDPage(PDRectangle.A4);
            pdf.addPage(page);
            PDPageContentStream cs = new PDPageContentStream(pdf, page);

            float y = PAGE_HEIGHT - MARGIN;

            // Optional company logo (top-right)
            byte[] logoBytes = decodeBase64Image(doc.getLogoData());
            if (logoBytes != null) {
                try {
                    PDImageXObject logoImg = PDImageXObject.createFromByteArray(pdf, logoBytes, "logo");
                    float maxLogoW = 90f;
                    float maxLogoH = 38f;
                    float scale = Math.min(maxLogoW / logoImg.getWidth(), maxLogoH / logoImg.getHeight());
                    float drawW = logoImg.getWidth() * scale;
                    float drawH = logoImg.getHeight() * scale;
                    cs.drawImage(logoImg, PAGE_WIDTH - MARGIN - drawW, y - drawH + 12, drawW, drawH);
                } catch (Exception ignored) {
                    // ignore invalid logo image
                }
            }

            // Header bar
            cs.setNonStrokingColor(new Color(24, 24, 27));
            cs.beginText();
            cs.setFont(fontBold, 16);
            cs.newLineAtOffset(MARGIN, y);
            cs.showText(sanitize(doc.getCompany().getName()));
            cs.endText();

            y -= 22;
            cs.setNonStrokingColor(new Color(37, 99, 235));
            cs.beginText();
            cs.setFont(fontBold, 13);
            cs.newLineAtOffset(MARGIN, y);
            cs.showText(sanitize(doc.getTitle()));
            cs.endText();

            y -= 16;
            cs.setNonStrokingColor(new Color(100, 116, 139));
            cs.beginText();
            cs.setFont(fontRegular, 9);
            cs.newLineAtOffset(MARGIN, y);
            cs.showText("Candidate: " + sanitize(doc.getCandidate().getFullName())
                    + " (" + sanitize(doc.getCandidate().getEmail()) + ")  |  Status: " + doc.getStatus().name());
            cs.endText();

            y -= 10;
            cs.setStrokingColor(new Color(228, 228, 231));
            cs.moveTo(MARGIN, y);
            cs.lineTo(PAGE_WIDTH - MARGIN, y);
            cs.stroke();
            y -= 20;

            // Body paragraphs
            cs.setNonStrokingColor(new Color(24, 24, 27));
            String[] rawLines = (doc.getBodyText() != null ? doc.getBodyText() : "").split("\\r?\\n");
            for (String rawLine : rawLines) {
                String line = sanitize(rawLine);
                if (line.isBlank()) {
                    y -= 8;
                    if (y < MARGIN + 40) {
                        cs.close();
                        page = new PDPage(PDRectangle.A4);
                        pdf.addPage(page);
                        cs = new PDPageContentStream(pdf, page);
                        y = PAGE_HEIGHT - MARGIN;
                    }
                    continue;
                }
                boolean isHeading = line.length() < 75 && (line.matches("^\\d+\\.\\s+.*") || line.equals(line.toUpperCase()));
                PDType1Font lineFont = isHeading ? fontBold : fontRegular;
                float fontSize = isHeading ? 10.5f : 10f;
                List<String> wrapped = wrapText(line, lineFont, fontSize, CONTENT_WIDTH);
                for (String w : wrapped) {
                    if (y < MARGIN + 40) {
                        cs.close();
                        page = new PDPage(PDRectangle.A4);
                        pdf.addPage(page);
                        cs = new PDPageContentStream(pdf, page);
                        y = PAGE_HEIGHT - MARGIN;
                    }
                    cs.setNonStrokingColor(new Color(24, 24, 27));
                    cs.beginText();
                    cs.setFont(lineFont, fontSize);
                    cs.newLineAtOffset(MARGIN, y);
                    cs.showText(w);
                    cs.endText();
                    y -= 14.5f;
                }
            }

            // Ensure room for signatures block (~145px)
            if (y < MARGIN + 150) {
                cs.close();
                page = new PDPage(PDRectangle.A4);
                pdf.addPage(page);
                cs = new PDPageContentStream(pdf, page);
                y = PAGE_HEIGHT - MARGIN;
            }

            y -= 18;
            cs.setStrokingColor(new Color(228, 228, 231));
            cs.moveTo(MARGIN, y);
            cs.lineTo(PAGE_WIDTH - MARGIN, y);
            cs.stroke();
            y -= 18;

            Map<SignerRole, DocumentSignature> sigMap = signatures.stream()
                    .collect(Collectors.toMap(DocumentSignature::getSignerRole, s -> s, (a, b) -> b));

            drawSignatureBox(pdf, cs, fontBold, fontRegular, MARGIN, y, "AUTHORIZED COMPANY SIGNATORY", sigMap.get(SignerRole.COMPANY));
            drawSignatureBox(pdf, cs, fontBold, fontRegular, MARGIN + 260, y, "CANDIDATE ACCEPTANCE", sigMap.get(SignerRole.CANDIDATE));

            // Audit footer
            cs.setNonStrokingColor(new Color(113, 113, 122));
            cs.beginText();
            cs.setFont(fontRegular, 7.5f);
            cs.newLineAtOffset(MARGIN, 26);
            String sha = doc.getContentSha256() != null ? doc.getContentSha256() : "DRAFT";
            cs.showText("Document ID: " + doc.getId() + "  |  SHA-256: " + sha);
            cs.endText();

            cs.close();
            pdf.save(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new RuntimeException("Failed to generate PDF: " + e.getMessage(), e);
        }
    }

    private void drawSignatureBox(
            PDDocument pdf,
            PDPageContentStream cs,
            PDType1Font fontBold,
            PDType1Font fontRegular,
            float x,
            float topY,
            String heading,
            DocumentSignature sig
    ) throws IOException {
        cs.setNonStrokingColor(new Color(100, 116, 139));
        cs.beginText();
        cs.setFont(fontBold, 8.5f);
        cs.newLineAtOffset(x, topY);
        cs.showText(heading);
        cs.endText();

        if (sig == null) {
            cs.setNonStrokingColor(new Color(161, 161, 170));
            cs.beginText();
            cs.setFont(fontRegular, 9f);
            cs.newLineAtOffset(x, topY - 35);
            cs.showText("(Pending signature)");
            cs.endText();
            return;
        }

        byte[] imgBytes = decodeBase64Image(sig.getSignatureData());
        if (imgBytes != null) {
            try {
                PDImageXObject img = PDImageXObject.createFromByteArray(pdf, imgBytes, "sig");
                cs.drawImage(img, x, topY - 58, 130, 44);
            } catch (Exception ignored) {
                // fallback to text only if signature image cannot be decoded
            }
        }

        float textY = topY - 72;
        cs.setNonStrokingColor(new Color(24, 24, 27));
        cs.beginText();
        cs.setFont(fontBold, 9f);
        cs.newLineAtOffset(x, textY);
        cs.showText(sanitize(sig.getSignerName()));
        cs.endText();

        if (sig.getSignerTitle() != null && !sig.getSignerTitle().isBlank()) {
            textY -= 11;
            cs.setNonStrokingColor(new Color(82, 82, 91));
            cs.beginText();
            cs.setFont(fontRegular, 8f);
            cs.newLineAtOffset(x, textY);
            cs.showText(sanitize(sig.getSignerTitle()));
            cs.endText();
        }

        textY -= 11;
        cs.setNonStrokingColor(new Color(113, 113, 122));
        cs.beginText();
        cs.setFont(fontRegular, 7.5f);
        cs.newLineAtOffset(x, textY);
        cs.showText("Signed: " + (sig.getSignedAt() != null ? sig.getSignedAt().format(TS_FMT) : ""));
        cs.endText();
    }

    private byte[] renderCanvasLayout(CandidateDocument doc, List<DocumentSignature> signatures) throws IOException {
        JsonNode root = objectMapper.readTree(doc.getLayoutJson());
        JsonNode pages = root.path("pages");
        if (!pages.isArray() || pages.isEmpty()) return null;

        float scale = PAGE_WIDTH / CANVAS_WIDTH;
        Map<SignerRole, DocumentSignature> sigMap = signatures.stream()
                .collect(Collectors.toMap(DocumentSignature::getSignerRole, s -> s, (a, b) -> b));

        try (PDDocument pdf = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDType1Font fontRegular = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            PDType1Font fontBold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);

            for (JsonNode pNode : pages) {
                PDPage page = new PDPage(PDRectangle.A4);
                pdf.addPage(page);
                try (PDPageContentStream cs = new PDPageContentStream(pdf, page)) {
                    JsonNode elements = pNode.path("elements");
                    if (elements.isArray()) {
                        for (JsonNode el : elements) {
                            String type = el.path("type").asText("text");
                            float x = (float) el.path("x").asDouble(40) * scale;
                            float topY = PAGE_HEIGHT - ((float) el.path("y").asDouble(40) * scale);
                            float w = (float) el.path("width").asDouble(300) * scale;
                            float h = (float) el.path("height").asDouble(40) * scale;

                            if ("image".equals(type)) {
                                byte[] imgBytes = decodeBase64Image(el.path("imageData").asText(""));
                                if (imgBytes != null) {
                                    try {
                                        PDImageXObject img = PDImageXObject.createFromByteArray(pdf, imgBytes, "img");
                                        cs.drawImage(img, x, topY - h, w, h);
                                    } catch (Exception ignored) {}
                                }
                            } else if ("divider".equals(type)) {
                                cs.setStrokingColor(parseColor(el.path("color").asText("#d4d4d8")));
                                cs.setLineWidth(1f);
                                cs.moveTo(x, topY - (h / 2f));
                                cs.lineTo(x + w, topY - (h / 2f));
                                cs.stroke();
                            } else if ("signature".equals(type)) {
                                String roleStr = el.path("signerRole").asText("COMPANY");
                                SignerRole role = "CANDIDATE".equalsIgnoreCase(roleStr) ? SignerRole.CANDIDATE : SignerRole.COMPANY;
                                String heading = el.path("text").asText(role == SignerRole.COMPANY ? "AUTHORIZED COMPANY SIGNATORY" : "CANDIDATE ACCEPTANCE");
                                drawSignatureBox(pdf, cs, fontBold, fontRegular, x, topY, sanitize(heading), sigMap.get(role));
                            } else if ("table".equals(type)) {
                                drawTableElement(cs, el, fontBold, fontRegular, x, topY, w, h, scale);
                            } else if ("columns".equals(type)) {
                                drawColumnsElement(cs, el, fontBold, fontRegular, x, topY, w, h, scale);
                            } else if ("list".equals(type)) {
                                drawListElement(cs, el, fontRegular, x, topY, w, h, scale);
                            } else if ("box".equals(type)) {
                                Color bg = parseColor(el.path("bgColor").asText("#f4f4f5"));
                                Color border = parseColor(el.path("borderColor").asText("#d4d4d8"));
                                cs.setNonStrokingColor(bg);
                                cs.addRect(x, topY - h, w, h);
                                cs.fill();
                                cs.setStrokingColor(border);
                                cs.setLineWidth(0.8f);
                                cs.addRect(x, topY - h, w, h);
                                cs.stroke();
                                String rawText = el.path("text").asText("");
                                if (!rawText.isBlank()) {
                                    float fontSize = (float) el.path("fontSize").asDouble(11) * scale;
                                    drawWrappedBlock(cs, rawText, fontRegular, fontSize, parseColor(el.path("color").asText("#18181b")),
                                            el.path("align").asText("left"), x + 8, topY - 6, w - 16, h - 12);
                                }
                            } else {
                                boolean bold = "bold".equalsIgnoreCase(el.path("fontWeight").asText("normal")) || "heading".equals(type);
                                PDType1Font font = bold ? fontBold : fontRegular;
                                float fontSize = (float) el.path("fontSize").asDouble("heading".equals(type) ? 18 : 11) * scale;
                                Color textColor = parseColor(el.path("color").asText("#18181b"));
                                String align = el.path("align").asText("left");
                                String rawText = el.path("text").asText("");
                                drawWrappedBlock(cs, rawText, font, fontSize, textColor, align, x, topY, w, h);
                            }
                        }
                    }

                    // Audit footer
                    cs.setNonStrokingColor(new Color(113, 113, 122));
                    cs.beginText();
                    cs.setFont(fontRegular, 7.5f);
                    cs.newLineAtOffset(MARGIN, 22);
                    String sha = doc.getContentSha256() != null ? doc.getContentSha256() : "DRAFT";
                    cs.showText("Document ID: " + doc.getId() + "  |  SHA-256: " + sha);
                    cs.endText();
                }
            }
            pdf.save(out);
            return out.toByteArray();
        }
    }

    private void drawWrappedBlock(
            PDPageContentStream cs, String rawText, PDType1Font font, float fontSize,
            Color textColor, String align, float x, float topY, float w, float h
    ) throws IOException {
        String[] lines = (rawText != null ? rawText : "").split("\\r?\\n");
        float cursorY = topY - fontSize;
        for (String line : lines) {
            String clean = sanitize(line);
            if (clean.isBlank()) {
                cursorY -= fontSize * 0.8f;
                continue;
            }
            for (String wrapped : wrapText(clean, font, fontSize, Math.max(30f, w))) {
                if (cursorY < topY - h - fontSize) break;
                float textWidth = font.getStringWidth(wrapped) / 1000f * fontSize;
                float drawX = x;
                if ("center".equalsIgnoreCase(align)) drawX = x + Math.max(0f, (w - textWidth) / 2f);
                else if ("right".equalsIgnoreCase(align)) drawX = x + Math.max(0f, w - textWidth);
                cs.setNonStrokingColor(textColor);
                cs.beginText();
                cs.setFont(font, fontSize);
                cs.newLineAtOffset(drawX, cursorY);
                cs.showText(wrapped);
                cs.endText();
                cursorY -= fontSize * 1.35f;
            }
        }
    }

    private void drawTableElement(
            PDPageContentStream cs, JsonNode el, PDType1Font fontBold, PDType1Font fontRegular,
            float x, float topY, float w, float h, float scale
    ) throws IOException {
        JsonNode rows = el.path("rows");
        if (!rows.isArray() || rows.isEmpty()) return;
        int rowCount = rows.size();
        int colCount = 0;
        for (JsonNode r : rows) {
            if (r.isArray()) colCount = Math.max(colCount, r.size());
        }
        if (colCount == 0) return;

        float rowH = h / rowCount;
        float colW = w / colCount;
        float fontSize = (float) el.path("fontSize").asDouble(11) * scale;
        Color borderColor = parseColor(el.path("borderColor").asText("#d4d4d8"));
        Color headerBg = parseColor(el.path("headerBg").asText("#f4f4f5"));
        Color textColor = parseColor(el.path("color").asText("#18181b"));

        for (int r = 0; r < rowCount; r++) {
            float cellTop = topY - (r * rowH);
            JsonNode rowNode = rows.get(r);
            for (int c = 0; c < colCount; c++) {
                float cellX = x + (c * colW);
                if (r == 0) {
                    cs.setNonStrokingColor(headerBg);
                    cs.addRect(cellX, cellTop - rowH, colW, rowH);
                    cs.fill();
                }
                cs.setStrokingColor(borderColor);
                cs.setLineWidth(0.6f);
                cs.addRect(cellX, cellTop - rowH, colW, rowH);
                cs.stroke();

                String cellText = (rowNode.isArray() && c < rowNode.size()) ? rowNode.get(c).asText("") : "";
                PDType1Font f = r == 0 ? fontBold : fontRegular;
                drawWrappedBlock(cs, cellText, f, fontSize, textColor, "left", cellX + 4, cellTop - 3, colW - 8, rowH - 6);
            }
        }
    }

    private void drawColumnsElement(
            PDPageContentStream cs, JsonNode el, PDType1Font fontBold, PDType1Font fontRegular,
            float x, float topY, float w, float h, float scale
    ) throws IOException {
        JsonNode cols = el.path("columns");
        if (!cols.isArray() || cols.isEmpty()) return;
        int count = cols.size();
        float gap = 12f * scale;
        float colW = (w - gap * (count - 1)) / count;
        float fontSize = (float) el.path("fontSize").asDouble(11) * scale;
        Color textColor = parseColor(el.path("color").asText("#18181b"));

        for (int i = 0; i < count; i++) {
            float colX = x + i * (colW + gap);
            JsonNode colNode = cols.get(i);
            String title = colNode.path("title").asText("");
            String content = colNode.path("content").asText("");
            float offset = 0f;
            if (!title.isBlank()) {
                drawWrappedBlock(cs, title, fontBold, fontSize + 1f, textColor, "left", colX, topY, colW, 24f);
                offset = fontSize * 1.8f;
            }
            drawWrappedBlock(cs, content, fontRegular, fontSize, textColor, "left", colX, topY - offset, colW, Math.max(20f, h - offset));
        }
    }

    private void drawListElement(
            PDPageContentStream cs, JsonNode el, PDType1Font fontRegular,
            float x, float topY, float w, float h, float scale
    ) throws IOException {
        JsonNode items = el.path("items");
        if (!items.isArray() || items.isEmpty()) return;
        boolean ordered = el.path("ordered").asBoolean(false);
        float fontSize = (float) el.path("fontSize").asDouble(11) * scale;
        Color textColor = parseColor(el.path("color").asText("#18181b"));

        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < items.size(); i++) {
            String prefix = ordered ? (i + 1) + ". " : "* ";
            sb.append(prefix).append(items.get(i).asText("")).append("\n");
        }
        drawWrappedBlock(cs, sb.toString(), fontRegular, fontSize, textColor, "left", x, topY, w, h);
    }

    private Color parseColor(String hex) {
        try {
            if (hex != null && hex.startsWith("#") && hex.length() == 7) {
                return Color.decode(hex);
            }
        } catch (Exception ignored) {}
        return new Color(24, 24, 27);
    }

    private byte[] decodeBase64Image(String dataUrl) {
        if (dataUrl == null || dataUrl.isBlank()) return null;
        try {
            String base64 = dataUrl.contains(",") ? dataUrl.substring(dataUrl.indexOf(',') + 1) : dataUrl;
            return Base64.getDecoder().decode(base64.trim());
        } catch (Exception e) {
            return null;
        }
    }

    private List<String> wrapText(String text, PDType1Font font, float fontSize, float maxWidth) throws IOException {
        List<String> lines = new ArrayList<>();
        String[] words = text.split("\\s+");
        StringBuilder current = new StringBuilder();
        for (String word : words) {
            String candidate = current.isEmpty() ? word : current + " " + word;
            float width = font.getStringWidth(candidate) / 1000f * fontSize;
            if (width > maxWidth && !current.isEmpty()) {
                lines.add(current.toString());
                current = new StringBuilder(word);
            } else {
                current = new StringBuilder(candidate);
            }
        }
        if (!current.isEmpty()) {
            lines.add(current.toString());
        }
        return lines;
    }

    private String sanitize(String input) {
        if (input == null) return "";
        // WinAnsiEncoding-safe cleanup for Helvetica Standard14 font
        return input
                .replace('\u2014', '-')
                .replace('\u2013', '-')
                .replace('\u2018', '\'')
                .replace('\u2019', '\'')
                .replace('\u201c', '"')
                .replace('\u201d', '"')
                .replace('\u2022', '*')
                .replace('\u20b9', 'R')
                .replaceAll("[^\\x20-\\x7E\\xA0-\\xFF]", " ");
    }
}
