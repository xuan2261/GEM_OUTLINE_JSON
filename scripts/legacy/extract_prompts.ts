import fs from "fs";
import path from "path";

function parsePrompts(filePath: string) {
    const fileContent = fs.readFileSync(filePath, "utf-8");
    const slideBlocks = fileContent.split(/^### /gm).slice(1);

    const prompts: { index: number; prompt: string; kind: string }[] = [];

    slideBlocks.forEach((block, idx) => {
        const visualMatch = block.match(/🖼️ VISUAL([\s\S]*?)🎨 STYLE/);
        if (!visualMatch) return;

        let description = "";
        let kind = "";

        visualMatch[1].split("\n").forEach(line => {
            if (line.includes("* Description:")) description = line.split(":")[1].trim();
            if (line.includes("* Kind:")) kind = line.split(":")[1].trim();
        });

        if (description && description !== "N/A" && kind !== "N/A") {
            prompts.push({
                index: idx + 1,
                prompt: description,
                kind: kind
            });
        }
    });

    return prompts;
}

const inputFile = path.resolve("d:/NCKH_2025/GEM_OUTLINE_JSON/Test1/SLIDE_GENERATION_PROMPTS_1.md");
const prompts = parsePrompts(inputFile);
console.log(JSON.stringify(prompts, null, 2));
