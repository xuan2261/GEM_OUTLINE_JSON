# Brainstorm: PptxGenJS Native-First Workflow Optimization

**Date:** 2026-01-11
**Status:** Completed
**Focus:** Toàn bộ pipeline (Gem prompts + JSON schema + json2slides library)

---

## 1. Problem Statement

### Current State
- Pipeline: `Tài liệu → Gem → JSON → Visuals (Mermaid/HTML/Images) → PptxGenJS → PPTX`
- Visuals được render thành hình ảnh (SVG/PNG) → không editable trong PowerPoint
- Tables render qua Puppeteer → HTML → PNG → không edit được
- Charts chưa được hỗ trợ
- Chỉ sử dụng ~30% khả năng của PptxGenJS

### User Requirements
- ✅ Native objects editable trong PowerPoint (tables, charts, shapes)
- ✅ Slide Masters (reusable templates)
- ✅ Tất cả visual types: tables, diagrams, charts, shapes
- ✅ Native-first approach (thay đổi JSON schema significant)

---

## 2. Gap Analysis: PptxGenJS Capabilities vs Current Usage

| Capability | PptxGenJS Support | Current Usage | Gap |
|------------|-------------------|---------------|-----|
| **Text + Bullets** | Full | ✅ Full | None |
| **Images (SVG/PNG)** | Full | ✅ Full | None |
| **Speaker Notes** | Full | ✅ Full | None |
| **Tables (native)** | Full (auto-paging, borders, colspan) | ❌ Image-based | **HIGH** |
| **Charts (native)** | 10 types (bar, line, pie, radar...) | ❌ None | **HIGH** |
| **Shapes (native)** | 180+ shapes | ❌ None | **HIGH** |
| **Slide Masters** | Full | ❌ None | **MEDIUM** |
| **Custom Layouts** | Full | ❌ Static layouts | **MEDIUM** |
| **Connectors/Arrows** | Full | ❌ None | **MEDIUM** |

---

## 3. Proposed Solution Architecture

### 3.1 Native-First Visual Strategy

```
┌─────────────────────────────────────────────────────────────────┐
│                     VISUAL TYPE ROUTING                         │
├─────────────────────────────────────────────────────────────────┤
│  JSON visual.kind    →    Rendering Strategy                    │
├─────────────────────────────────────────────────────────────────┤
│  table               →    PptxGenJS addTable() [NATIVE]         │
│  comparison          →    PptxGenJS addTable() [NATIVE]         │
│  chart               →    PptxGenJS addChart() [NATIVE]         │
│  process             →    PptxGenJS Shapes + Connectors [NATIVE]│
│  diagram (simple)    →    PptxGenJS Shapes + Lines [NATIVE]     │
│  diagram (complex)   →    Mermaid → SVG [IMAGE]                 │
│  timeline            →    PptxGenJS Shapes [NATIVE]             │
│  tree                →    Mermaid → SVG [IMAGE]                 │
│  circuit             →    Schemdraw → SVG [IMAGE]               │
│  image               →    Image embed [IMAGE]                   │
└─────────────────────────────────────────────────────────────────┘
```

### 3.2 JSON Schema v5.0 Proposal

#### A. New Visual Spec Structure

```typescript
interface VisualSpec {
  kind: 'table' | 'chart' | 'process' | 'diagram' | 'timeline' | 'image';
  renderMode: 'native' | 'image';  // NEW: explicit render mode

  // For tables (native)
  tableSpec?: {
    columns: { header: string; width?: number }[];
    rows: { cells: (string | { text: string; style?: CellStyle })[] }[];
    headerStyle?: { fill: string; color: string; bold: boolean };
    bodyStyle?: { fill?: string; color?: string };
    borders?: BorderConfig;
  };

  // For charts (native)
  chartSpec?: {
    type: 'bar' | 'line' | 'pie' | 'doughnut' | 'radar' | 'scatter';
    series: { name: string; labels: string[]; values: number[] }[];
    options?: {
      showLegend?: boolean;
      showValue?: boolean;
      legendPos?: 'b' | 't' | 'l' | 'r';
      colors?: string[];
    };
  };

  // For process/flowchart (native shapes)
  processSpec?: {
    steps: {
      id: string;
      label: string;
      shape: 'rect' | 'diamond' | 'ellipse' | 'arrow';
      style?: ShapeStyle;
    }[];
    connections: { from: string; to: string; label?: string }[];
    layout: 'horizontal' | 'vertical' | 'grid';
  };

  // For timeline (native shapes)
  timelineSpec?: {
    events: { date: string; title: string; description?: string }[];
    orientation: 'horizontal' | 'vertical';
  };

  // For image-based (existing)
  imageSpec?: {
    mermaidCode?: string;  // For complex diagrams
    svgPath?: string;
    altText: string;
  };
}
```

#### B. Slide Master Configuration

```typescript
interface SlideMasterConfig {
  name: string;
  background: { color: string } | { image: string };
  placeholders: {
    title: { x: number; y: number; w: number; h: number };
    body: { x: number; y: number; w: number; h: number };
    visual: { x: number; y: number; w: number; h: number };
    footer?: { x: number; y: number; w: number; h: number };
  };
  defaultStyles: {
    titleFont: string;
    titleSize: number;
    bodyFont: string;
    bodySize: number;
    primaryColor: string;
    secondaryColor: string;
  };
}
```

---

## 4. Gem Prompt Improvements

### 4.1 New Stage: STAGE 3A-NATIVE (Native Objects)

```markdown
> RUN STAGE 3A-NATIVE.
> Xuất Universal JSON với native object specs.
>
> Quy tắc visual:
> - table/comparison → renderMode="native" + tableSpec đầy đủ (columns, rows, styles)
> - chart → renderMode="native" + chartSpec (type, series, options)
> - process (≤8 steps) → renderMode="native" + processSpec (steps, connections)
> - diagram (complex) → renderMode="image" + mermaidCode
>
> Mỗi tableSpec phải có:
> - columns: [{ header: "Col1", width: 2 }, ...]
> - rows: [{ cells: ["val1", "val2", ...] }, ...]
> - headerStyle: { fill: "#2E5266", color: "#FFFFFF", bold: true }
>
> Mỗi chartSpec phải có:
> - type: bar|line|pie|doughnut|radar
> - series: [{ name: "Series1", labels: ["A","B","C"], values: [10,20,30] }]
> - options: { showLegend: true, colors: ["#2E5266", "#6E8898", "#9FB1BC"] }
```

### 4.2 Enhanced Visual Lock for Native Objects

```markdown
> VISUAL LOCK v5.0:
>
> Với table/comparison:
> - tableSpec.columns: array of { header, width (inches) }
> - tableSpec.rows: array of row objects with cells
> - tableSpec.headerStyle: { fill, color, bold }
> - Không render thành image; PptxGenJS native table
>
> Với chart:
> - chartSpec.type: bar|line|pie|doughnut|radar|scatter
> - chartSpec.series: array of { name, labels, values }
> - chartSpec.options: { showLegend, legendPos, showValue, colors }
> - Không render thành image; PptxGenJS native chart
>
> Với process (≤8 steps):
> - processSpec.steps: array of { id, label, shape }
> - processSpec.connections: array of { from, to, label }
> - processSpec.layout: horizontal|vertical|grid
> - Render as native shapes with connectors
```

### 4.3 Slide Master Declaration Stage

```markdown
> RUN STAGE 0.5 - SLIDE MASTERS.
>
> Định nghĩa các Slide Masters cần dùng:
>
> 1. MASTER_TITLE:
>    - Background: #2E5266 gradient
>    - Title: center, 44pt, white
>    - Subtitle: center, 24pt, #9FB1BC
>
> 2. MASTER_CONTENT:
>    - Background: #FFFFFF
>    - Title: left, 28pt, #2E5266
>    - Body zone: left 60%, Visual zone: right 40%
>
> 3. MASTER_FULL_VISUAL:
>    - Background: #FFFFFF
>    - Title: left, 28pt, #2E5266
>    - Visual: full width 90%
>
> 4. MASTER_TABLE:
>    - Background: #FFFFFF
>    - Title: left, 28pt, #2E5266
>    - Table area: 90% width, centered
>
> Mỗi slide trong Outline phải ghi: masterName = "MASTER_XXX"
```

---

## 5. json2slides Library Enhancements

### 5.1 New Generator Structure

```
src/
├── generators/
│   ├── native/
│   │   ├── table-generator.ts    # addTable() native
│   │   ├── chart-generator.ts    # addChart() native
│   │   ├── shape-generator.ts    # addShape() for process/timeline
│   │   └── connector-generator.ts # Lines + arrows
│   ├── image/
│   │   ├── mermaid-generator.ts  # Complex diagrams
│   │   ├── circuit-generator.ts  # Schemdraw
│   │   └── image-generator.ts    # Static images
│   └── router.ts                 # Route by renderMode
├── masters/
│   ├── master-builder.ts         # defineSlideMaster()
│   └── preset-masters.ts         # Pre-defined masters
└── slides/
    ├── builder.ts                # Main builder (updated)
    └── layouts.ts                # Enhanced layouts
```

### 5.2 Native Table Generator

```typescript
// table-generator.ts
export function generateNativeTable(
  slide: Slide,
  tableSpec: TableSpec,
  position: PositionConfig
): void {
  const rows = [];

  // Header row
  rows.push(tableSpec.columns.map(col => ({
    text: col.header,
    options: {
      bold: tableSpec.headerStyle?.bold ?? true,
      fill: tableSpec.headerStyle?.fill ?? '2E5266',
      color: tableSpec.headerStyle?.color ?? 'FFFFFF',
      align: 'center',
    }
  })));

  // Data rows
  for (const row of tableSpec.rows) {
    rows.push(row.cells.map(cell => {
      if (typeof cell === 'string') return cell;
      return {
        text: cell.text,
        options: cell.style
      };
    }));
  }

  slide.addTable(rows, {
    x: position.x,
    y: position.y,
    w: position.w,
    colW: tableSpec.columns.map(c => c.width || 2),
    border: tableSpec.borders ?? { pt: 1, color: 'CCCCCC' },
    fontFace: 'Arial',
    fontSize: 14,
    autoPage: true,
  });
}
```

### 5.3 Native Chart Generator

```typescript
// chart-generator.ts
export function generateNativeChart(
  slide: Slide,
  pres: PptxGenJS,
  chartSpec: ChartSpec,
  position: PositionConfig
): void {
  const chartType = mapChartType(chartSpec.type, pres);

  slide.addChart(chartType, chartSpec.series, {
    x: position.x,
    y: position.y,
    w: position.w,
    h: position.h,
    showLegend: chartSpec.options?.showLegend ?? true,
    legendPos: chartSpec.options?.legendPos ?? 'b',
    showValue: chartSpec.options?.showValue ?? false,
    chartColors: chartSpec.options?.colors ?? ['2E5266', '6E8898', '9FB1BC'],
    barGrouping: 'clustered',
  });
}

function mapChartType(type: string, pres: PptxGenJS) {
  const map = {
    bar: pres.ChartType.bar,
    line: pres.ChartType.line,
    pie: pres.ChartType.pie,
    doughnut: pres.ChartType.doughnut,
    radar: pres.ChartType.radar,
    scatter: pres.ChartType.scatter,
  };
  return map[type] || pres.ChartType.bar;
}
```

### 5.4 Native Shape/Process Generator

```typescript
// shape-generator.ts
export function generateProcess(
  slide: Slide,
  pres: PptxGenJS,
  processSpec: ProcessSpec,
  position: PositionConfig
): void {
  const { steps, connections, layout } = processSpec;
  const positions = calculateStepPositions(steps.length, layout, position);

  // Draw shapes
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const pos = positions[i];
    const shapeType = mapShape(step.shape, pres);

    slide.addText(step.label, {
      shape: shapeType,
      x: pos.x,
      y: pos.y,
      w: pos.w,
      h: pos.h,
      fill: step.style?.fill ?? { color: '2E5266' },
      color: step.style?.color ?? 'FFFFFF',
      align: 'center',
      valign: 'middle',
      fontSize: 12,
    });
  }

  // Draw connectors
  for (const conn of connections) {
    const fromPos = positions[steps.findIndex(s => s.id === conn.from)];
    const toPos = positions[steps.findIndex(s => s.id === conn.to)];

    drawConnector(slide, pres, fromPos, toPos, conn.label);
  }
}
```

---

## 6. Implementation Roadmap

### Phase 1: Foundation (Ưu tiên cao)
1. **Update JSON Schema** với tableSpec, chartSpec, processSpec
2. **Update Gem prompts** với STAGE 3A-NATIVE
3. **Implement native table generator** - thay thế HTML → PNG
4. **Implement native chart generator**

### Phase 2: Enhanced Visuals
5. **Implement native shape generator** cho process flows
6. **Implement connector generator** cho arrows
7. **Implement timeline generator** native

### Phase 3: Templates
8. **Implement Slide Masters** với preset templates
9. **Update layouts** để sử dụng masters
10. **Add theme customization** API

### Phase 4: Polish
11. **Hybrid mode** - fallback image khi native không khả thi
12. **Validation layer** cho native specs
13. **Performance optimization** - parallel generation

---

## 7. Trade-offs & Risks

### Pros
- ✅ Editable tables/charts trong PowerPoint
- ✅ Smaller file size (no embedded images)
- ✅ Better accessibility
- ✅ Professional appearance

### Cons/Risks
- ❌ Complex diagrams (>8 nodes) khó render native → hybrid needed
- ❌ JSON schema phức tạp hơn → Gem cần prompt kỹ hơn
- ❌ Breaking change với JSON hiện tại → migration needed

### Mitigation
- Hybrid mode: native cho simple, image cho complex
- Validation layer: catch invalid specs early
- Backward compatibility: support cả old và new schema

---

## 8. Success Metrics

| Metric | Current | Target |
|--------|---------|--------|
| Native objects ratio | 0% | ≥60% |
| File size reduction | - | 30-50% |
| Editable elements | 0% | ≥80% tables/charts |
| Render time | ~10s | ~5s |

---

## 9. Next Steps

1. **User Decision**: Approve approach and prioritize phases
2. **If approved**: Create implementation plan với `/plan:hard`
3. **Implementation**: Phase 1 first (tables + charts native)

---

## 10. Resolved Questions ✅

| Question | Decision | Rationale |
|----------|----------|-----------|
| **Diagram threshold** | ≤8 nodes = native | Balance giữa editability và layout complexity |
| **Chart data source** | Gem extracts from docs | Tự động hóa, giảm manual work |
| **Slide Master naming** | English | Consistency, dễ maintain |
| **Backward compatibility** | Break + migrate | Cleaner codebase, không tech debt |

---

## 11. Final Recommendations

### JSON Schema v5.0 Key Changes

```json
{
  "visual": {
    "kind": "table",
    "renderMode": "native",
    "tableSpec": {
      "columns": [
        { "header": "Feature", "width": 2.5 },
        { "header": "Description", "width": 4 }
      ],
      "rows": [
        { "cells": ["CPU", "Xử lý trung tâm"] },
        { "cells": ["RAM", "Bộ nhớ tạm"] }
      ],
      "headerStyle": { "fill": "#2E5266", "color": "#FFFFFF" }
    }
  }
}
```

### Gem Prompt Addition (STAGE 3A-NATIVE)

```markdown
> RUN STAGE 3A-NATIVE.
>
> Visual rendering rules:
> - table/comparison → renderMode="native" + full tableSpec
> - chart (có data trong tài liệu) → renderMode="native" + chartSpec
> - process (≤8 steps) → renderMode="native" + processSpec
> - diagram (>8 nodes) → renderMode="image" + mermaidCode
>
> Chart data extraction:
> - Tìm bảng số liệu, thống kê trong tài liệu
> - Map sang series format: { name, labels, values }
> - Nếu không có data → skip chart, dùng table instead
```

### Implementation Priority

1. **Native Tables** (Highest impact - thay thế HTML→PNG)
2. **Native Charts** (Editable charts từ document data)
3. **Slide Masters** (Consistent templates)
4. **Native Shapes** (Process flows ≤8 steps)

---

*Generated by Brainstorm Agent | 2026-01-11*
*Updated with resolved decisions*
