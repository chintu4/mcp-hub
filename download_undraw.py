import json
import re
from pathlib import Path
from typing import Dict, Iterable, List, Set
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry


class UndrawDownloader:
    """Self-repairing unDraw SVG fetcher with HTML/Next.js payload extraction."""

    BASE_URL = "https://undraw.co"
    GALLERY_URL = "https://undraw.co/illustrations"

    def __init__(self, output_dir: str = "public/illustrations", max_downloads: int = 15):
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)
        self.max_downloads = max_downloads
        self.session = self._build_session()
        self.seen_urls: Set[str] = set()

    @staticmethod
    def _build_session() -> requests.Session:
        session = requests.Session()
        retries = Retry(total=3, backoff_factor=0.5, status_forcelist=[429, 500, 502, 503, 504])
        session.mount("https://", HTTPAdapter(max_retries=retries))
        session.headers.update({
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                          "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
            "Accept": "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
        })
        return session

    @staticmethod
    def _slugify(text: str) -> str:
        cleaned = re.sub(r"[^a-z0-9\s_-]", "", text.lower()).strip()
        return re.sub(r"[\s_]+", "-", cleaned)[:50] or "illustration"

    def _extract_items_from_html(self, html: str) -> List[Dict[str, str]]:
        """Extracts {title, image} pairs from __NEXT_DATA__, RSC chunks, or inline SVG URLs."""
        items: List[Dict[str, str]] = []

        # Strategy 1: Classic Next.js __NEXT_DATA__ JSON script
        next_data_match = re.search(
            r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', html, re.DOTALL
        )
        if next_data_match:
            try:
                data = json.loads(next_data_match.group(1))
                stack = [data]
                while stack:
                    node = stack.pop()
                    if isinstance(node, dict):
                        img = node.get("image") or node.get("svg") or node.get("url")
                        title = node.get("title") or node.get("name")
                        if isinstance(title, str) and isinstance(img, str) and ".svg" in img:
                            items.append({"title": title, "image": img})
                        stack.extend(node.values())
                    elif isinstance(node, list):
                        stack.extend(node)
            except json.JSONDecodeError:
                pass

        # Strategy 2: Next.js App Router RSC payload or direct CDN/static SVG links
        if not items:
            # Match escaped or raw SVG URLs (e.g. https://undraw.co/.../*.svg or cdn.undraw.co)
            raw_html = html.replace('\\"', '"').replace("\\/", "/")
            svg_urls = set(re.findall(r'https://[^"\'\s<>]+?\.svg', raw_html))
            for url in svg_urls:
                # Derive human-readable title from filename (e.g. undraw_server_cluster_abc.svg)
                stem = Path(url.split("?")[0]).stem
                clean_title = re.sub(r"^undraw_", "", stem)
                clean_title = re.sub(r"_[a-z0-9]{4,}$", "", clean_title).replace("_", " ")
                if clean_title:
                    items.append({"title": clean_title, "image": url})

        return items

    def _download_svg(self, title: str, img_url: str) -> bool:
        if img_url.startswith("/"):
            img_url = f"{self.BASE_URL}{img_url}"
        if not img_url or img_url in self.seen_urls:
            return False
        self.seen_urls.add(img_url)

        filename = self.output_dir / f"{self._slugify(title)}.svg"
        if filename.exists():
            return False

        try:
            res = self.session.get(img_url, timeout=10)
            res.raise_for_status()
            if "<svg" not in res.text.lower():
                return False
            filename.write_text(res.text, encoding="utf-8")
            return True
        except requests.RequestException:
            return False

    def fetch(self, keywords: Iterable[str]) -> int:
        kw_tuple = tuple(k.lower() for k in keywords)
        downloaded = 0

        # Candidate pages to inspect (main gallery + keyword search routes)
        candidate_urls = [self.GALLERY_URL, self.BASE_URL] + [
            f"{self.BASE_URL}/search/{kw.replace(' ', '%20')}" for kw in keywords
        ]

        for page_url in candidate_urls:
            if downloaded >= self.max_downloads:
                break

            print(f"Scanning {page_url}...")
            try:
                res = self.session.get(page_url, timeout=10)
                if res.status_code == 404:
                    continue
                res.raise_for_status()
            except requests.RequestException as exc:
                print(f"Skipped {page_url}: {exc}")
                continue

            items = self._extract_items_from_html(res.text)
            if not items:
                continue

            for item in items:
                if downloaded >= self.max_downloads:
                    break
                title = item.get("title", "")
                img_url = item.get("image", "")
                if any(kw in title.lower() for kw in kw_tuple) or "/search/" in page_url:
                    if self._download_svg(title, img_url):
                        downloaded += 1
                        print(f"[{downloaded}/{self.max_downloads}] ✓ {title} -> {self._slugify(title)}.svg")

        return downloaded


if __name__ == "__main__":
    KEYWORDS = [
        "api", "server", "cloud", "programming", "code", "dashboard",
        "analytics", "artificial intelligence", "machine learning", "neural",
        "teamwork", "collaboration", "remote", "settings", "security",
        "database", "sync", "integration", "developer", "terminal",
        "deployment", "infrastructure", "monitoring", "automation",
    ]

    downloader = UndrawDownloader(output_dir="public/illustrations", max_downloads=15)
    total = downloader.fetch(KEYWORDS)
    print(f"\nDone! Saved {total} illustrations to {downloader.output_dir}/")
