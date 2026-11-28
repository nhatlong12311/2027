"""Biểu mẫu ICU tại máy người dùng. Chạy: python app.py chủ-sở-hữu/tên-repo"""
import argparse
import base64
import json
import os
import secrets
import re
import subprocess
import sys
import webbrowser
from functools import partial
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent / "dist"
CASE = re.compile(r"NC-[A-F0-9]{12}")
REPO = re.compile(r"[A-Za-z0-9][A-Za-z0-9-]*/[A-Za-z0-9_.-]+")
FIELDS = json.loads((ROOT / "fields.json").read_text("utf-8"))

class ApiError(Exception):
    def __init__(self, status, message):
        self.status, self.message = status, message

def github(endpoint, payload=None):
    args = ["gh", "api", "--hostname", "github.com", endpoint]
    if payload is not None:
        args += ["--method", "PUT", "--input", "-"]
    try:
        p = subprocess.run(args, input=json.dumps(payload) if payload is not None else None,
                           capture_output=True, text=True, encoding="utf-8", timeout=20)
    except (OSError, subprocess.TimeoutExpired):
        raise ApiError(503, "Kiểm tra GitHub CLI, đăng nhập và kết nối mạng.")
    if p.returncode:
        match = re.search(r"HTTP (\d{3})", p.stderr)
        status = int(match[1]) if match else 503
        if status in (409, 422):
            raise ApiError(409, "GitHub báo phiên bản xung đột hoặc từ chối thay đổi. Bản nháp vẫn được giữ.")
        raise ApiError(status, f"GitHub chưa hoàn tất yêu cầu ({status}). Kiểm tra kết nối và quyền của repo.")
    return json.loads(p.stdout)

def verify_repo(repo):
    meta = github("repos/" + repo)
    if meta.get("full_name","").lower() != repo.lower() or not meta.get("private") or not meta.get("permissions",{}).get("push"):
        raise ApiError(403,"Cần repo riêng tư có quyền ghi cho tài khoản hiện tại.")
    return meta["default_branch"]

def validate_values(values):
    if not isinstance(values, dict):
        raise ApiError(400,"Dữ liệu không hợp lệ.")
    fields = {f[0]:f for s in FIELDS for f in s["fields"]}
    if set(values)-set(fields):
        raise ApiError(400,"Có trường ngoài phiên bản biểu mẫu.")
    for key, value in values.items():
        if not isinstance(value,str) or len(value)>4000:
            raise ApiError(400,"Trường dữ liệu quá dài hoặc sai định dạng.")
        if value and isinstance(fields[key][2],list) and value not in fields[key][2]:
            raise ApiError(400,"Giá trị ngoài danh sách lựa chọn.")

class Handler(BaseHTTPRequestHandler):
    def __init__(self, *args, repo, public_host=None, session_key=None, **kwargs):
        self.public_host = public_host
        self.session_key = session_key
        self.repo = repo
        super().__init__(*args, **kwargs)

    def log_message(self,*args):
        pass

    def reply(self, status, data, mime="application/json"):
        body = json.dumps(data,ensure_ascii=False).encode() if mime=="application/json" else data
        self.send_response(status)
        self.send_header("Content-Type",mime)
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Content-Length",str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def handle_request(self, write=False):
        try:
            host = self.headers.get("Host","")
            local_host = f"127.0.0.1:{self.server.server_port}"
            hostnames = {local_host}
            origins = {f"http://{local_host}"}
            if self.public_host:
                hostnames.update({self.public_host, f"localhost:{self.server.server_port}"})
                origins.add(f"https://{self.public_host}")
            if host not in hostnames:
                raise ApiError(403,"Địa chỉ truy cập không hợp lệ.")
            path = urlsplit(self.path).path
            if path.startswith("/api/") and self.session_key:
                key = self.headers.get("X-ICU-Session", "")
                if not secrets.compare_digest(key, self.session_key):
                    raise ApiError(403,"Mở đường dẫn riêng được in trong Terminal của Codespaces.")
            if write and (self.headers.get("Origin") not in origins or self.headers.get("Content-Type","").split(";")[0]!="application/json"):
                raise ApiError(403,"Yêu cầu lưu phải xuất phát từ biểu mẫu.")
            assets = {"/":("index.html","text/html; charset=utf-8"), "/ui.js":("ui.js","text/javascript"), "/style.css":("style.css","text/css"), "/fields.json":("fields.json","application/json; charset=utf-8")}
            if not write and path in assets:
                name,ctype = assets[path]
                content = (ROOT/name).read_bytes()
                if name == "index.html":
                    content = content.replace(b'<html lang="vi">', b'<html lang="vi" data-server="true">', 1)
                return self.reply(200,content,ctype)
            if not write and path=="/api/config":
                verify_repo(self.repo)
                return self.reply(200,{"repo":self.repo})
            case = path.removeprefix("/api/cases/")
            if path==case or not CASE.fullmatch(case):
                raise ApiError(404,"Đường dẫn không hợp lệ.")
            branch = verify_repo(self.repo)
            endpoint = f"repos/{self.repo}/contents/vancomycin-icu/ca/{case}.json"
            if not write:
                try:
                    file = github(endpoint)
                except ApiError as err:
                    if err.status==404:
                        return self.reply(200,{"exists":False})
                    raise
                record = json.loads(base64.b64decode(file["content"]).decode())
                if record.get("version")!=1 or record.get("case")!=case:
                    raise ApiError(409,"Bản ghi có phiên bản hoặc mã khác. Kiểm tra trực tiếp trên GitHub.")
                validate_values(record.get("values"))
                return self.reply(200,{"exists":True,"sha":file["sha"],"values":record["values"]})
            size=int(self.headers.get("Content-Length","0"))
            if not 0<size<=70000:
                raise ApiError(400,"Kích thước phiếu không hợp lệ.")
            req=json.loads(self.rfile.read(size))
            values=req["values"]
            validate_values(values)
            sha=req["sha"]
            if sha is not None and not (isinstance(sha,str) and re.fullmatch("[0-9a-f]{40}",sha)):
                raise ApiError(400,"Phiên bản lưu không hợp lệ.")
            record={"version":1,"case":case,"values":values}
            content=(json.dumps(record,ensure_ascii=False,sort_keys=True,indent=2)+"\n").encode()
            body={"message":"Cập nhật phiếu nghiên cứu ICU","content":base64.b64encode(content).decode(),"branch":branch}
            if sha: body["sha"]=sha
            try:
                result=github(endpoint,body)
            except ApiError as err:
                if err.status!=409: raise
                # Recover when the previous write succeeded but its acknowledgment was lost.
                latest=github(endpoint)
                if base64.b64decode(latest["content"])!=content: raise err
                return self.reply(200,{"sha":latest["sha"]})
            return self.reply(200,{"sha":result["content"]["sha"]})
        except ApiError as err:
            self.reply(err.status,{"error":err.message})
        except (ValueError, TypeError, KeyError):
            self.reply(400,{"error":"Dữ liệu không đúng cấu trúc biểu mẫu."})
    def do_GET(self): self.handle_request()
    def do_POST(self): self.handle_request(True)

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("repo",nargs="?",help="owner/name")
    parser.add_argument("--port",type=int,default=8713)
    args=parser.parse_args()
    repo=(args.repo or "nhatlong12311/2027").strip()
    if not REPO.fullmatch(repo) or repo.split("/")[1] in (".",".."): sys.exit("Tên repo không hợp lệ.")
    try: verify_repo(repo)
    except ApiError as e: sys.exit(e.message)
    name = os.environ.get("CODESPACE_NAME") if os.environ.get("CODESPACES") == "true" else None
    public_host = None
    session_key = None
    if name:
        domain = os.environ.get("GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN", "app.github.dev")
        if not re.fullmatch(r"[a-z0-9-]+",name) or not re.fullmatch(r"[a-z0-9.-]+",domain):
            sys.exit("Địa chỉ Codespaces không hợp lệ.")
        public_host = f"{name}-{args.port}.{domain}"
        session_key = secrets.token_urlsafe(32)
    handler = partial(Handler, repo=repo, public_host=public_host, session_key=session_key)
    server = ThreadingHTTPServer(("127.0.0.1", args.port), handler)
    url = f"http://127.0.0.1:{server.server_port}"
    if public_host:
        url = f"https://{public_host}/#session={session_key}"
    print(f"Mở biểu mẫu tại {url}\nRepo {repo}. Giữ Terminal mở trong khi nhập.",flush=True)
    if not public_host:
        webbrowser.open(url)
    server.serve_forever()
