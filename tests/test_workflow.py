"""Local regression tests. All files and service calls are isolated from the operator's workspace."""
import asyncio
import json
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import Mock, patch

from fastapi import HTTPException
from PIL import Image

from app import crawler_engine, exporter, main, public_relay, settings, vault_index, video_v3_pro


class WorkflowTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.brand = {
            "id": "trial", "name": "Example", "paths": {"output_root": str(self.root)},
            "product_lines": [{"code": "EX", "name": "Boxes", "cn": "纸盒"}],
            "active_platforms": ["instagram", "youtube"], "skipped_platforms": [],
        }
        self.override(settings, "PROJECTS_DIR", self.root)
        self.override(settings, "load_brand", lambda *args: self.brand)
        self.project = settings.save_project(settings.default_project_payload(
            brand_id="trial", issue_no=1, title_cn="Samples: matte / glossy?",
        ))
        self.pid = self.project["id"]

    def override(self, module, key, value):
        p = patch.object(module, key, value)
        self.addCleanup(p.stop)
        return p.start()

    def test_delayed_task_preserves_new_edits_and_rejects_stale_save(self):
        original = settings.load_project(self.pid)
        edited = settings.load_project(self.pid)
        edited["copy"]["ig_caption"] = "Typed while waiting"
        main.api_update_project(self.pid, edited, f'"{original["revision"]}"')
        main._store_copy(original, {"ig_caption": "Old", "fb_caption": "New"})
        main._store_outputs(self.pid, {"last_render_at": 10})
        final = settings.load_project(self.pid)
        self.assertEqual(final["copy"]["ig_caption"], "Typed while waiting")
        self.assertEqual(final["copy"]["fb_caption"], "New")
        with self.assertRaises(HTTPException) as caught:
            main.api_update_project(self.pid, original, f'"{original["revision"]}"')
        self.assertEqual(caught.exception.status_code, 412)
        self.assertEqual(settings.load_project(self.pid)["outputs"]["last_render_at"], 10)

    def test_deleted_plan_is_not_recreated_by_late_task(self):
        settings.delete_project(self.pid)
        with self.assertRaises(HTTPException):
            main._store_outputs(self.pid, {"zip_path": "old.zip"})
        self.assertIsNone(settings.load_project(self.pid))

    def test_upload_collision_and_interrupted_stream(self):
        class Upload:
            async def stream(self):
                yield b"fixture"
                if self.interrupted:
                    raise ConnectionError

        self.override(main, "UPLOADS_DIR", self.root)
        self.override(main, "get_or_create_thumb", Mock())
        self.override(main, "invalidate_vault_cache", Mock())
        self.override(main, "time", Mock(time=lambda: 100))
        req = Upload()
        req.interrupted = False
        for _ in range(2):
            asyncio.run(main.api_upload_asset("trial", req, "pic.jpg", "EX"))
        req.interrupted = True
        with self.assertRaises(ConnectionError):
            asyncio.run(main.api_upload_asset("trial", req, "pic.jpg", "EX"))
        self.assertEqual(len(list(self.root.rglob("*.jpg"))), 2)
        self.assertFalse(list(self.root.rglob("*.part")))

    def test_failed_withdrawal_keeps_share_record_and_duplicate_issue_is_isolated(self):
        relay = public_relay
        repo = self.root / "mirror"
        repo.mkdir()
        self.override(relay, "PUBLISH_INDEX_FILE", self.root / "index.json")
        self.override(relay, "_ensure_cdn_repo", lambda *a, **k: repo)
        self.override(relay, "get_cdn_base_url", lambda: ("https://example.invalid", "demo", "media"))
        self.override(relay, "load_brand", lambda *a: self.brand)
        self.override(relay, "_head_check", lambda *a: {"ok": True})
        src = self.root / "cover.jpg"
        src.touch()
        self.override(relay, "_collect_project_release_files", lambda *a: ({"cover.jpg": str(src)}, None))
        failure = False

        def fake_git(cmd, **kwargs):
            self.assertEqual(cmd[0], "git")
            return Mock(returncode=int(failure and cmd[1] == "push"), stdout="staged" if cmd[1] == "status" else "")

        self.override(relay, "_run", fake_git)
        first = relay.publish_project_to_cdn(self.pid)
        second = settings.save_project(dict(self.project, id="second"))
        other = relay.publish_project_to_cdn(second["id"])
        self.assertNotEqual(first["rel_subdir"], other["rel_subdir"])
        failure = True
        with self.assertRaises(RuntimeError):
            relay.remove_project_from_cdn(self.pid)
        self.assertIn(self.pid, relay._load_index())
        self.assertTrue((repo / other["rel_subdir"] / "cover.jpg").is_file())

    def test_product_filter_and_direct_url_limit(self):
        self.override(crawler_engine, "UPLOADS_DIR", self.root)
        self.override(crawler_engine, "load_brand", lambda *args: self.brand)
        self.override(crawler_engine, "_append_crawl_history", Mock())
        download = self.override(crawler_engine, "_download_clean_image",
                                 Mock(return_value=(self.root / "source.jpg", "")))
        result = crawler_engine.run_crawl_job(
            brand_id="trial", sku_code="EX", source_mode="direct_url", limit=1,
            direct_urls=["https://example.invalid/1.jpg", "https://example.invalid/2.jpg"],
        )
        self.assertEqual(result["stats"]["saved"], 1)
        self.assertEqual(download.call_count, 1)
        rows = [{"is_upload": True, "sku_code": sku} for sku in ("EX", "crawled_EX", "crawled_Y")]
        self.override(vault_index, "load_vault_index", lambda **kwargs: rows)
        self.assertEqual(vault_index.query_vault("trial", sku_code="EX")["total"], 2)
        self.assertEqual(vault_index.query_vault("trial", sku_code="crawled_EX")["total"], 1)

    def test_blank_narration_does_not_shift_the_next_clip(self):
        path = self.root / "clip.mp4"
        path.touch()
        self.project["timeline_clips"] = [
            {"type": t, "abs_path": str(path)} for t in ("video", "image", "video")
        ]
        v = video_v3_pro
        self.override(settings, "get_brand_svgs", lambda *a: {"white": ""})
        self.override(v, "_probe_wh", lambda p: (1080, 1920))
        self.override(v, "generate_voice_segments", lambda specs, *a, **kw: [
            {"key": key, "duration": 3} for key, _ in specs
        ])
        # Stop before rendering any media. Inspect only the scene assignments.
        render = self.override(v, "render_v3_pro_video", Mock(side_effect=InterruptedError))
        with self.assertRaises(InterruptedError):
            v.build_project_v3_pro(self.project, self.root, self.root, voiceover_lines=["", "Second"])
        self.assertEqual(render.call_args.kwargs["voice_scene_map"], [("seg_01", "sc_01")])

    def test_vertical_package_and_channel_selection(self):
        self.override(exporter, "load_brand", lambda *a: self.brand)
        self.override(exporter, "build_jianying_draft", Mock(return_value={"draft_dir": "fixture"}))
        self.project["copy"]["ig_first_comment"] = "Sample comment"
        video = self.root / "vertical.mp4"
        video.touch()
        track = self.root / "placeholder.wav"
        track.touch()
        report = {
            "main_9x16": {"file": str(video)}, "whatsapp_12s": {"file": str(video)},
            "audio_main_wav": str(track),
        }
        visuals = {}
        for slot in ("cover_9x16", "cover_16x9", "pin_2x3", "post_4x5"):
            path = self.root / (slot + ".jpg")
            Image.new("RGB", (32, 32)).save(path)
            visuals[slot] = str(path)
        for active in (["instagram", "youtube"], []):
            self.brand["active_platforms"] = active
            result = exporter.export_release_package(self.project, visuals, report, self.root)
            with zipfile.ZipFile(result["zip_path"]) as package:
                self.assertIsNone(package.testzip())
                job = json.loads(package.read("publish_job_post01.json"))
                self.assertEqual([post["platform"] for post in job["posts"]], active)
                if active:
                    self.assertEqual(job["posts"][0]["first_comment"], "Sample comment")
                else:
                    self.assertIn("不要发布", result["grok_prompt"])
            manifest = public_relay._synthesize_job_from_project(self.project, self.brand, {})
            self.assertEqual(set(manifest["platforms"]), {"instagram", "youtube_shorts"} if active else set())
