import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, mkdir, rm, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { once } from "node:events";

const temp = await mkdtemp(join(tmpdir(), "last-signal-browser-"));
const out = new URL("./artifacts/", import.meta.url);
const game = new URL(
  process.env.GAME ?? "../dist/Last-Signal.html",
  import.meta.url,
);
const chromeCandidates = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
];
const chrome = spawn(
  process.env.CHROME ??
    chromeCandidates.find((candidate) => existsSync(candidate)) ??
    "google-chrome",
  [
    "--headless=new",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--disable-background-networking",
    "--no-first-run",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--remote-debugging-port=0",
    `--user-data-dir=${temp}`,
    "about:blank",
  ],
  { stdio: ["ignore", "ignore", "pipe"] },
);
try {
  const port = await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(Error("Chrome debugger did not start")),
      30000,
    );
    chrome.once("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    chrome.stderr.on("data", (chunk) => {
      const m = /DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/.exec(
        chunk.toString(),
      );
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
  });
  const targets = await (
    await fetch(`http://127.0.0.1:${port}/json/list`)
  ).json();
  const ws = new WebSocket(
    targets.find((t) => t.type === "page").webSocketDebuggerUrl,
  );
  await once(ws, "open");
  const pending = new Map(),
    faults = [],
    external = [];
  let number = 0;
  ws.addEventListener("message", (event) => {
    const data = JSON.parse(event.data);
    if (data.id) {
      const { resolve, reject } = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) reject(Error(JSON.stringify(data.error)));
      else resolve(data.result);
    } else if (data.method === "Runtime.exceptionThrown") {
      faults.push(
        data.params.exceptionDetails.exception?.description ??
          data.params.exceptionDetails.text,
      );
    } else if (
      data.method === "Network.requestWillBeSent" &&
      /^https?:/.test(data.params.request.url)
    ) {
      external.push(data.params.request.url);
    }
  });
  function cdp(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => {
      const id = ++number;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(Error(`CDP timeout: ${method}`));
      }, 120000);
      pending.set(id, {
        resolve: (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      });
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }
  async function js(expression, sessionId, awaitPromise = false) {
    const value = await cdp(
      "Runtime.evaluate",
      {
        expression,
        returnByValue: true,
        awaitPromise,
      },
      sessionId,
    );
    if (value.exceptionDetails)
      throw Error(value.exceptionDetails.exception?.description ?? expression);
    return value.result.value;
  }
  const click = (selector) =>
    js(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const screen = () => js("document.body?.dataset.screen");
  async function waitFor(check, label) {
    for (let i = 0; i < 70; i++) {
      if (await check()) return;
      if (faults.length) throw Error(faults.join("\n"));
      await sleep(70);
    }
    throw Error(`Timed out: ${label}`);
  }
  async function capture(name) {
    const { data } = await cdp("Page.captureScreenshot", { format: "png" });
    await writeFile(new URL(`${name}.png`, out), Buffer.from(data, "base64"));
  }
  await mkdir(out, { recursive: true });
  for (const enable of ["Page.enable", "Runtime.enable", "Network.enable"])
    await cdp(enable);
  // Remain on the local file with no network reach. CDP remains on loopback.
  await cdp("Network.setBlockedURLs", { urls: ["http://*", "https://*"] });
  await cdp("Page.addScriptToEvaluateOnNewDocument", {
    source: `
    window.testClock = 0;
    window.frameQueue = [];
    window.addEventListener("pointermove", e => { window.lastMove = [e.clientX,e.clientY]; },true);
    const now = performance.now.bind(performance);
    performance.now = () => (window.testClock ||= now());
    window.requestAnimationFrame = (fn) => window.frameQueue.push(fn);
    window.stepGame = (steps) => {
      for (let i = 0; i < steps; i++) {
        window.testClock += 1000/60;
        for (const fn of window.frameQueue.splice(0)) fn(window.testClock);
      }
    };
  `,
  });
  await cdp("Emulation.setDeviceMetricsOverride", {
    width: 1000,
    height: 720,
    deviceScaleFactor: 1,
    mobile: false,
  });
  if (process.env.DECOR_BASELINE) {
    const candidate = new URL("../dist/Last-Signal.test.html", import.meta.url)
      .href;
    const baseline = new URL(process.env.DECOR_BASELINE, import.meta.url).href;
    await cdp("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    for (const mode of ["low", "2d"]) {
      for (let index = 0; index < 3; index++) {
        const pair = [
          ["base", baseline],
          ["new", candidate],
        ];
        if ((index % 2 === 1) !== (process.env.DECOR_REVERSE === "1"))
          pair.reverse();
        for (const [name, url] of pair) {
          await cdp("Page.navigate", { url });
          await waitFor(
            async () =>
              (await js("typeof window.decorBenchmark")) === "function",
            "decor benchmark fixture",
          );
          const result = await js(
            `decorBenchmark(${index},${JSON.stringify(mode)})`,
          );
          console.log(JSON.stringify({ name, mode, index, ...result }));
        }
      }
    }
    assert.deepEqual(faults, []);
    assert.deepEqual(external, []);
    ws.close();
  } else {
    await cdp("Page.navigate", { url: game.href });
    await waitFor(async () => (await screen()) === "menu", "offline main menu");
    const renderer = await js(
      'document.querySelector("#rendererStatus").textContent',
    );
    assert.match(renderer, /3D/);
    await js("stepGame(2)");
    await capture("desktop-3d-menu");
    assert.equal(
      await js('document.querySelectorAll("#sheet svg.cityTitleArt").length'),
      1,
    );
    assert.equal(
      await js(
        'document.querySelector(".cityStop:first-child").getAttribute("aria-current")',
      ),
      "step",
    );
    assert.equal(
      await js('document.querySelector(".cityStop:nth-child(2)").disabled'),
      true,
    );
    assert.equal(
      await js(
        'document.querySelector("#sheet").scrollHeight <= document.querySelector("#sheet").clientHeight + 1',
      ),
      true,
    );

    assert.equal(await js('!!document.querySelector("#daily")'), false);
    assert.equal(await js('!!document.querySelector("#sequence")'), false);
    const journalText = () =>
      js('document.querySelector("#sheet").textContent');
    const earlyJournalSave = await js("localStorage.getItem('last-signal-v1')");
    await click("#codex");
    await click("#journal-stage-2");
    assert.match(await journalText(), /هنوز باز نشده/);
    assert.doesNotMatch(
      await journalText(),
      /خاموش شود یا صدا پخش شود|سیگنال، شهر را در یک شب/,
    );
    assert.equal(
      await js('!!document.querySelector("#journalBriefing")'),
      false,
    );
    await click("#journal-tab-archive");
    assert.doesNotMatch(await journalText(), /سیگنال، شهر را در یک شب/);
    await click("#journal-tab-builds");
    await click("#journal-kit-relay");
    assert.match(await journalText(), /اولین فتح باز می‌شود/);
    assert.doesNotMatch(await journalText(), /مدار زنجیره‌ای/);
    await click("#journal-kit-guard");
    assert.match(await journalText(), /زرهِ پژواک/);
    assert.match(await journalText(), /گردابِ نشان‌ها/);
    await click("#journalBack");
    assert.equal(await js("document.activeElement.id"), "codex");
    assert.equal(
      await js("localStorage.getItem('last-signal-v1')"),
      earlyJournalSave,
    );
    const profileBeforePractice = await js(
      "localStorage.getItem('last-signal-v1')",
    );
    await click("#openSetup");
    assert.equal(await screen(), "setup");
    await capture("v32-settings-desktop");
    await click("#openDodge");
    assert.equal(await screen(), "dodge");
    assert.equal(
      await js('document.querySelectorAll(".dodgePicks button").length'),
      7,
    );
    await capture("v310-dodge-selector");
    assert.equal(
      await js(
        'document.querySelector("#sheet").scrollHeight <= document.querySelector("#sheet").clientHeight + 1',
      ),
      true,
    );
    const dodgeKey = (type, code, windowsVirtualKeyCode) =>
      cdp("Input.dispatchKeyEvent", {
        type,
        code,
        key: code,
        windowsVirtualKeyCode,
      });
    const enterDodgeWarning = async () => {
      await click("#dodgeStart");
      await dodgeKey("keyDown", "ArrowRight", 39);
      await js("stepGame(44)");
      await dodgeKey("keyUp", "ArrowRight", 39);
      assert.match(
        await js('document.querySelector("#routeGoal").textContent'),
        /از ناحیهٔ خطر بیرون برو/,
      );
    };
    await enterDodgeWarning();
    const countdownBefore = await js(
      'document.querySelector("#clock").textContent',
    );
    await click("#pause");
    await js("stepGame(90)");
    await click("#resume");
    await js("stepGame(4)");
    assert.equal(
      await js('document.querySelector("#clock").textContent'),
      countdownBefore,
    );
    assert.match(
      await js('document.querySelector("#routeGoal").textContent'),
      /از ناحیهٔ خطر بیرون برو/,
    );
    await capture("v310-dodge-lane-webgl");
    await js("stepGame(132)");
    assert.equal(await screen(), "dodgeResult");
    assert.match(await journalText(), /هنوز در ناحیهٔ خطر بودی/);
    await click("#dodgeChoose");
    await enterDodgeWarning();
    await dodgeKey("keyDown", "ArrowUp", 38);
    await js("stepGame(124)");
    await dodgeKey("keyUp", "ArrowUp", 38);
    assert.match(await journalText(), /بیرون از خطر/);
    await capture("v310-dodge-safe");
    await click("#dodgeNext");
    assert.equal(
      await js(
        'document.querySelector("#dodge-pick-1").getAttribute("aria-pressed")',
      ),
      "true",
    );
    assert.match(
      await js('document.querySelector("#dodge-pick-0").textContent'),
      /^✓/,
    );
    await click("#dodge-pick-4");
    await click("#dodgeStart");
    await dodgeKey("keyDown", "ArrowRight", 39);
    await js("stepGame(44)");
    await dodgeKey("keyUp", "ArrowRight", 39);
    await dodgeKey("keyDown", "ArrowUp", 38);
    await js("stepGame(120)");
    assert.equal(await screen(), "play");
    assert.match(
      await js('document.querySelector("#clock").textContent'),
      /^[\d.]+$/,
    );
    await js("stepGame(130)");
    await dodgeKey("keyUp", "ArrowUp", 38);
    assert.equal(await screen(), "dodgeResult");
    assert.match(await journalText(), /هر ۲ ضربه را جا خالی دادی/);
    await capture("v311-dodge-series");
    await click("#dodgeChoose");
    await click("#dodge-pick-5");
    await click("#dodgeStart");
    await dodgeKey("keyDown", "ArrowRight", 39);
    await js("stepGame(44)");
    await dodgeKey("keyUp", "ArrowRight", 39);
    await dodgeKey("keyDown", "ArrowUp", 38);
    await js("stepGame(300)");
    await dodgeKey("keyUp", "ArrowUp", 38);
    assert.equal(await screen(), "dodgeResult");
    assert.match(await journalText(), /هر ۲ ضربه را جا خالی دادی/);
    await capture("v314-dodge-ring-chain");
    await click("#dodgeChoose");
    await click("#dodgeBack");
    assert.deepEqual(
      await js(
        `(() => { const saved = JSON.parse(localStorage.getItem("last-signal-v1")); return { drill: saved.drill, coins: saved.coins, gems: saved.gems, cleared: saved.cleared }; })()`,
      ),
      { drill: [0, 4, 5], coins: 0, gems: 0, cleared: 0 },
    );
    await click("#startPractice");
    await js("stepGame(5)");
    assert.match(
      await js('document.querySelector("#routeGoal").textContent'),
      /حرکت/,
    );
    await capture("v32-practice-start-webgl");
    const practiceKey = (type) =>
      cdp("Input.dispatchKeyEvent", {
        type,
        code: "ArrowRight",
        key: "ArrowRight",
        windowsVirtualKeyCode: 39,
      });
    await practiceKey("keyDown");
    await js("stepGame(65)");
    await practiceKey("keyUp");
    assert.match(
      await js('document.querySelector("#routeGoal").textContent'),
      /حمله/,
    );
    await js("stepGame(100)");
    assert.match(
      await js('document.querySelector("#routeGoal").textContent'),
      /تجربه/,
    );
    await capture("v32-practice-pickup-webgl");
    await practiceKey("keyDown");
    await js("stepGame(83)");
    await practiceKey("keyUp");
    assert.equal(await screen(), "upgrade");
    await click('[data-gear="speed"]');
    assert.equal(await screen(), "practiceResult");
    await capture("v32-practice-complete-webgl");
    assert.equal(
      JSON.parse(await js("localStorage.getItem('last-signal-v1')")).coins +
        JSON.parse(await js("localStorage.getItem('last-signal-v1')")).cleared,
      0,
    );
    assert.equal(await js('!!document.querySelector("#practiceDodge")'), true);
    await click("#practiceDodge");
    assert.equal(await screen(), "dodge");
    await capture("v316-practice-drill-link");
    await click("#dodgeBack");
    assert.equal(await screen(), "setup");
    await click("#setupBack");
    assert.equal(await screen(), "menu");
    await click("#start");
    assert.equal(await screen(), "story");
    await click("#briefingJournal");
    assert.equal(await screen(), "codex");
    assert.match(await journalText(), /بسته را بردار/);
    await click("#journalBack");
    assert.equal(await js("document.activeElement.id"), "briefingJournal");
    await click("#enterStage");
    assert.equal(await screen(), "play");
    const key = (type) =>
      cdp("Input.dispatchKeyEvent", {
        type,
        code: "ArrowRight",
        key: "ArrowRight",
        windowsVirtualKeyCode: 39,
      });
    await key("keyDown");
    await js("stepGame(90)");
    await key("keyUp");
    await cdp("Input.dispatchKeyEvent", {
      type: "keyDown",
      code: "Escape",
      key: "Escape",
      windowsVirtualKeyCode: 27,
    });
    assert.equal(await screen(), "pause");
    const clockAtPause = await js(
      'document.querySelector("#clock").textContent',
    );
    const rawAtPause = await js("localStorage.getItem('last-signal-v1')");
    await click("#pauseJournal");
    assert.equal(await screen(), "codex");
    assert.match(await journalText(), /هدف همین دور/);
    assert.match(await journalText(), /بسته|ایستگاه/);
    await capture("v35-journal-live-webgl");
    await js("stepGame(180)");
    await click("#journal-tab-builds");
    assert.match(await journalText(), /اکنون/);
    await click("#journalBack");
    assert.equal(await js("document.activeElement.id"), "pauseJournal");
    assert.equal(
      await js('document.querySelector("#clock").textContent'),
      clockAtPause,
    );
    assert.equal(
      await js("localStorage.getItem('last-signal-v1')"),
      rawAtPause,
    );
    assert.equal(await screen(), "pause");
    await click("#pause");
    assert.equal(await screen(), "play");
    await cdp("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await cdp("Emulation.setTouchEmulationEnabled", {
      enabled: true,
      maxTouchPoints: 1,
    });
    await js(
      `localStorage.setItem('last-signal-v1',JSON.stringify({quality:'2d',unlocked:2,coins:250,gems:10,skins:[0,2],equipped:2,campaign:{mastery:[3,1,0]},muted:true,coachOn:false}));`,
    );
    await cdp("Page.reload");
    await waitFor(
      async () =>
        (await screen()) === "menu" &&
        /2D/.test(
          await js('document.querySelector("#rendererStatus").textContent'),
        ),
      "2D mobile restart",
    );
    await js("stepGame(2)");
    await capture("mobile-2d-menu");
    const touchPractice = (type, touchPoints) =>
      cdp("Input.dispatchTouchEvent", { type, touchPoints });
    const swipePractice = async (frames) => {
      await touchPractice("touchStart", [{ x: 180, y: 440 }]);
      await touchPractice("touchMove", [{ x: 241, y: 440 }]);
      await waitFor(
        async () => await js("window.lastMove?.[0] === 241"),
        "practice touch move",
      );
      await js(`stepGame(${frames})`);
      await touchPractice("touchEnd", []);
    };
    await click("#openSetup");
    await click("#startPractice");
    await js("stepGame(5)");
    await capture("v32-practice-start-2d");
    await swipePractice(66);
    assert.match(
      await js('document.querySelector("#routeGoal").textContent'),
      /حمله/,
    );
    await js("stepGame(100)");
    await swipePractice(86);
    assert.equal(await screen(), "upgrade");
    await click('[data-gear="armor"]');
    assert.equal(await screen(), "practiceResult");
    await capture("v32-practice-complete-2d");
    await click("#practiceBack");
    for (let stage = 0; stage < 3; stage++) {
      await click(`[data-stage="${stage}"]`);
      assert.equal(await screen(), "story");
      await click("#enterStage");
      const touch = (type, points) =>
        cdp("Input.dispatchTouchEvent", { type, touchPoints: points });
      if (stage === 0) {
        const goal = () =>
          js('document.querySelector("#routeGoal").textContent');
        const move = async (dx, dy, frames) => {
          await touch("touchMove", [{ x: 180 + dx, y: 440 + dy }]);
          await waitFor(
            async () =>
              await js(
                `window.lastMove?.[0] === ${180 + dx} && window.lastMove?.[1] === ${440 + dy}`,
              ),
            "touch move to " + dx + "," + dy,
          );
          await js(`stepGame(${frames})`);
        };
        await touch("touchStart", [{ x: 180, y: 440 }]);
        await move(-48, -48, 47);
        assert.match(await goal(), /تحویل در ایستگاه/);
        await move(-48, -36, 75);
        assert.match(await goal(), /فوری/);
        await capture("mobile-2d-express");
        await move(8, -60, 77);
        await move(55, -44, 94);
        await touch("touchEnd", []);
        await js("stepGame(11)");
        await capture("mobile-2d-parcel-delivered");
        assert.match(await goal(), /بسته رسید/);
      }
      await touch("touchStart", [{ x: 180, y: 440 }]);
      await touch("touchMove", [{ x: 241, y: 418 }]);
      assert.equal(await js('document.querySelector("#stick").hidden'), false);
      await js("stepGame(120)");
      await touch(stage === 1 ? "touchCancel" : "touchEnd", []);
      await waitFor(
        async () => await js('document.querySelector("#stick").hidden'),
        "touch release clears the steering stick",
      );
      await capture(`mobile-2d-stage-${stage + 1}`);
      await click("#pause");
      assert.equal(await screen(), "pause");
      const back = await js(
        `Array.from(document.querySelectorAll('#sheet button')).find(x=>x.textContent.includes('نقشه'))?.textContent`,
      );
      assert.ok(back);
      await js(
        `Array.from(document.querySelectorAll('#sheet button')).find(x=>x.textContent===${JSON.stringify(back)}).click()`,
      );
      assert.equal(await screen(), "menu");
    }
    // Check real v2 -> v3 save restoration, then use the actual local UI.
    const profile = () =>
      js("JSON.parse(localStorage.getItem('last-signal-v1'))");
    const migrated = await profile();
    assert.equal(migrated.version, 5);
    assert.equal(migrated.equipped, 2);
    assert.deepEqual(migrated.campaign.mastery, [3, 1, 0]);
    await click("#garage");
    await js("stepGame(2)");
    await capture("v3-garage-workshop");
    const beforeUpgrade = (await profile()).coins;
    await click("#workshop-chassis");
    assert.equal((await profile()).coins, beforeUpgrade - 26);
    assert.equal((await profile()).workshop.chassis, 1);
    await click("#garage-cosmetics");
    await cdp("Emulation.setDeviceMetricsOverride", {
      width: 320,
      height: 568,
      deviceScaleFactor: 3,
      mobile: true,
      screenOrientation: { type: "portraitPrimary", angle: 0 },
    });
    await js("stepGame(2)");
    await capture("v318-garage-320");
    assert.equal(
      await js(
        'document.querySelector("#sheet").scrollWidth <= document.querySelector("#sheet").clientWidth',
      ),
      true,
    );
    assert.equal(
      await js(
        '(() => { const rows = [...document.querySelectorAll(".garageChoice")]; return rows.every((row) => row.scrollHeight <= row.clientHeight + 1); })()',
      ),
      true,
    );
    await cdp("Emulation.setDeviceMetricsOverride", {
      width: 1000,
      height: 720,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await js("stepGame(2)");
    await click('[data-skin="3"]');
    assert.equal((await profile()).equipped, 3);
    assert((await profile()).skins.includes(3));
    await js("stepGame(2)");
    await capture("v3-garage-cosmetics");
    await click("#openBackup");
    const backupDir = join(temp, "exports");
    await mkdir(backupDir, { recursive: true });
    await cdp("Browser.setDownloadBehavior", {
      behavior: "allow",
      downloadPath: backupDir,
    });
    await click("#downloadProfile");
    let backup;
    await waitFor(async () => {
      try {
        backup = JSON.parse(
          await readFile(join(backupDir, "Last-Signal-Backup.json"), "utf8"),
        );
        return backup.game === "last-signal";
      } catch {
        return false;
      }
    }, "local JSON download");
    assert.equal(backup.profile.equipped, 3);
    const importPath = join(temp, "fixture.json");
    const replacement = {
      ...backup,
      profile: { ...backup.profile, coins: 78, cleared: 3 },
    };
    await writeFile(importPath, JSON.stringify(replacement));
    const { result: inputNode } = await cdp("Runtime.evaluate", {
      expression: 'document.querySelector("#backupFile")',
    });
    await cdp("DOM.setFileInputFiles", {
      objectId: inputNode.objectId,
      files: [importPath],
    });
    await waitFor(
      async () => await js('!!document.querySelector("#restoreProfile")'),
      "preview import",
    );
    assert.notEqual((await profile()).coins, 78);
    await click("#restoreProfile");
    assert.equal((await profile()).coins, 78);
    assert.equal((await profile()).cleared, 3);
    await js(
      'document.querySelector("#sheet .actions:last-child button").click()',
    );
    await click("#garageBack");
    await click("#medals");
    assert.equal(await screen(), "medals");
    assert.equal(await js('document.querySelectorAll(".medalCard").length'), 7);
    await capture("v3-medals");
    await js('document.querySelector("#sheet .actions button").click()');
    await click("#codex");
    await click("#journal-stage-2");
    assert.match(await journalText(), /دو صدا، یک فرکانس/);
    await click("#journal-tab-archive");
    assert.match(await journalText(), /سیگنال، شهر را در یک شب/);
    await click("#journalBack");
    await cdp("Emulation.setDeviceMetricsOverride", {
      width: 320,
      height: 568,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await js("stepGame(4)");
    assert.equal(
      await js(
        'document.querySelectorAll(".cityStop[data-state=clear]").length',
      ),
      3,
    );
    await capture("v36-city-poststory-320");
    assert.equal(
      await js(
        'document.querySelector("#sheet").scrollHeight <= document.querySelector("#sheet").clientHeight + 1',
      ),
      true,
    );
    await cdp("Emulation.setDeviceMetricsOverride", {
      width: 568,
      height: 320,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await js("stepGame(4)");
    assert.equal(
      await js(
        'document.querySelector("#sheet").scrollWidth <= document.querySelector("#sheet").clientWidth + 1',
      ),
      true,
    );
    await capture("v36-city-poststory-landscape");
    assert.equal(
      await js(
        'document.querySelector("#sheet").scrollHeight <= document.querySelector("#sheet").clientHeight + 1',
      ),
      true,
    );
    await cdp("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await js("stepGame(4)");
    const preSequence = await profile();
    await click("#sequence");
    assert.equal(await screen(), "sequence");
    await click("#sequence-kit-guard");
    await click("#sequenceStart");
    assert.equal(await screen(), "play");
    assert.match(
      await js('document.querySelector("#dailyHudGoal").textContent'),
      /ایستگاه/,
    );
    await click("#pause");
    await click("#pauseJournal");
    assert.match(await journalText(), /مهلت ایستگاه/);
    await click("#journalBack");
    await js(
      'Array.from(document.querySelectorAll(".pause button")).find(x=>x.textContent.includes("خروج از رله")).click()',
    );
    assert.equal(await screen(), "sequence");
    assert.deepEqual(await profile(), preSequence);
    await click("#sequenceBack");
    await click("#daily");
    assert.equal(await screen(), "daily");
    const routeCode = () =>
      js('document.querySelector(".dailyCode")?.textContent');
    const todayCode = await routeCode();
    assert.match(todayCode, /^LS-\d{6}$/);
    assert.equal(await js('document.querySelectorAll(".dailyDay").length'), 7);
    await click(".dailyDay:nth-child(2)");
    assert.notEqual(await routeCode(), todayCode);
    await capture("v34-daily-archive");
    await click("#enterDaily");
    assert.equal(await screen(), "play");
    await js("stepGame(4)");
    assert.equal(
      await js('document.querySelector("#dailyHudClock").textContent'),
      "03:00",
    );
    await key("keyDown");
    await js("stepGame(95)");
    await key("keyUp");
    const beforePause = await js(
      'document.querySelector("#dailyHudClock").textContent',
    );
    assert.notEqual(beforePause, "03:00");
    await click("#pause");
    await js("stepGame(90)");
    assert.equal(
      await js('document.querySelector("#dailyHudClock").textContent'),
      beforePause,
    );
    await js(
      'Array.from(document.querySelectorAll(".pause button")).find(x=>x.textContent.includes("مسیر روز")).click()',
    );
    assert.equal(await screen(), "daily");
    assert.equal((await profile()).dailyRecords.length, 0);
    await click("#dailyBack");
    await click("#patrol");
    assert.equal(await screen(), "patrol");
    await click("#preset-relay");
    await click("#enterPatrol");
    await js("stepGame(2)");
    assert.match(
      await js('document.querySelector("#district").textContent'),
      /گشت خاموشی/,
    );
    assert.match(
      await js('document.querySelector("#routeGoal").textContent'),
      /خروج/,
    );
    const rawSave = () => js("localStorage.getItem('last-signal-v1')");
    const reloadMenu = async (label) => {
      await cdp("Page.reload");
      await waitFor(async () => (await screen()) === "menu", label);
    };
    const showBackup = async () => {
      await click("#garage");
      await click("#openBackup");
      assert.equal(await screen(), "backup");
    };
    const importFixture = async () => {
      const { result } = await cdp("Runtime.evaluate", {
        expression: 'document.querySelector("#backupFile")',
      });
      await cdp("DOM.setFileInputFiles", {
        objectId: result.objectId,
        files: [importPath],
      });
      await waitFor(
        async () => await js('!!document.querySelector("#restoreProfile")'),
        "backup preview is visible",
      );
    };
    // The preview is stale if the stored profile changes before confirmation.
    await reloadMenu("valid profile before restore conflict");
    await showBackup();
    await importFixture();
    await js(
      `localStorage.setItem('last-signal-v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('last-signal-v1')), coins: 83 }))`,
    );
    const changedWhilePreview = await rawSave();
    await click("#restoreProfile");
    assert.equal(await rawSave(), changedWhilePreview);
    assert.equal(
      await js('document.querySelector("#pickProfile").disabled'),
      true,
    );
    assert.equal(
      await js('document.querySelector("#downloadProfile").disabled'),
      false,
    );
    await reloadMenu("changed save after restore refusal");
    assert.equal((await profile()).coins, 83);

    // A second real Chrome tab writes the same local file's profile.
    const { targetId: peerId } = await cdp("Target.createTarget", {
      url: "about:blank",
      background: true,
    });
    const { sessionId: peer } = await cdp("Target.attachToTarget", {
      targetId: peerId,
      flatten: true,
    });
    try {
      await cdp("Network.enable", {}, peer);
      await cdp(
        "Network.setBlockedURLs",
        { urls: ["http://*", "https://*"] },
        peer,
      );
      await cdp("Page.navigate", { url: game.href }, peer);
      await cdp("Runtime.enable", {}, peer);
      await waitFor(
        async () =>
          (await js("document.body?.dataset.screen", peer)) === "menu",
        "second offline tab",
      );
      await js('document.querySelector("#mute").click()', peer);
      await waitFor(
        async () =>
          await js(
            'document.querySelector("#saveStatus").textContent.includes("بیرون از این صفحه")',
          ),
        "other tab warning",
      );
      const shared = await rawSave();
      await click("#quality");
      assert.equal(await rawSave(), shared);
      await js("stepGame(6)");
      await capture("v33-save-conflict");
    } finally {
      await cdp("Target.closeTarget", { targetId: peerId });
    }

    // Corrupt bytes must survive a settings click; only an explicit repair can replace them.
    const damaged = "{broken local JSON";
    await js(
      `localStorage.setItem('last-signal-v1', ${JSON.stringify(damaged)})`,
    );
    await reloadMenu("corrupt profile restarts without overwriting it");
    assert.match(
      await js('document.querySelector("#saveStatus").textContent'),
      /دست‌نخورده/,
    );
    await click("#mute");
    assert.equal(await rawSave(), damaged);
    await showBackup();
    await importFixture();
    assert.equal(await rawSave(), damaged);
    await click("#restoreProfile");
    assert.equal((await profile()).coins, 78);
    assert.equal((await profile()).cleared, 3);
    await js("stepGame(6)");
    await capture("v33-save-recovered");

    // A newer local save must not be overwritten even by a settings interaction.
    await js(
      `localStorage.setItem('last-signal-v1','{"version":99,"coins":3}')`,
    );
    await cdp("Page.reload");
    await waitFor(
      async () => (await screen()) === "menu",
      "future-save page restart",
    );
    assert.match(
      await js('document.querySelector("#saveStatus").textContent'),
      /جدیدتری/,
    );
    await click("#mute");
    assert.equal((await profile()).version, 99);
    assert.equal(await js("typeof window.renderTestCase"), "undefined");
    assert.equal(await js("typeof window.decorBenchmark"), "undefined");
    if (process.env.CAPTURE_FIXTURES === "1") {
      await js(
        `localStorage.setItem('last-signal-v1',${JSON.stringify(JSON.stringify(replacement.profile))})`,
      );
      await cdp("Page.navigate", {
        url: new URL("../dist/Last-Signal.test.html", import.meta.url).href,
      });
      await waitFor(
        async () => (await js("typeof window.renderTestCase")) === "function",
        "fixture app",
      );
      if (process.env.V3_SHOTS !== "0") {
        for (const mode of ["2d", "low"]) {
          for (let index = 0; index < 3; index++) {
            await js(
              `renderTestCase(${index},${JSON.stringify(mode)},"boss"); stepGame(5);`,
            );
            assert.match(
              await js('document.querySelector("#wave").textContent'),
              /جا خالی بده/,
            );
            await capture(`fixture-boss-${index + 1}-${mode}`);
            await js(
              `renderTestCase(${index},${JSON.stringify(mode)},"scenery");stepGame(4);`,
            );
            await capture(`fixture-art-${index + 1}-${mode}`);
            await js(
              `renderTestCase(${index},${JSON.stringify(mode)},"decor");stepGame(10);`,
            );
            await capture(`fixture-decor-${index + 1}-${mode}`);
          }
        }
      }
      await js('renderTestCase(1,"2d","scenery","relay");');
      const muteRect = await js(
        '(() => {const r=document.getElementById("mute").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()',
      );
      await cdp("Input.dispatchMouseEvent", {
        type: "mousePressed",
        button: "left",
        clickCount: 1,
        ...muteRect,
      });
      await cdp("Input.dispatchMouseEvent", {
        type: "mouseReleased",
        button: "left",
        clickCount: 1,
        ...muteRect,
      });
      await waitFor(
        async () => (await js("audioTestState().context")) === "running",
        "gesture unlocks offline Web Audio",
      );
      await js("stepGame(4);triggerTestCoil();");
      assert.equal(await js("audioTestState().music.stage"), 1);
      assert.equal(await js("audioTestState().field.lastCue"), "coilArc");
      await js('renderTestCase(2,"2d","scenery","relay");stepGame(3);');
      assert.equal(await js("audioTestState().music.stage"), 2);
      assert.equal(
        await js("audioTestState().music.texture"),
        "tower-resonance",
      );
      await click("#pause");
      assert.equal(await js("audioTestState().field.active"), false);
      assert.equal(await js("audioTestState().field.muted"), true);
      assert.equal(await js("audioTestState().music.running"), false);
      await click("#musicMode");
      assert.equal((await profile()).musicOn, false);
      await click("#resume");
      await js(
        "stepGame(4);triggerTestCoil();triggerTestWarning();stepGame(3);",
      );
      assert.equal(await js("audioTestState().music.running"), false);
      assert.equal(await js("audioTestState().music.lastCue"), "warning");
      assert.equal(await js("audioTestState().field.lastCue"), "coilArc");
      assert.equal(await js("audioTestState().music.lastWarning"), "disc");
      assert.equal(await js("audioTestState().field.ducked"), true);
      await waitFor(async () => {
        await js('warningFixture("lane");');
        return (await js("audioTestState().music.lastWarning")) === "lane";
      }, "warning cue after throttle");
      await js("stepGame(4);");
      assert.equal(await js("audioTestState().music.lastWarning"), "lane");
      assert.match(
        await js('document.querySelector("#notch").textContent'),
        /آزمون هشدار/,
      );
      const contourFixture = (params) =>
        js(`audioOfflineFixture(${JSON.stringify(params)})`, undefined, true);
      const contours = [];
      for (const shape of ["lane", "annulus", "sector", "disc"]) {
        const contour = await contourFixture({ shape });
        assert.equal(contour.lastWarning, shape);
        assert(contour.peak > 0.025 && contour.peak < 0.12);
        assert(contour.initial.peak < 0.00001 && contour.after.peak < 0.00001);
        contours.push(contour);
      }
      assert.equal(new Set(contours.map((cue) => cue.bands.join(","))).size, 4);
      const normalMix = await contourFixture({ musicOn: true, busy: true });
      const reducedMix = await contourFixture({
        musicOn: true,
        busy: true,
        danger: true,
      });
      const busyWarning = await contourFixture({
        musicOn: true,
        busy: true,
        shape: "sector",
      });
      const mutedWarning = await contourFixture({
        shape: "sector",
        muteAt: 0.46,
      });
      assert(normalMix.initial.rms > reducedMix.initial.rms * 1.4);
      assert(
        busyWarning.peak < 0.25 &&
          busyWarning.attack.rms > reducedMix.attack.rms,
      );
      assert(mutedWarning.after.peak < 0.0002);
      console.log(
        JSON.stringify({
          name: "warning-mix",
          contours: contours.map((cue) => [
            cue.lastWarning,
            cue.peak,
            cue.bands,
          ]),
          normal: normalMix.initial.rms,
          reduced: reducedMix.initial.rms,
          busyPeak: busyWarning.peak,
          mutedAfterPeak: mutedWarning.after.peak,
        }),
      );
      await click("#mute");
      await js('warningFixture("annulus");stepGame(4);');
      assert.equal(await js("audioTestState().music.lastWarning"), "lane");
      const jammerCases = [
        ["lane", /پرتوِ منشور/],
        ["annulus", /حلقهٔ اخلال/],
        ["sector", /جاروبِ کوتاه/],
      ];
      for (const mode of ["2d", "low"]) {
        for (const [map, [shape, caption]] of jammerCases.entries()) {
          const state = await js(
            `stageIncident(${JSON.stringify(mode)},${map});`,
          );
          assert.deepEqual(state, { shape, variant: map });
          assert.match(
            await js('document.querySelector("#incidentHud").textContent'),
            /مزاحم/,
          );
          assert.match(
            await js('document.querySelector("#notch").textContent'),
            caption,
          );
          assert.equal(
            await js('document.querySelector("#radio").hidden'),
            true,
          );
          await capture(`v31-jammer-${map}-${mode}`);
        }
        await js(`stageRecipe(${JSON.stringify(mode)});`);
        assert.match(
          await js(
            `document.querySelector('[data-gear="speed"] .evoFlag').textContent`,
          ),
          /ضربانِ تندرو/,
        );
        assert.equal(
          await js(
            'document.querySelectorAll(".recipeList .comboHint").length',
          ),
          2,
        );
        await capture(`v31-recipe-ready-${mode}`);
        await click('[data-gear="speed"]');
        await js("stepGame(10)");
        assert.match(
          await js('document.querySelector("#notch").textContent'),
          /ضربانِ تندرو/,
        );
        await capture(`v31-recipe-active-${mode}`);
        await js(`v3Case("arc",${JSON.stringify(mode)});`);
        await capture(`v3-coil-and-mines-${mode}`);
        if (process.env.V3_STRESS === "1") {
          const data = await js(`v3FieldBenchmark(${JSON.stringify(mode)})`);
          console.log(JSON.stringify({ name: "v3-stress", mode, ...data }));
          assert.equal(data.enemies, 52);
          assert.equal(data.drops, 84);
          // The stress scene now shows every jammer variant.
          if (mode === "low") assert(data.drawCalls <= 57);
        }
      }
      await js("openSequenceFixture()");
      const rawBeforeSequence = await rawSave();
      await click("#sequence");
      await click("#sequence-kit-guard");
      await capture("v37-sequence-intro");
      await click("#sequenceStart");
      await js("stepGame(4)");
      const originalSequence = await js("sequenceFixture()");
      assert.equal(originalSequence.stage, 0);
      assert.equal(originalSequence.kit, "guard");
      assert.equal(await js("sequenceCoachFixture()"), 0);
      await js("stepGame(6)");
      await capture("v37-sequence-field");
      assert.equal(await rawSave(), rawBeforeSequence);
      await js("finishSequenceFixture()");
      assert.equal(await screen(), "sequenceBetween");
      await js("stepGame(4)");
      await capture("v37-sequence-between");
      await click("#sequenceNext");
      const secondLeg = await js("sequenceFixture()");
      assert.equal(secondLeg.stage, 1);
      assert.equal(secondLeg.hp, 99);
      assert.equal(secondLeg.level, 4);
      assert.equal(secondLeg.weapons.armor, 2);
      assert.equal(secondLeg.xp, 8);
      await js("finishSequenceFixture()");
      await click("#sequenceNext");
      assert.equal((await js("sequenceFixture()")).stage, 2);
      await js("finishSequenceFixture()");
      assert.equal(await screen(), "sequenceResult");
      assert.match(await journalText(), /تمام شد/);
      assert.equal(
        await js('document.querySelectorAll(".sequenceList li").length'),
        3,
      );
      assert.equal(await rawSave(), rawBeforeSequence);
      await js("stepGame(4)");
      await capture("v37-sequence-result");
      await click("#sequenceRetry");
      await click("#sequenceStart");
      const retryFirst = await js("sequenceFixture()");
      assert.equal(retryFirst.stage, 0);
      assert.equal(retryFirst.level, 1);
      assert.equal(retryFirst.seed, originalSequence.seed);
      await js('finishSequenceFixture("timeout")');
      assert.equal(await screen(), "sequenceResult");
      assert.match(await journalText(), /مهلت ایستگاه تمام شد/);
      await click("#sequenceRetry");
      await click("#sequenceStart");
      await js('finishSequenceFixture("failed")');
      assert.equal(await screen(), "sequenceResult");
      assert.match(await journalText(), /موتور از حرکت ایستاد/);
      assert.equal(await rawSave(), rawBeforeSequence);
      await click("#sequenceBack");
      await js("openDailyFixture();stepGame(4);");
      assert.equal(await screen(), "daily");
      await click(".dailyDay:nth-child(4)");
      const savedBeforeDaily = await profile();
      await click("#enterDaily");
      await js("stepGame(7)");
      const route = await js("dailyFixture()");
      await capture("v34-daily-field");
      await js("finishDailyFixture(true,74.5)");
      assert.equal(await screen(), "dailyResult");
      const { dailyRecords: achieved, ...afterDaily } = await profile();
      const { dailyRecords: beforeRecords, ...beforeDaily } = savedBeforeDaily;
      assert.deepEqual(afterDaily, beforeDaily);
      assert.equal(achieved.length, beforeRecords.length + 1);
      assert.equal(achieved[0].day, route.day);
      assert.equal(achieved[0].seconds, 75);
      await js("stepGame(4)");
      await capture("v34-daily-result");
      await click("#retryDaily");
      const retry = await js("dailyFixture()");
      for (const field of ["day", "map", "kit", "seed"])
        assert.equal(retry[field], route[field]);
      await js("finishDailyFixture(true,91.5)");
      assert.deepEqual((await profile()).dailyRecords, achieved);
      await click("#retryDaily");
      await js("finishDailyFixture(false,179.99)");
      assert.equal(await screen(), "dailyResult");
      assert.match(
        await js('document.querySelector("#sheet").textContent'),
        /وقت سه‌دقیقه‌ای/,
      );
      assert.deepEqual((await profile()).dailyRecords, achieved);
      await click("#dailyBack");
      await js('renderTestCase(1,"2d","dispatch");openTestPatrol();');
      await click("#preset-relay");
      await click("#enterPatrol");
      await js("stagePatrolSurge();");
      assert.match(
        await js('document.querySelector("#notch").textContent'),
        /جهشِ ولتاژ/,
      );
      await capture("v31-patrol-surge");
      await js('renderTestCase(1,"2d","dispatch");openTestPatrol();');
      await click("#enterPatrol");
      await js("stagePatrolExit(); stepGame(4);");
      assert.match(
        await js('document.querySelector("#routePin").textContent'),
        /خروج/,
      );
      await capture("v3-patrol-extraction");
      await js("stepGame(56)");
      assert.equal(await screen(), "patrolResult");
      assert.equal((await profile()).patrolRecord.stations, 3);
      assert((await profile()).medals.includes("patrol"));
      await js('renderTestCase(2,"2d","choices");stepGame(5);');
      assert.equal(
        await js('document.querySelector("#routePinAlt").hidden'),
        false,
      );
      await capture("fixture-tower-choice-mobile");
      await cdp("Emulation.setDeviceMetricsOverride", {
        width: 320,
        height: 568,
        deviceScaleFactor: 3,
        mobile: true,
      });
      await js("openDailyFixture();stepGame(4);");
      await capture("v34-daily-320");
      assert.equal(
        await js("document.documentElement.scrollWidth <= innerWidth"),
        true,
      );
      await click("#enterDaily");
      await js("stepGame(4)");
      assert.equal(
        await js('document.querySelector("#dailyHud").hidden'),
        false,
      );
      await capture("v34-daily-field-320");
      await click("#pause");
      await click("#pauseJournal");
      assert.match(await journalText(), /مهلت مسیر روز/);
      await capture("v35-journal-daily-320");
      await click("#journal-tab-builds");
      assert.match(await journalText(), /اکنون/);
      assert.equal(
        await js(
          'document.querySelector("#sheet").scrollWidth <= document.querySelector("#sheet").clientWidth',
        ),
        true,
      );
      await capture("v35-journal-builds-320");
      await cdp("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: 160, y: 490 }],
      });
      for (const y of [455, 405, 365, 325])
        await cdp("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: 160, y }],
        });
      await cdp("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await waitFor(
        async () => await js('document.querySelector("#sheet").scrollTop > 20'),
        "320px journal can scroll by touch",
      );
      await capture("v35-journal-scroll-320");

      // Layout resize alone should not park the bike. An actual orientation event does.
      await cdp("Emulation.setDeviceMetricsOverride", {
        width: 320,
        height: 568,
        deviceScaleFactor: 3,
        mobile: true,
        screenOrientation: { type: "portraitPrimary", angle: 0 },
      });
      await waitFor(
        async () =>
          await js(
            'globalThis.screen.orientation.angle === 0 && globalThis.screen.orientation.type === "portrait-primary"',
          ),
        "emulated portrait orientation applied",
      );
      await js("beginSteeringFixture();stepGame(4)");
      await key("keyDown");
      await js("stepGame(15)");
      const steeringBeforeTurn = await js("steeringFixture()");
      assert(steeringBeforeTurn.vx > 0 && steeringBeforeTurn.keys === 1);
      await cdp("Emulation.setDeviceMetricsOverride", {
        width: 320,
        height: 608,
        deviceScaleFactor: 3,
        mobile: true,
        screenOrientation: { type: "portraitPrimary", angle: 0 },
      });
      await js("stepGame(3)");
      assert.equal(await screen(), "play");
      await cdp("Emulation.setDeviceMetricsOverride", {
        width: 568,
        height: 320,
        deviceScaleFactor: 2,
        mobile: true,
        screenOrientation: { type: "landscapePrimary", angle: 90 },
      });
      await waitFor(
        async () => (await screen()) === "pause",
        "real orientation change parks bike",
      );
      const parked = await js("steeringFixture()");
      assert.equal(parked.frozen, "turn");
      assert.equal(
        parked.keys + Number(parked.pointer) + parked.vx + parked.vz,
        0,
      );
      await js("stepGame(60)");
      assert.deepEqual(await js("steeringFixture()"), parked);
      await key("keyUp");
      await js("stepGame(4)");
      await capture("v38-turn-parked");
      await cdp("Emulation.setDeviceMetricsOverride", {
        width: 320,
        height: 568,
        deviceScaleFactor: 3,
        mobile: true,
        screenOrientation: { type: "portraitPrimary", angle: 0 },
      });
      await click("#resume");
      await js("stepGame(12)");
      const resumed = await js("steeringFixture()");
      assert.equal(resumed.x, parked.x);
      assert.equal(resumed.z, parked.z);
      assert(resumed.seconds > parked.seconds);
      await key("keyDown");
      await js("stepGame(15)");
      assert((await js("steeringFixture()")).x > resumed.x);
      await js(
        'window.dispatchEvent(new PageTransitionEvent("pagehide", {persisted: true}))',
      );
      assert.equal(await screen(), "pause");
      assert.equal((await js("steeringFixture()")).keys, 0);
      assert.equal((await js("steeringFixture()")).frozen, "background");
      await key("keyUp");
      await js("beginSteeringFixture();stepGame(4)");
      await cdp("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: 160, y: 425 }],
      });
      await cdp("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: 215, y: 425 }],
      });
      await waitFor(
        async () => (await js("steeringFixture()")).pointer,
        "one-finger steering captures pointer",
      );
      await js("stepGame(10)");
      await cdp("Emulation.setDeviceMetricsOverride", {
        width: 568,
        height: 320,
        deviceScaleFactor: 2,
        mobile: true,
        screenOrientation: { type: "landscapePrimary", angle: 90 },
      });
      await waitFor(
        async () => (await screen()) === "pause",
        "rotation releases held touch",
      );
      const touchParked = await js("steeringFixture()");
      assert.equal(touchParked.frozen, "turn");
      assert.equal(touchParked.pointer, false);
      assert.equal(touchParked.vx + touchParked.vz, 0);
      await cdp("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await cdp("Emulation.setDeviceMetricsOverride", {
        width: 320,
        height: 568,
        deviceScaleFactor: 3,
        mobile: true,
        screenOrientation: { type: "portraitPrimary", angle: 0 },
      });
      await waitFor(
        async () =>
          await js(
            'globalThis.screen.orientation.type === "portrait-primary" && innerWidth === 320 && innerHeight === 568',
          ),
        "portrait restored before new fixture",
      );
      assert.equal(await screen(), "pause");
      await js('renderTestCase(1,"2d","upgrade","guard");stepGame(10);');
      assert.equal(
        await js('document.querySelectorAll("[data-pick]").length'),
        3,
      );
      await capture("fixture-mobile-320-upgrade");
      await js('renderTestCase(0,"2d","dispatch");stepGame(7);');
      assert.equal(
        await js(
          'document.querySelector("#nightShift").getAttribute("aria-pressed")',
        ),
        "false",
      );
      await click("#nightShift");
      assert.equal(
        await js(
          'document.querySelector("#nightShift").getAttribute("aria-pressed")',
        ),
        "true",
      );
      await click("#reliefMode");
      assert.deepEqual(
        await js(
          '["nightShift","reliefMode"].map(id=>document.getElementById(id).getAttribute("aria-pressed"))',
        ),
        ["false", "true"],
      );
      assert.equal(
        await js(
          `(() => { const a=document.querySelector('#openDispatch').getBoundingClientRect(),b=document.querySelector('#sheet').getBoundingClientRect();return a.bottom <= b.bottom; })()`,
        ),
        true,
      );
      await capture("fixture-mobile-320-briefing");
      await js('renderTestCase(2,"2d","dispatch");stepGame(1);');
      await click("#openDispatch");
      assert.equal(await screen(), "dispatch");
      await capture("fixture-mobile-320-contract");
      await click("#toggleDispatch");
      assert.match(
        await js('document.querySelector("#openDispatch").textContent'),
        /قرارداد فعال/,
      );
      await click("#enterStage");
      await js("testDispatchField();stepGame(10);");
      assert.equal(
        await js('document.querySelector("#dispatchPin").hidden'),
        false,
      );
      assert.match(
        await js('document.querySelector("#dispatchGoal").textContent'),
        /آنتن پشتیبان/,
      );
      assert.equal(
        await js(
          'document.querySelector("#gfx canvas").width === Math.round(document.querySelector("#gfx").clientWidth*1.6)',
        ),
        true,
      );
      await capture("fixture-mobile-320-contract-field");
      await click("#pause");
      await click("#readability");
      assert.equal(
        await js(
          'document.querySelector("#readability").getAttribute("aria-pressed")',
        ),
        "true",
      );
      assert.equal(
        await js(
          `JSON.parse(localStorage.getItem('last-signal-v1')).readability`,
        ),
        true,
      );
      await click("#resume");
      await js("stepGame(4)");
      assert.equal(
        await js("document.documentElement.dataset.readable"),
        "true",
      );
      await capture("fixture-mobile-320-readable");
      await js("openSetupFixture();stepGame(6);");
      assert.equal(await screen(), "setup");
      await capture("v32-settings-320");
      const setupMetrics = await js(
        '({ w: innerWidth, h: innerHeight, scroll: document.querySelector("#sheet").scrollHeight, box: document.querySelector("#sheet").clientHeight })',
      );
      assert(
        setupMetrics.scroll <= setupMetrics.box + 1,
        JSON.stringify(setupMetrics),
      );
      await click("#openDodge");
      assert.equal(
        await js(`(() => {
        const sheet = document.querySelector("#sheet"), box = sheet.getBoundingClientRect();
        const picks = [...document.querySelectorAll(".dodgePicks button")].map((b) => b.getBoundingClientRect());
        return sheet.scrollHeight <= sheet.clientHeight + 1 && picks.length === 7 && picks.every((p) => p.left >= box.left - 1 && p.right <= box.right + 1 && p.top >= box.top - 1 && p.bottom <= box.bottom + 1) && document.querySelector("#dodgeStart").getBoundingClientRect().bottom <= box.bottom + 1;
      })()`),
        true,
      );
      await capture("v310-dodge-chooser-320");
      await click("#dodge-pick-3");
      await click("#dodgeStart");
      const dodgeTouch = (type, touchPoints) =>
        cdp("Input.dispatchTouchEvent", { type, touchPoints });
      await dodgeTouch("touchStart", [{ x: 154, y: 400 }]);
      await dodgeTouch("touchMove", [{ x: 210, y: 400 }]);
      await waitFor(
        async () => await js("window.lastMove?.[0] === 210"),
        "drill touch moves right",
      );
      await js("stepGame(44)");
      assert.match(
        await js('document.querySelector("#routeGoal").textContent'),
        /از ناحیهٔ خطر بیرون برو/,
      );
      await capture("v310-dodge-disc-320");
      await js("stepGame(130)");
      await dodgeTouch("touchEnd", []);
      assert.equal(await screen(), "dodgeResult");
      assert.match(await journalText(), /بیرون از خطر/);
      await click("#dodgeChoose");
      await click("#dodgeBack");
      await click("#startPractice");
      await js("stepGame(5)");
      assert.equal(await js("motionFixture()"), false);
      assert.equal(
        await js('!document.querySelector("#routePin").hidden'),
        true,
      );
      assert.equal(
        await js(`(() => {
        const bar=document.querySelector('#routeHud').getBoundingClientRect();
        const pin=document.querySelector('#routePin').getBoundingClientRect();
        const view=document.querySelector('#arena').getBoundingClientRect();
        return pin.top > bar.bottom && pin.right <= view.right && pin.left >= view.left;
      })()`),
        true,
      );
      await capture("v32-practice-320-readable");
      for (const mode of ["2d", "low"]) {
        await js(`stageIncident(${JSON.stringify(mode)},2);stepGame(3);`);
        assert.equal(await js("motionFixture()"), false);
        assert.match(
          await js('document.querySelector("#notch").textContent'),
          /جاروبِ کوتاه/,
        );
        await capture(`v32-danger-readable-${mode}`);
      }
      await js('renderTestCase(2,"2d","dispatch");stepGame(3);');
      await click("#openDispatch");
      await click("#toggleDispatch");
      await click("#enterStage");
      await js("testDispatchField();stepGame(10);");
      await cdp("Emulation.setDeviceMetricsOverride", {
        width: 568,
        height: 320,
        deviceScaleFactor: 2,
        mobile: true,
        screenOrientation: { type: "landscapePrimary", angle: 90 },
      });
      await waitFor(
        async () => (await screen()) === "pause",
        "landscape dispatch waits for explicit resume",
      );
      await click("#resume");
      await js("stepGame(3)");
      assert.equal(
        await js(
          `(() => {const pins=[...document.querySelectorAll('.routePin:not([hidden])')].map(x=>x.getBoundingClientRect()).sort((a,b)=>a.left-b.left);return pins.length === 3 && pins.slice(1).every((p,i)=>p.left >= pins[i].right || p.top >= pins[i].bottom || p.bottom <= pins[i].top);})()`,
        ),
        true,
      );
      await capture("fixture-mobile-landscape-readable");
      assert.equal(
        await js("document.documentElement.scrollWidth <= innerWidth"),
        true,
      );
    }
    if (await js('typeof failPlain === "function"')) {
      await js("failPlain()");
      assert.equal(await screen(), "failed");
      assert.equal(
        await js('!!document.querySelector("#practiceShape")'),
        false,
      );
      await js('failWithWarning("annulus")');
      assert.equal(await screen(), "failed");
      assert.equal(
        await js('!!document.querySelector("#practiceShape")'),
        true,
      );
      const failureFits = () =>
        js(`(() => {
        const sheet = document.querySelector("#sheet");
        const box = sheet.getBoundingClientRect();
        return sheet.scrollTop === 0 && ["#practiceShape", "#retry"].every((id) => {
          const b = document.querySelector(id).getBoundingClientRect();
          return b.top >= box.top - 1 && b.bottom <= box.bottom + 1;
        });
      })()`);
      assert.equal(await failureFits(), true);
      await capture("v312-failed-practice");
      await click("#practiceShape");
      assert.equal(await screen(), "dodge");
      assert.equal(
        await js(
          'document.querySelector("#dodge-pick-1").getAttribute("aria-pressed")',
        ),
        "true",
      );
      await click("#dodgeBack");
      assert.equal(await screen(), "setup");
      await cdp("Emulation.setDeviceMetricsOverride", {
        width: 320,
        height: 568,
        deviceScaleFactor: 3,
        mobile: true,
        screenOrientation: { type: "portraitPrimary", angle: 0 },
      });
      await js('failWithWarning("sector")');
      assert.equal(await screen(), "failed");
      assert.equal(await failureFits(), true);
      await capture("v312-failed-portrait");
      await cdp("Emulation.setDeviceMetricsOverride", {
        width: 1000,
        height: 720,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await js('failWithWarning("lane")');
      assert.equal(await failureFits(), true);
      await capture("v312-failed-desktop");
      await cdp("Emulation.setDeviceMetricsOverride", {
        width: 568,
        height: 320,
        deviceScaleFactor: 2,
        mobile: true,
        screenOrientation: { type: "landscapePrimary", angle: 90 },
      });
    }
    const { identifier } = await cdp("Page.addScriptToEvaluateOnNewDocument", {
      source: `
      const nativeContext=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type,...args) {
        if(type==='webgl'||type==='webgl2'||type==='experimental-webgl')return null;
        return nativeContext.call(this,type,...args);
      };
    `,
    });
    await js(
      `localStorage.setItem('last-signal-v1',JSON.stringify({quality:'auto'}))`,
    );
    await cdp("Page.navigate", { url: game.href });
    await waitFor(
      async () =>
        (await screen()) === "menu" &&
        /^2D/.test(
          await js('document.querySelector("#rendererStatus")?.textContent'),
        ),
      "automatic offline Canvas fallback with WebGL disabled",
    );
    await cdp("Page.removeScriptToEvaluateOnNewDocument", { identifier });
    assert.deepEqual(faults, []);
    assert.deepEqual(external, []);
    console.log(
      "Browser offline smoke passed: desktop WebGL + keyboard + pause, all 3 districts on 390×844 Canvas2D + touch, no page exceptions or external requests.",
    );
    ws.close();
  }
} finally {
  chrome.kill("SIGTERM");
  if (chrome.exitCode === null && chrome.signalCode === null)
    await once(chrome, "exit").catch(() => {});
  await rm(temp, { recursive: true, force: true, maxRetries: 2 });
}
