> [!WARNING]
> **Tài liệu Legacy (v4.0):** Nội dung bên dưới tham chiếu cấu trúc cũ (`CURRENT_v4_0/` / `GEM_PRESENTATION_PACKAGE_UNIFIED/`) và chỉ giữ để tham khảo lịch sử. Xem SSOT hiện hành (v4.3.0) tại [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md), [`README.md`](../README.md) và [`docs/README.md`](README.md).

# 🎬 VIDEO TUTORIAL SCRIPT

> Script hướng dẫn tạo slide với GEM System

**Thời lượng dự kiến:** 8-10 phút

---

## INTRO (0:00 - 0:30)

### Màn hình: Title card

**Voiceover:**
> Xin chào! Trong video này, tôi sẽ hướng dẫn bạn cách tạo slide bài giảng tự động chỉ trong 10 phút bằng hệ thống GEM Slide.
>
> Bạn chỉ cần có file PDF bài giảng, và hệ thống sẽ giúp bạn tạo ra slide PowerPoint hoặc Google Slides chuyên nghiệp.
>
> Hãy bắt đầu ngay!

---

## PHẦN 1: CÀI ĐẶT (0:30 - 1:30)

### Màn hình: Terminal

**Voiceover:**
> Đầu tiên, chúng ta cần cài đặt các công cụ cần thiết.
>
> Mở Terminal hoặc Command Prompt.

**Actions:**
1. Mở Terminal
2. Gõ lệnh:

```bash
node --version
```

**Voiceover:**
> Kiểm tra Node.js đã cài chưa. Cần phiên bản 18 trở lên.
>
> Nếu chưa có, tải tại nodejs.org.

3. Di chuyển vào thư mục SUPPORT:

```bash
cd GEM_PRESENTATION_PACKAGE_UNIFIED/SUPPORT
```

4. Cài đặt:

```bash
npm install
```

**Voiceover:**
> Chờ npm cài xong các dependencies. Chỉ cần làm một lần.

---

## PHẦN 2: TẠO GEMINI GEM (1:30 - 4:00)

### Màn hình: Browser - Google AI Studio

**Voiceover:**
> Bây giờ, chúng ta tạo Gemini Gem.
>
> Truy cập aistudio.google.com

**Actions:**
1. Mở browser, vào https://aistudio.google.com/
2. Click "Gems" ở menu bên trái

**Voiceover:**
> Click vào Gems, rồi click Create để tạo Gem mới.

3. Click "Create" hoặc "Tạo Gem"

**Voiceover:**
> Điền thông tin cho Gem.

4. Điền Name:
```
EDU LectureHall JSON v4.0
```

5. Điền Description:
```
Tạo outline + JSON cho bài giảng đại học
```

**Voiceover:**
> Phần quan trọng nhất là upload các file Knowledge.
>
> Mở thư mục CURRENT_v4_0

6. Click "Add files" trong phần Knowledge

**Voiceover:**
> Upload 5 file này:
> - UNIVERSAL_ACADEMIC_SPEC
> - PROMPT_TEMPLATES
> - COLOR_PALETTES
> - COLOR_SLIDES_GUIDE
> - UNIVERSAL_JSON_TO_BANANA_JSON

7. Upload lần lượt 5 files

**Voiceover:**
> Chờ upload xong, rồi click Save.

8. Click "Save"

**Voiceover:**
> Tuyệt vời! Gem đã sẵn sàng.

---

## PHẦN 3: CHẠY PIPELINE (4:00 - 6:30)

### Màn hình: Browser - Chat với Gem

**Voiceover:**
> Bây giờ, upload file bài giảng và chạy pipeline.

**Actions:**
1. Mở Gem vừa tạo
2. Click upload, chọn file PDF bài giảng

**Voiceover:**
> Upload file PDF bài giảng của bạn.

3. Gõ lệnh Stage 1:
```
RUN STAGE 1. Xuất Content Map → KU → Glossary draft → Coverage draft → FinalN.
```

**Voiceover:**
> Chạy Stage 1 để Gem phân tích nội dung.
>
> [Đợi Gem trả lời]
>
> Gem đã tạo Content Map và Knowledge Units.

4. Gõ lệnh Stage 2:
```
RUN STAGE 2. Sinh Outline Slide 01..FinalN. Mỗi slide có VISUAL LOCK.
```

**Voiceover:**
> Stage 2 tạo outline chi tiết cho từng slide.
>
> [Đợi Gem trả lời]
>
> Quan trọng: Kiểm tra Pending bằng 0. Nếu còn Pending, cần thêm slide.

5. Gõ lệnh Stage 3A:
```
RUN STAGE 3A. Xuất Universal JSON cho slides 1-12.
```

**Voiceover:**
> Stage 3A xuất JSON hoàn chỉnh.
>
> [Đợi Gem trả lời]

6. Select all JSON output, copy

**Voiceover:**
> Copy toàn bộ JSON - từ dấu ngoặc nhọn đầu đến cuối.

7. Mở text editor, paste, save as "slides.json"

**Voiceover:**
> Paste vào file mới, lưu với tên slides.json

---

## PHẦN 4: CONVERT VÀ OUTPUT (6:30 - 8:00)

### Màn hình: Terminal

**Voiceover:**
> Bước cuối: convert JSON sang slide.

**Actions:**
1. Mở Terminal, cd vào thư mục SUPPORT

```bash
cd SUPPORT
```

2. Validate JSON:

```bash
npx gem-validate slides.json
```

**Voiceover:**
> Kiểm tra JSON có hợp lệ không.
>
> Valid! Tuyệt vời.

3. Chạy pipeline:

```bash
npx gem-pipeline slides.json --target both
```

**Voiceover:**
> Chạy pipeline để convert sang cả PowerPoint và Banana JSON.
>
> [Đợi hoàn thành]
>
> Xong! Có 2 file output.

4. Show 2 output files

**Voiceover:**
> File PPTX có thể mở bằng PowerPoint.
> File Banana JSON dùng để import vào Nano Banana, rồi export sang Google Slides.

### Màn hình: PowerPoint với slide vừa tạo

5. Mở slides.pptx

**Voiceover:**
> Đây là slide đã tạo tự động. Có đầy đủ title, bullet points, diagrams, và speaker notes.

---

## OUTRO (8:00 - 8:30)

### Màn hình: Summary slide

**Voiceover:**
> Tóm lại, workflow chỉ có 4 bước:
>
> 1. Tạo Gemini Gem và upload Knowledge files
> 2. Chat với Gem: Stage 1, 2, 3A
> 3. Copy JSON và validate
> 4. Chạy gem-pipeline để convert
>
> Chỉ 10 phút, bạn đã có slide chuyên nghiệp!
>
> Xem thêm tài liệu chi tiết trong thư mục docs.
>
> Cảm ơn các bạn đã xem!

---

## 📋 B-ROLL SUGGESTIONS

| Thời điểm | B-roll |
|-----------|--------|
| 0:00 | Montage: slides đẹp, PowerPoint, Google Slides |
| 1:30 | Screen recording: Google AI Studio |
| 4:00 | Zoom vào từng phần của Gem output |
| 6:30 | Terminal với output thành công |
| 8:00 | Scroll qua các slides trong PowerPoint |

---

## 🎨 GRAPHICS NEEDED

1. **Title card:** "Tạo Slide Tự Động với GEM System"
2. **Lower thirds:** Các bước chính
3. **Callout boxes:** Highlight các phần quan trọng
4. **End card:** Links và CTA

---

## 📝 NOTES FOR EDITOR

- Tốc độ vừa phải, không quá nhanh
- Highlight cursor khi click
- Thêm zoom khi cần nhấn mạnh
- Background music nhẹ nhàng
- Transition smooth giữa các phần
