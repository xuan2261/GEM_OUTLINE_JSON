import PptxGenJS from "pptxgenjs";
import fs from "fs";
import path from "path";

// --- Types ---
interface Typography {
    h1: number;
    h2: number;
    bullets: number;
}

interface LayoutConfig {
    type: "16:9" | "4:3";
    ratio: [number, number]; // e.g. [60, 40]
    safeMargin: number; // in pixels (roughly converted)
    visualPosition: "left" | "right";
}

interface SlideData {
    title: string;
    metadata: Record<string, string>;
    content: {
        bullets: string[];
        notes_elaboration: string[];
    };
    visual: {
        description: string;
        kind: string;
    };
    style: {
        palette: string[];
        typography: Typography;
        layout: LayoutConfig;
    };
    speaker_notes: string;
}

// --- Parser ---
function parseMarkdown(filePath: string): SlideData[] {
    const fileContent = fs.readFileSync(filePath, "utf-8");
    const slideBlocks = fileContent.split(/^### /gm).slice(1);

    return slideBlocks.map((block) => {
        const lines = block.split("\n");
        const titleLine = lines[0].trim();

        // Extract sections
        const extractSection = (start: string, end: string) => {
            const regex = new RegExp(`${start}([\\s\\S]*?)${end}`);
            return block.match(regex)?.[1] || "";
        };

        const metadataText = extractSection("📋 METADATA", "📝 CONTENT");
        const contentText = extractSection("📝 CONTENT", "🖼️ VISUAL");
        const visualText = extractSection("🖼️ VISUAL", "🎨 STYLE");
        const styleText = extractSection("🎨 STYLE", "💬 SPEAKER NOTES");
        const notesText = extractSection("💬 SPEAKER NOTES", "📚 SOURCES");

        // Helper
        const parseList = (text: string) =>
            text.split("\n")
                .map(l => l.trim())
                .filter(l => l.startsWith("* "))
                .map(l => l.replace(/^\* /, ""));

        // 1. Metadata
        const metadata: Record<string, string> = {};
        if (metadataText) {
            parseList(metadataText).forEach(line => {
                if (line.includes("|")) {
                    line.split("|").forEach(seg => {
                        const [k, v] = seg.split(":").map(s => s.trim());
                        if (k) metadata[k] = v;
                    });
                } else {
                    const parts = line.split(":");
                    if (parts.length > 1) metadata[parts[0].trim()] = parts.slice(1).join(":").trim();
                }
            });
        }

        // 2. Content
        const bullets: string[] = [];
        const notes_elaboration: string[] = [];
        let section = "";
        if (contentText) {
            contentText.split("\n").forEach(line => {
                line = line.trim();
                if (line.includes("Bullets (On-slide)")) section = "bullets";
                else if (line.includes("Notes elaboration")) section = "notes";
                else if (line.startsWith("* ")) {
                    const txt = line.replace(/^\* /, "");
                    if (section === "bullets") bullets.push(txt);
                    if (section === "notes") notes_elaboration.push(txt);
                }
            });
        }

        // 3. Visual
        let visualDesc = "";
        let visualKind = "";
        if (visualText) {
            visualText.split("\n").forEach(line => {
                if (line.includes("Description:")) visualDesc = line.split(":")[1].trim();
                if (line.includes("Kind:")) visualKind = line.split(":")[1].trim();
            });
        }

        // 4. Style Parsing
        const palette: string[] = [];
        const typography: Typography = { h1: 44, h2: 32, bullets: 24 }; // Defaults
        const layout: LayoutConfig = { type: "16:9", ratio: [60, 40], safeMargin: 50, visualPosition: "left" };

        if (styleText) {
            // Palette
            const paletteMatch = styleText.match(/#[0-9A-Fa-f]{6}/g);
            if (paletteMatch) palette.push(...paletteMatch);

            // Typography
            const typoLine = styleText.split("\n").find(l => l.includes("Typography:"));
            if (typoLine) {
                const h1Match = typoLine.match(/H1 (\d+)pt/);
                const h2Match = typoLine.match(/H2 (\d+)pt/);
                const bulMatch = typoLine.match(/Bullets (\d+)pt/);
                if (h1Match) typography.h1 = parseInt(h1Match[1]);
                if (h2Match) typography.h2 = parseInt(h2Match[1]);
                if (bulMatch) typography.bullets = parseInt(bulMatch[1]);
            }

            // Layout
            const layoutLine = styleText.split("\n").find(l => l.includes("Layout:"));
            if (layoutLine) {
                if (layoutLine.includes("16:9")) layout.type = "16:9";

                const ratioMatch = layoutLine.match(/Visual\/Text (\d+)\/(\d+)/);
                if (ratioMatch) {
                    layout.ratio = [parseInt(ratioMatch[1]), parseInt(ratioMatch[2])];
                    layout.visualPosition = "left"; // Implicit "Visual first"
                } else {
                    const textRatio = layoutLine.match(/Text\/Visual (\d+)\/(\d+)/);
                    if (textRatio) {
                        // Swap logic if needed, but usually users write Visual/Text 60/40
                        // Let's assume the string dictates the split.
                        layout.ratio = [parseInt(textRatio[2]), parseInt(textRatio[1])]; // Keep visual ratio first in our config
                        layout.visualPosition = "right";
                    }
                }
            }
        }

        // 5. Speaker Notes
        const speaker_notes = notesText ? notesText.trim() : "";

        return {
            title: titleLine.replace(/^SLIDE \d+: /, ""),
            metadata,
            content: { bullets, notes_elaboration },
            visual: { description: visualDesc, kind: visualKind },
            style: { palette, typography, layout },
            speaker_notes
        };
    });
}

// --- Generator ---
async function generatePresentation(inputFile: string, outputFile: string) {
    const slidesData = parseMarkdown(inputFile);

    // Handle CommonJS/ESM interop
    const PptxGen = (PptxGenJS as any).default || PptxGenJS;
    const pres = new PptxGen();

    pres.layout = "LAYOUT_16x9"; // Project default
    pres.author = "GEM AI";

    slidesData.forEach((slideData, index) => {
        const slide = pres.addSlide();
        const slideNumber = index + 1;
        const slideIndexStr = slideNumber.toString().padStart(2, "0");

        // --- 1. Style Setup ---
        const { palette, typography, layout } = slideData.style;
        const primaryColor = palette[0] || "2E5266";
        const secondaryColor = palette[1] || "6E8898";
        const accentColor = palette[2] || "9FB1BC";

        // --- 2. Build Layout Grid ---
        // PPTXGenJS uses inches by default. 16:9 is 10 x 5.625 inches.
        const SLIDE_W = 10;
        const SLIDE_H = 5.625;
        const MARGIN_X = 0.5; // Approx 50px
        const MARGIN_Y = 0.5;

        // Title Area
        const TITLE_H = 0.8;
        const TITLE_Y = 0.3;

        // Workable Area
        const WORK_Y = TITLE_Y + TITLE_H + 0.2;
        const WORK_H = SLIDE_H - WORK_Y - MARGIN_Y;
        const WORK_W = SLIDE_W - (MARGIN_X * 2);

        // Calculate columns based on ratio
        // ratio [60, 40] means Visual gets 60%, Text gets 40%
        const visualPct = layout.ratio[0] / 100;
        const textPct = layout.ratio[1] / 100;

        // If content is just text (no visual), override
        const hasVisual = slideData.visual.kind && slideData.visual.kind !== "N/A";

        let textX = MARGIN_X;
        let textW = hasVisual ? WORK_W * textPct : WORK_W;
        let visualX = hasVisual ? MARGIN_X + textW + 0.2 : 0; // Gap
        let visualW = hasVisual ? (WORK_W * visualPct) - 0.2 : 0;

        // Adjust based on "Visual/Text" -> Visual should be Left? 
        // User said "Visual/Text 60/40". Usually means Visual Left, Text Right.
        // My layout logic above put Text Left. Let's swap if visualPosition is left.
        // Actually, let's strictly follow the config:
        if (hasVisual) {
            // Visual Left, Text Right
            visualX = MARGIN_X;
            visualW = (WORK_W * visualPct) - 0.2;
            textX = visualX + visualW + 0.4; // Gap
            textW = (WORK_W * textPct) - 0.2;
        }

        // --- 3. Render Title ---
        slide.addText(slideData.title, {
            x: MARGIN_X, y: TITLE_Y, w: WORK_W, h: TITLE_H,
            fontSize: typography.h1 * 0.75, // Scale down slightly for PPT units
            bold: true,
            color: primaryColor,
            fontFace: "Arial",
            valign: "middle"
        });

        // --- 4. Render Text Content ---
        const validBullets = slideData.content.bullets.filter(b => !b.startsWith("Time:") && !b.startsWith("Session:"));

        if (validBullets.length > 0) {
            const bulletItems = validBullets.map(b => ({
                text: b,
                options: { breakLine: true, fontSize: typography.bullets * 0.75 }
            }));

            slide.addText(bulletItems, {
                x: textX, y: WORK_Y, w: textW, h: WORK_H,
                color: "333333",
                bullet: { code: "2022" }, // Bullet point char
                valign: "top",
                lineSpacing: 18
            });
        }

        // --- 5. Render Visual ---
        if (hasVisual) {
            const imagePath = path.resolve(path.dirname(inputFile), "images", `slide_${slideIndexStr}.png`);

            // Draw a background box for visual area (debug/style)
            // slide.addShape(pres.ShapeType.rect, { x: visualX, y: WORK_Y, w: visualW, h: WORK_H, fill: { color: "F9F9F9" } });

            if (fs.existsSync(imagePath)) {
                slide.addImage({
                    path: imagePath,
                    x: visualX, y: WORK_Y, w: visualW, h: WORK_H,
                    sizing: { type: "contain", w: visualW, h: WORK_H }
                });
            } else {
                // Placeholder
                slide.addText(`Visual: ${slideData.visual.kind}\n${slideData.visual.description}`, {
                    x: visualX, y: WORK_Y, w: visualW, h: WORK_H,
                    fontSize: 14,
                    color: secondaryColor,
                    fill: { color: "EEF2F5" },
                    align: "center",
                    valign: "middle",
                    line: { color: accentColor, width: 1, dashType: "dash" }
                });
            }
        }

        // --- 6. Footer ---
        slide.addText(`${slideData.metadata["Session"] || ""} | Slide ${slideNumber}`, {
            x: MARGIN_X, y: SLIDE_H - 0.4, w: WORK_W, h: 0.3,
            fontSize: 10,
            color: "AAAAAA",
            align: "right"
        });

        // --- 7. Notes ---
        slide.addNotes(slideData.speaker_notes);
    });

    await pres.writeFile({ fileName: outputFile });
    console.log(`Presentation generated: ${outputFile}`);
}

// --- Execution ---
const inputFile = path.resolve("d:/NCKH_2025/GEM_OUTLINE_JSON/Test1/SLIDE_GENERATION_PROMPTS_1.md");
const outputFile = path.resolve("d:/NCKH_2025/GEM_OUTLINE_JSON/Test1/Output_Presentation.pptx");
generatePresentation(inputFile, outputFile).catch(err => console.error(err));
