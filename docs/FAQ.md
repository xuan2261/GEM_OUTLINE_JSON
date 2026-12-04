> [!WARNING]
> **Tài liệu Legacy (v4.0):** Nội dung bên dưới tham chiếu cấu trúc cũ (`CURRENT_v4_0/` / `GEM_PRESENTATION_PACKAGE_UNIFIED/`) và chỉ giữ để tham khảo lịch sử. Xem SSOT hiện hành (v4.3.0) tại [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md), [`README.md`](../README.md) và [`docs/README.md`](README.md).

# ❓ FAQ - CÂU HỎI THƯỜNG GẶP

---

## 📋 THIẾT LẬP

### Q1: Cần cài đặt gì trước khi bắt đầu?

**A:** Chỉ cần Node.js >= 18.0.0. Tải tại https://nodejs.org/

```bash
# Kiểm tra
node --version  # >= v18.0.0

# Cài đặt dependencies
cd SUPPORT && npm install
```

---

### Q2: Dùng phiên bản nào: v4.0 hay v3.6.2?

**A:**
- **v4.0** (khuyến nghị): Có CLI tools, validate, convert tự động
- **v3.6.2**: Đơn giản hơn, copy-paste thủ công

→ Nếu mới bắt đầu, dùng **v4.0**.

---

### Q3: Upload những file gì vào Gem Knowledge?

**A:** Tối thiểu 5 file trong thư mục `CURRENT_v4_0/`:

1. `UNIVERSAL_ACADEMIC_SPEC_v4_0_FULL.md`
2. `PROMPT_TEMPLATES_EDU_v4_0.md`
3. `COLOR_PALETTES_v4_0.md`
4. `COLOR_SLIDES_GUIDE_v4_0.md`
5. `UNIVERSAL_JSON_TO_BANANA_JSON.md`

---

## 🤖 SỬ DỤNG GEM

### Q4: Gem bị cắt output giữa chừng, phải làm sao?

**A:** Gõ: `Tiếp tục từ Slide X` (X = slide cuối cùng đã xuất)

Hoặc chia nhỏ: xuất 3-5 slides mỗi lần.

---

### Q5: Coverage Matrix có Pending > 0, có xuất JSON được không?

**A:** Không nên. Cần:
1. Xác định KU nào Pending
2. Thêm slide để cover
3. Chạy lại `RUN STAGE 2`
4. Đảm bảo Pending = 0 rồi mới `RUN STAGE 3A`

---

### Q6: Visual bị vẽ sai, lệch giáo trình?

**A:** Gõ: `EXPAND VISUAL SPEC for Slide X`

Gem sẽ bổ sung:
- `mustIncludeLabels`: nhãn bắt buộc
- `mustNotInclude`: thành phần cấm
- `visualSpec` chi tiết hơn

---

### Q7: Slide bị tràn chữ?

**A:**
1. Gõ: `REGENERATE SLIDE X` để Gem tối ưu lại
2. Hoặc sử dụng Bullet two-tier: rút ngắn on-slide, đẩy chi tiết sang notes

---

### Q8: Muốn có chữ ký/số trang (overlays)?

**A:** Mặc định overlays tắt. Bật bằng: `Overlay=ON`

Chỉ nên bật khi sắp chốt deck.

---

## 🔧 CLI TOOLS

### Q9: Chạy lệnh nào để convert?

**A:** Khuyến nghị dùng pipeline:

```bash
npx gem-pipeline slides.json --target both
```

Output: `slides.pptx` + `slides-banana.json`

---

### Q10: JSON validate lỗi, sửa như thế nào?

**A:**
```bash
# Xem lỗi chi tiết
npx gem-validate slides.json -v
```

Đọc thông báo lỗi và sửa theo hướng dẫn.

---

### Q11: Muốn tạo prompt tự động?

**A:** Dùng Wizard:
```bash
npx gem-wizard
```

Chọn Stage → Nhập thông tin → Copy prompt → Paste vào Gem.

---

### Q12: Visual Library có những gì?

**A:** 16 pre-built visuals:

| Category | Số lượng | Ví dụ |
|----------|----------|-------|
| circuits | 4 SVGs | RC filters, op-amp |
| flowcharts | 4 SVGs | SDLC, decision tree |
| diagrams | 4 SVGs | CPU, OSI model |
| tables | 4 JSON | Comparison, pros/cons |

```bash
npx gem-visual categories  # Xem danh sách
```

---

## 📤 OUTPUT

### Q13: Làm sao để có Google Slides?

**A:**
1. Lấy file `slides-banana.json` từ output
2. Truy cập https://nanobanana.com
3. Click "Import JSON"
4. Paste nội dung JSON
5. Click "Export to Google Slides"

---

### Q14: PPTX có thể chỉnh sửa được không?

**A:** Có! File `.pptx` hoàn toàn editable trong PowerPoint.

---

### Q15: Output lưu ở đâu?

**A:** Mặc định cùng thư mục với input. Hoặc chỉ định:
```bash
npx gem-pipeline slides.json --output ./output
```

---

## ⚡ TIPS

### Q16: Workflow nhanh nhất?

**A:**
```
1. Upload PDF → Gem
2. RUN STAGE 1
3. RUN STAGE 2
4. RUN STAGE 3A
5. Copy JSON → slides.json
6. npx gem-pipeline slides.json --target both
```

---

### Q17: Làm sao để slide đẹp hơn?

**A:**
- Chọn color palette phù hợp trong Stage 1
- Dùng Visual Library có sẵn
- Luôn có `visualSpec` chi tiết cho diagram/table

---

### Q18: Có thể custom màu không?

**A:** Có! Xem file `COLOR_PALETTES_v4_0.md` để chọn palette, hoặc tự định nghĩa trong metadata:

```json
"colorPalette": {
  "primary": "#your-color",
  "secondary": "#...",
  "accent": "#...",
  "text": "#...",
  "background": "#..."
}
```

---

## 🔗 TÀI LIỆU LIÊN QUAN

- [HUONG_DAN_SU_DUNG_CHI_TIET.md](HUONG_DAN_SU_DUNG_CHI_TIET.md) - Hướng dẫn đầy đủ
- [QUICK_START_VISUAL.md](QUICK_START_VISUAL.md) - Bắt đầu nhanh
- [CHEAT_SHEET.md](CHEAT_SHEET.md) - Tất cả lệnh 1 trang
