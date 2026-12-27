"""Run with python server/tests/tv4/web.py after installing Python Playwright and Chromium."""
import csv
import json
import os
import re
import socket
import subprocess
import time
import unittest
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
SERVER = ROOT / "server"


def money(n):
    return f"{n:,.0f}".replace(",", ".") + " ₫"


def normalize(s):
    return " ".join(s.split())


def listening(port):
    with socket.socket() as sock:
        sock.settimeout(.15)
        return sock.connect_ex(("127.0.0.1", port)) == 0


def stop(proc):
    if proc.poll() is None:
        proc.terminate()
        proc.wait(timeout=10)


class TV4(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if listening(14000) or listening(15173):
            raise RuntimeError("Test ports 14000 and 15173 must be free.")
        raw = subprocess.check_output(
            ["node", "-r", "dotenv/config", "tests/tv4/expected.cjs"], cwd=SERVER, timeout=60)
        meta, cls.paid, cls.plans, cls.products, cls.tiers, cls.members, cls.history = json.loads(raw)
        cls.year = str(meta[0]["yr"])
        cls.member_id = meta[0]["member_id"]
        if not cls.history or not cls.paid:
            raise RuntimeError("Tests require paid invoices and at least one points transaction.")
        print(f"DB {meta[0]['db']} | {len(cls.paid)} paid invoices | year {cls.year}", flush=True)
        for port, folder, args in [
            (14000, SERVER, ["-r", "dotenv/config", "-e",
                             "require('./src/app').listen(14000,'127.0.0.1')"]),
            (15173, ROOT / "client", ["--input-type=module", "-e",
                "import {createServer} from 'vite';"
                "const target='http://127.0.0.1:14000';"
                "const vite=await createServer({server:{host:'127.0.0.1',port:15173,"
                "strictPort:true,proxy:{'/api':{target},'/uploads':{target}}}});"
                "await vite.listen()"]),
        ]:
            proc = subprocess.Popen(["node", *args], cwd=folder, stdout=subprocess.DEVNULL,
                                    creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
            cls.addClassCleanup(stop, proc)
            for _ in range(100):
                if proc.poll() is not None:
                    raise RuntimeError(f"Server failed on port {port}")
                if listening(port):
                    break
                time.sleep(.15)
            else:
                raise TimeoutError(port)
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        executable = os.getenv("TV4_CHROMIUM")
        if not executable and os.name == "nt" and not Path(pw.chromium.executable_path).exists():
            cache = Path(os.environ["LOCALAPPDATA"]) / "ms-playwright"
            shells = sorted(cache.glob("chromium_headless_shell-*/**/chrome-headless-shell.exe"))
            if shells:
                executable = str(shells[-1])
        cls.browser = pw.chromium.launch(executable_path=executable)
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.page = p = self.browser.new_page(viewport={"width": 1440, "height": 900})
        self.addCleanup(p.close)
        p.set_default_timeout(10000)
        self.errors = []
        p.on("pageerror", lambda e: self.errors.append(str(e)))
        p.on("response", lambda r: self.errors.append((r.status, urlsplit(r.url).path))
             if r.status >= 400 else None)
        p.add_init_script(f"sessionStorage.setItem('fitlife.active-member.v2','HV{self.member_id:04d}')")
        self.start = time.monotonic()

    def tearDown(self):
        print(f" {time.monotonic()-self.start:.2f}s ", end="", flush=True)
        self.assertEqual(self.errors, [])
        self.assertEqual(self.page.locator('[role=alert]:visible').all_inner_texts(), [])

    def open(self, section=None):
        p = self.page
        path = "/director/reports" if section else "/member/rewards"
        p.goto("http://127.0.0.1:15173" + path, wait_until="networkidle", timeout=60000)
        if section:
            p.locator('select:has(option[value="payments"])').select_option(section)
            year = p.locator('input[type=number]')
        else:
            year = p.locator("#loyalty-year")
        if year.input_value() != self.year:
            year.fill(self.year)
            p.wait_for_load_state("networkidle")
        p.get_by_text("Đang tải", exact=True).first.wait_for(state="hidden")

    def rows(self, index=0):
        table = self.page.locator("table").nth(index)
        table.wait_for()
        return [[normalize(cell) for cell in row] for row in table.evaluate(
            "t => Array.from(t.tBodies[0].rows, r => Array.from(r.cells,c=>c.innerText))")]

    def export(self, count):
        with self.page.expect_download() as dl:
            self.page.get_by_text("Xuất CSV", exact=True).click()
        with dl.value.path().open(encoding="utf-8-sig", newline="") as f:
            rows = list(csv.DictReader(f))
        self.assertEqual(len(rows), count)
        return rows

    def tier(self, spending):
        return [t for t in self.tiers if t["minimum"] <= spending][-1]["tier_name"]

    def test_S31_revenue_periods(self):
        self.open("revenue")
        for grain in ["day", "month", "quarter", "year"]:
            with self.subTest(grain=grain):
                totals = Counter()
                for row in self.paid:
                    d = row["paid"]
                    key = {"day": d, "month": d[:7], "year": d[:4],
                           "quarter": f"{d[:4]}-Q{(int(d[5:7])-1)//3+1}"}[grain]
                    totals[key] += row["net"]
                self.page.locator('select:has(option[value="quarter"])').select_option(grain)
                caption = self.page.locator('figure[aria-label="Doanh thu theo thời gian"] figcaption')
                expected = "; ".join(f"{k}: Doanh thu {money(totals[k])}" for k in sorted(totals))
                self.assertEqual(normalize(caption.text_content()).split(". ", 1)[1], expected)
                self.page.locator("figure svg.apexcharts-svg").first.wait_for()

    def test_S32_branch_and_empty_dates(self):
        self.open("revenue")
        groups = {}
        for r in self.paid:
            group = groups.setdefault(r["branch_id"], [r["name"], 0, 0])
            group[1] += 1
            group[2] += r["net"]
        # The API breaks equal revenue totals by branch ID.
        order = sorted(groups, key=lambda key: (-groups[key][2], key))
        expected = [[groups[k][0], str(groups[k][1]), money(groups[k][2])] for k in order]
        self.assertEqual(self.rows(), expected)
        branch = next(iter(groups))
        self.page.locator('select:has(option[value=""])').first.select_option(str(branch))
        self.assertEqual(self.rows(), [expected[order.index(branch)]])
        self.page.locator('input[type=date]').first.fill("2099-01-01")
        self.page.get_by_text("Không có hóa đơn đã thanh toán", exact=False).wait_for()
        self.assertEqual(self.rows(), [])

    def test_S41_member(self):
        self.open()
        m = next(x for x in self.members if x["member_id"] == self.member_id)
        for label, value in [("Điểm tích lũy", str(m["points"])),
                             ("Chi tiêu trong năm", money(m["spending"])),
                             ("Hạng hội viên", self.tier(m["spending"]))]:
            card = self.page.locator('[data-slot=card]').filter(
                has=self.page.locator('[data-slot=card-description]').filter(has_text=label))
            self.assertEqual(normalize(card.locator('[data-slot=card-title]').inner_text()), value)

    def test_S42_history(self):
        self.open()
        expected = [[re.sub(r"\b0(\d)", r"\1", x["stamp"]), x["name"], str(x["points"]),
                     f"HD{x['invoice_id']}"] for x in self.history]
        self.assertEqual(self.rows(1), expected)
        self.page.locator("#loyalty-year").fill("2099")
        self.page.get_by_text("Chưa có điểm được ghi nhận", exact=False).wait_for()
        self.assertEqual(self.rows(1), [])

    def test_S43_tiers(self):
        self.open("tiers")
        counts = Counter(self.tier(m["spending"]) for m in self.members)
        self.assertEqual(self.rows(), [[t["tier_name"], money(t["minimum"]),
                                        f"{t['pct']}%", str(counts[t["tier_name"]])] for t in self.tiers])
        self.export(len(self.tiers))

    def sales(self, section, data, qty="qty", amount="gross"):
        self.open(section)
        expected = [[r["name"], str(r[qty]), money(r[amount])] for r in data]
        self.assertEqual(self.rows(), expected)
        if expected:
            exported = self.export(len(expected))
            self.assertEqual([[r["Tên"], r["Số lượng"], money(float(r["Doanh thu trước giảm giá"]))]
                              for r in exported], expected)

    def test_S71_plans(self):
        self.assertTrue(self.plans)
        self.sales("plan", self.plans)

    def test_S72_products(self):
        self.assertTrue(self.products)
        self.sales("product", self.products)

    def test_S73_six_months(self):
        recent = [r for r in self.plans if r["recent"] is not None]
        recent.sort(key=lambda r: (-r["recent"], r["plan_code"]))
        self.sales("topPlans", recent, "recent_qty", "recent")
        if not recent:
            self.page.get_by_text("Không có gói dịch vụ nào", exact=False).wait_for()


if __name__ == "__main__":
    unittest.main(verbosity=2)
