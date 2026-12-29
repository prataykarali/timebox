#!/usr/bin/env python3
"""
Free ($0) YouTube Shorts / Video Uploader Template (YouTube Data API v3 + OAuth2 Desktop Flow).

Platform boundary:
- Uses your own free Google Cloud OAuth2 Desktop client secrets file (never hardcode secrets).
- YouTube Data API v3 includes a free daily quota (10,000 units/day; 1 upload ~ 1,600 units).
- Run with `--dry-run` first to verify metadata locally with zero credentials or dependencies.

Optional dependencies (only needed for live upload, not --dry-run):
  pip install google-api-python-client google-auth-oauthlib
"""

import argparse
import json
import os
import sys
from pathlib import Path

SCOPES = ["https://www.googleapis.com/auth/youtube.upload"]


def load_metadata(meta_path: Path) -> dict:
    raw = json.loads(meta_path.read_text(encoding="utf-8"))
    title = str(raw.get("title", "")).strip()
    description = str(raw.get("description", "")).strip()
    tags = [str(t).strip() for t in raw.get("tags", []) if str(t).strip()]
    privacy = str(raw.get("privacy_status", "private")).strip().lower()
    if privacy not in {"private", "unlisted", "public"}:
        privacy = "private"
    if not title:
        raise ValueError("Metadata JSON must include a non-empty 'title'.")
    return {
        "snippet": {
            "title": title[:100],
            "description": description[:5000],
            "tags": tags[:30],
            "categoryId": str(raw.get("category_id", "28")),  # 28 = Science & Technology
        },
        "status": {
            "privacyStatus": privacy,
            "selfDeclaredMadeForKids": False,
        },
    }


def upload_video(video_path: Path, body: dict, client_secrets_file: str) -> str:
    try:
        from google_auth_oauthlib.flow import InstalledAppFlow
        from googleapiclient.discovery import build
        from googleapiclient.http import MediaFileUpload
    except ImportError as exc:
        raise RuntimeError(
            "Install free Google API libraries first: "
            "pip install google-api-python-client google-auth-oauthlib"
        ) from exc

    if not client_secrets_file or not Path(client_secrets_file).is_file():
        raise FileNotFoundError(
            "Set YOUTUBE_CLIENT_SECRETS_FILE or pass --client-secrets pointing to your "
            "free Google Cloud OAuth2 Desktop client_secrets.json file."
        )

    flow = InstalledAppFlow.from_client_secrets_file(client_secrets_file, SCOPES)
    creds = flow.run_local_server(port=0)
    youtube = build("youtube", "v3", credentials=creds)

    media = MediaFileUpload(str(video_path), chunksize=-1, resumable=True)
    request = youtube.videos().insert(
        part="snippet,status",
        body=body,
        media_body=media,
    )
    response = request.execute()
    return str(response.get("id", ""))


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Free YouTube Data API v3 uploader template (supports --dry-run)."
    )
    parser.add_argument("--video", required=True, help="Path to local .mp4/.mov video file")
    parser.add_argument("--meta", required=True, help="Path to metadata JSON (title, description, tags)")
    parser.add_argument(
        "--client-secrets",
        default=os.environ.get("YOUTUBE_CLIENT_SECRETS_FILE", ""),
        help="Path to your free Google OAuth2 Desktop client_secrets.json",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate metadata and print upload payload without calling YouTube API",
    )
    args = parser.parse_args()

    video_path = Path(args.video)
    meta_path = Path(args.meta)
    if not meta_path.is_file():
        print(f"Error: metadata file not found: {meta_path}", file=sys.stderr)
        return 1

    body = load_metadata(meta_path)

    if args.dry_run:
        print("Dry-run OK (zero API calls made). Upload payload preview:")
        print(json.dumps({"video": str(video_path), "body": body}, indent=2))
        return 0

    if not video_path.is_file():
        print(f"Error: video file not found: {video_path}", file=sys.stderr)
        return 1

    video_id = upload_video(video_path, body, args.client_secrets)
    print(f"Uploaded successfully: https://youtube.com/watch?v={video_id}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
