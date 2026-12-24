import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';

export async function launch() {
  const configured = process.env.BROWSER_PATH;
  const choices = configured
    ? [{ executablePath: configured }]
    : [
        { channel: 'msedge' },
        { channel: 'chrome' },
        ...[
          '/usr/bin/chromium',
          '/usr/bin/chromium-browser',
          '/usr/bin/google-chrome',
          '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        ]
          .filter(existsSync)
          .map((executablePath) => ({ executablePath })),
        {},
      ];
  let latest;
  for (const opts of choices) {
    try {
      return await chromium.launch({ headless: true, ...opts });
    } catch (e) {
      latest = e;
    }
  }
  throw new Error('Set BROWSER_PATH to an installed Chromium browser. ' + latest?.message);
}
