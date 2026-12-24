"""Browser regressions with an in-memory API. No running Studio server required."""
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

from app import settings


class EditorTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.browser = pw.chromium.launch()
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        web = Path(__file__).resolve().parents[1] / "web"
        brand = {"id": "trial", "name": "Trial", "product_lines": [{"code": "SKU", "name": "Box", "cn": "纸盒"}]}
        with patch.object(settings, "load_brand", return_value=brand):
            projects = [settings.default_project_payload("trial", i, f"Plan {i}") for i in range(1, 3)]
        for i, project in enumerate(projects):
            project["id"] = f"plan{i}"
        fixtures = {
            "/api/meta": {
                "brand": brand, "brands": [brand], "templates": settings.CONTENT_TEMPLATES,
                "statuses": settings.CAMPAIGN_STATUSES, "all_platforms": settings.ALL_PLATFORMS,
                "i2i_presets": [], "vault_stats": {"total": 0, "images": 0, "videos": 0},
                "verified_clips_count": 0,
            },
            "/api/brands/trial/clips": {"clips": []},
            "/api/crawler/meta": {"history": []},
            "/api/vault": {"items": [], "total": 0, "page_size": 25},
            "/api/projects": {"projects": projects},
            "/api/projects/plan0": projects[0],
            "/api/projects/plan1": projects[1],
            "/api/jobs": {"jobs": [], "running": 0},
        }
        self.errors = []
        self.outstanding = []

        def respond(route):
            path = urlsplit(route.request.url).path
            if path == "/":
                route.fulfill(path=web / "index.html")
            elif path.startswith("/static/"):
                route.fulfill(path=web / Path(path).name)
            elif route.request.method in ("PUT", "POST"):
                self.outstanding.append(route)
            elif path in fixtures:
                route.fulfill(json=fixtures[path])
            else:
                self.errors.append(f"unexpected request {path}")
                route.abort()

        self.page = self.browser.new_page()
        self.addCleanup(self.page.close)
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.route("**/*", respond)
        self.page.goto("http://localhost/")
        self.page.wait_for_function("!!CRAWL_META && !!CURRENT_PROJECT", timeout=4000)
        self.js = self.page.evaluate

    def tearDown(self):
        self.assertEqual(self.errors, [])
        self.assertFalse(self.outstanding)

    def take_request(self):
        for _ in range(100):
            self.page.wait_for_timeout(10)
            if self.outstanding:
                return self.outstanding.pop(0)
        self.fail("The editor did not send the expected request")

    def test_keep_typing_while_saving(self):
        self.js("() => {window.pending = saveCurrentProject()}")
        save = self.take_request()
        self.js("() => {setVal('p_title_cn','new title'); onMetaFieldChange()}")
        save.fulfill(json=save.request.post_data_json)
        self.js("window.pending")
        self.assertTrue(self.js("IS_DIRTY && CURRENT_PROJECT.title_cn === 'new title'"))

    def test_late_save_cannot_start_an_export_on_another_plan(self):
        self.js("() => {window.pending = triggerExport()}")
        save = self.take_request()
        self.js("openProject('plan1')")
        save.fulfill(json=save.request.post_data_json)
        self.js("window.pending")
        self.assertEqual(self.js("CURRENT_PROJECT.id"), "plan1")

    def test_late_generated_copy_stays_in_original_plan(self):
        self.js("() => {window.pending = generateCopyWithAI()}")
        save = self.take_request()
        save.fulfill(json=save.request.post_data_json)
        generate = self.take_request()
        self.js("openProject('plan1')")
        generate.fulfill(json={"copy": {"ig_caption": "old plan"}})
        self.js("window.pending")
        self.assertNotEqual(self.js("CURRENT_PROJECT.copy.ig_caption"), "old plan")

    def test_last_preview_wins(self):
        self.js("selectPreviewSlot('cover_9x16')")
        old = self.take_request()
        self.js("selectPreviewSlot('post_4x5')")
        new = self.take_request()
        new.fulfill(json={"width": 1080, "height": 1350, "html": "new"})
        self.page.wait_for_function("byId('liveCanvasFrame').srcdoc==='new'", timeout=2000)
        old.fulfill(json={"width": 1080, "height": 1920, "html": "old"})
        self.page.wait_for_timeout(80)
        self.assertEqual(self.js("byId('liveCanvasFrame').srcdoc"), "new")

    def test_clip_moves_and_silent_gaps(self):
        lines = self.js("""() => {
            CURRENT_PROJECT.timeline_clips = ['video','image','video','video'].map(type => ({type, duration:3}));
            setVal('v3VoiceLines', 'First\\n\\nThird\\nExtra');
            onVoiceoverEdit();
            moveClip(3, -1);
            delClip(0);
            pullFormIntoProject();
            return [CURRENT_PROJECT.voiceover_lines, videoClips().map(c=>c.vo_line)];
        }""")
        self.assertEqual(lines, [["Third", "", "Extra"], ["Third", ""]])
