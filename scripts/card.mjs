// The social preview uses the same screenshot as the offline poster lesson.
import { launch } from './browser.mjs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 640 } });
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(resolve('.qa/guides/en.html')).href);
  await page.locator('.lessonSpot:visible').click();
  const [full] = await page.locator('#step-2 img').evaluateAll((imgs) => imgs.map((i) => i.src));
  await page.goto(pathToFileURL(resolve('docs/index.html')).href + '?lang=en');
  const icon = await page.locator('link[rel=icon]').getAttribute('href');
  await page.setContent(`<!doctype html><html lang="en"><head><style>
body{margin:0;width:1280px;height:640px;overflow:hidden;color:#fff;background:#072f2e;font-family:"Segoe UI",sans-serif;position:relative}
body::before{content:"";position:absolute;inset:0 0 0 455px;opacity:.36;background:radial-gradient(#609888 1.4px,transparent 1.5px);background-size:24px 24px;mask-image:linear-gradient(90deg,transparent,#000 45%)}
.brand{position:absolute;left:62px;top:62px;display:flex;align-items:center;gap:14px;font-size:41px;font-weight:700;letter-spacing:-1.6px}
.brand img{width:57px;height:57px;outline:1px solid #c6f0da55;border-radius:15px}
h1{font-size:57px;font-weight:700;letter-spacing:-2.3px;line-height:1.11;position:absolute;margin:0;top:182px;left:62px}
h1 strong{color:#ffca5c;font-weight:700}
p{position:absolute;left:65px;top:478px;color:#d0ede3;font-size:25px;font-weight:500;line-height:1.5;margin:0}
.demo{position:absolute;left:561px;top:61px;border-radius:19px;background:white;color:#123237;padding:17px;box-shadow:0 16px 48px #00181844;width:630px}
.head{display:flex;justify-content:space-between;align-items:center;gap:15px;font-size:23px;line-height:1.35;font-weight:650;padding:0 4px 17px}
.head span{color:#075349;font-size:18px;background:#ecf5f2;border-radius:7px;padding:6px 11px}
.shot{position:relative;border-radius:9px;overflow:hidden}
.shot img{display:block;width:100%}
.hit{position:absolute;box-shadow:0 0 0 4px #ffc14d,0 0 0 6px #3d301ae0,0 0 0 600px #05222a2c;left:77.3%;top:42.2%;width:22.2%;height:12.8%;border-radius:6px}
.cursor{position:absolute;right:39px;top:51%;filter:drop-shadow(1px 2px 2px #00191670)}
.try{position:absolute;right:82px;bottom:40px;color:#123736;border-radius:40px;padding:16px 29px;background:#ffca5c;font-size:24px;letter-spacing:-.2px;font-weight:650;box-shadow:0 6px 25px #00232138}
</style></head><body>
<div class="brand"><img src="${icon}" alt="">StepLoupe</div>
<h1>Turn a<br>screenshot into<br><strong>hands-on<br>practice.</strong></h1>
<p>Add hints for common mistakes.<br>Share one editable offline page.</p>
<div class="demo"><div class="head">Turn on the Stamp switch<span>Step 2 of 3</span></div>
<div class="shot"><img src="${full}" alt=""><div class="hit"></div>
<svg class="cursor" viewBox="0 0 26 35" width="39" height="52"><path d="M2 2 5 28 11 22 17 33 23 30 17 19 25 18Z" fill="#0a2a28" stroke="white" stroke-width="2" stroke-linejoin="round"/></svg></div></div>
<div class="try">Hide the hint &amp; try it yourself &nbsp; →</div>
</body></html>`);
  await page.screenshot({ path: 'docs/social.png' });
} finally {
  await browser.close();
}
