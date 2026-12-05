/**
 * HTML to PNG converter using Puppeteer
 * Usage: node html_to_png.js <input.html> <output.png>
 */

import puppeteer from 'puppeteer';
import path from 'node:path';
import fs from 'node:fs';

async function htmlToPng(inputPath, outputPath) {
    // Validate input
    if (!fs.existsSync(inputPath)) {
        console.error(`Input file not found: ${inputPath}`);
        process.exit(1);
    }

    const html = fs.readFileSync(path.resolve(inputPath), 'utf-8');

    const launchArgs = [];
    if (process.env.ALLOW_NO_SANDBOX === '1') {
        launchArgs.push('--no-sandbox', '--disable-setuid-sandbox');
    }

    const browser = await puppeteer.launch({
        headless: true,
        args: launchArgs
    });

    try {
        const page = await browser.newPage();

        // Harden page: disable JS and block all external/file/network requests
        await page.setJavaScriptEnabled(false);
        await page.setRequestInterception(true);
        page.on('request', (req) => {
            const url = req.url();
            if (url.startsWith('data:') || url === 'about:blank') {
                req.continue();
            } else {
                req.abort();
            }
        });

        // Set viewport
        await page.setViewport({
            width: 800,
            height: 600,
            deviceScaleFactor: 2  // High DPI for quality
        });

        // Load HTML content directly instead of file:// URL to prevent local file reads
        await page.setContent(html, { waitUntil: 'domcontentloaded' });

        // Wait briefly for layout to settle
        await new Promise((resolve) => setTimeout(resolve, 100));

        // Get content bounding box:
        // Prefer .visual-root wrapper; if absent, only clip single-child body so
        // multi-child layouts (e.g. <h3> + <table>) use fullPage instead of truncating.
        let box = null;
        const visualRoot = await page.$('body > .visual-root');
        if (visualRoot) {
            box = await visualRoot.boundingBox();
        } else {
            const bodyChildren = await page.$$('body > *');
            if (bodyChildren.length === 1) {
                box = await bodyChildren[0].boundingBox();
            }
        }

        // Screenshot options
        const screenshotOptions = {
            path: outputPath,
            type: 'png',
            omitBackground: false
        };

        if (box && box.width > 0 && box.height > 0) {
            const clipX = Math.max(0, box.x - 10);
            const clipY = Math.max(0, box.y - 10);
            const clipWidth = box.width + 20;
            const clipHeight = box.height + 20;

            if (clipY + clipHeight > 600) {
                await page.setViewport({
                    width: 800,
                    height: Math.ceil(clipY + clipHeight + 20),
                    deviceScaleFactor: 2
                });
            }

            // Capture just the content with padding
            screenshotOptions.clip = {
                x: clipX,
                y: clipY,
                width: clipWidth,
                height: clipHeight
            };
        } else {
            // Capture full page
            screenshotOptions.fullPage = true;
        }

        await page.screenshot(screenshotOptions);
        console.log(`Created: ${outputPath}`);

    } catch (error) {
        console.error(`Error: ${error.message}`);
        process.exitCode = 1;
    } finally {
        await browser.close();
    }
}

// Main
const args = process.argv.slice(2);

if (args.length < 2) {
    console.log('Usage: node html_to_png.js <input.html> <output.png>');
    process.exit(1);
}

htmlToPng(args[0], args[1]).catch((error) => {
    console.error(`Error: ${error.message}`);
    process.exitCode = 1;
});
