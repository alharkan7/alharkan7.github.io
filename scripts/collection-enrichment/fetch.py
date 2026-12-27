"""Bounded public HTTP fetching and extraction for the collection worker."""

import ipaddress
import json
import re
import socket
import threading
import time
from contextlib import nullcontext
from dataclasses import dataclass, replace
from urllib.parse import quote, urljoin, urlsplit, urlunsplit

import certifi
import pycurl
import trafilatura
from lxml import etree, html

MAX_BYTES = 4 * 1024 * 1024
REDIRECTS = {301, 302, 303, 307, 308}
GITHUB_HANDLES = threading.local()
GITHUB_REQUEST_LOCK = threading.Lock()
github_next_request = 0.0


@dataclass(frozen=True)
class Result:
    status: str
    reason: str | None = None
    fetched: bool = False
    page_title: str | None = None
    page_description: str | None = None
    resolved_url: str | None = None
    article_text: str | None = None
    readme_text: str | None = None
    readme_etag: str | None = None
    repository_public: bool | None = None


class FetchError(Exception):
    def __init__(self, reason, status="failed"):
        super().__init__(reason)
        self.status = status


def public_ip(text):
    address = ipaddress.ip_address(text)
    if address.version == 6:
        if address.ipv4_mapped:
            address = address.ipv4_mapped
        elif address not in ipaddress.ip_network("2000::/3") or address.sixtofour:
            return False
    return address.is_global and not address.is_multicast and not address.is_reserved


def request_url(url):
    try:
        if len(url) > 8192 or re.search(r"[\\\x00-\x20\x7f]", url):
            raise ValueError
        parts = urlsplit(url)
        if (parts.scheme not in ("http", "https") or not parts.hostname
                or parts.username is not None or parts.password is not None):
            raise ValueError
        if parts.port not in (None, {"http": 80, "https": 443}[parts.scheme]):
            raise ValueError
        host = parts.hostname.encode("idna").decode("ascii").rstrip(".").lower()
        if not host or "%" in host or host == "localhost" or host.endswith((".localhost", ".local")):
            raise ValueError
        if ":" in host:
            host = f"[{host}]"
        path = quote(parts.path or "/", safe="/%:@!$&'()*+,;=-._~")
        query = quote(parts.query, safe="/?%:@!$&'()*+,;=-._~")
        return urlunsplit((parts.scheme, host, path, query, ""))
    except (ValueError, UnicodeError):
        raise FetchError("unsupported_url", "fallback") from None


def transfer_handle(github):
    if not github:
        return pycurl.Curl()

    # Spread authenticated requests across the workers and reuse each TLS connection.
    global github_next_request
    with GITHUB_REQUEST_LOCK:
        time.sleep(max(0, github_next_request - time.monotonic()))
        github_next_request = time.monotonic() + 0.1
    if not hasattr(GITHUB_HANDLES, "curl"):
        GITHUB_HANDLES.curl = pycurl.Curl()
    GITHUB_HANDLES.curl.reset()
    return nullcontext(GITHUB_HANDLES.curl)


def request(url, *, headers=None, github=False):
    deadline = time.monotonic() + 15
    for hop in range(5):
        url = request_url(url)
        if github and not url.startswith("https://api.github.com/"):
            raise FetchError("github_redirect", "fallback")
        body = bytearray()
        response_headers = {}
        blocked = False
        oversized = False

        def open_socket(purpose, address):
            nonlocal blocked
            family, socktype, protocol, sockaddr = address
            if family not in (socket.AF_INET, socket.AF_INET6) or not public_ip(sockaddr[0]):
                blocked = True
                return pycurl.SOCKET_BAD
            return socket.socket(family, socktype, protocol)

        def receive_header(line):
            if line.startswith(b"HTTP/"):
                response_headers.clear()
            elif b":" in line:
                name, value = line.decode("iso-8859-1").split(":", 1)
                response_headers[name.lower()] = value.strip()

        def receive_body(chunk):
            nonlocal oversized
            if len(body) + len(chunk) > MAX_BYTES:
                oversized = True
                return 0
            body.extend(chunk)
            return len(chunk)

        remaining = int((deadline - time.monotonic()) * 1000)
        if remaining <= 0:
            raise FetchError("timeout")
        with transfer_handle(github) as curl:
            curl.setopt(pycurl.URL, url.encode("utf-8"))
            curl.setopt(pycurl.PROTOCOLS, pycurl.PROTO_HTTP | pycurl.PROTO_HTTPS)
            curl.setopt(pycurl.PROXY, "")
            curl.setopt(pycurl.NOSIGNAL, 1)
            curl.setopt(pycurl.CAINFO, certifi.where())
            curl.setopt(pycurl.TIMEOUT_MS, remaining)
            curl.setopt(pycurl.CONNECTTIMEOUT_MS, min(5000, remaining))
            curl.setopt(pycurl.MAXFILESIZE, MAX_BYTES)
            curl.setopt(pycurl.OPENSOCKETFUNCTION, open_socket)
            curl.setopt(pycurl.HEADERFUNCTION, receive_header)
            curl.setopt(pycurl.WRITEFUNCTION, receive_body)
            curl.setopt(pycurl.ACCEPT_ENCODING, "")
            curl.setopt(pycurl.USERAGENT, "raihankalla.id collection enrichment/1.0")
            if headers:
                curl.setopt(pycurl.HTTPHEADER, headers)
            try:
                curl.perform()
            except pycurl.error as error:
                if blocked:
                    raise FetchError("blocked_destination", "fallback") from None
                if oversized or error.args[0] == pycurl.E_FILESIZE_EXCEEDED:
                    raise FetchError("response_too_large", "fallback") from None
                reasons = {
                    pycurl.E_OPERATION_TIMEDOUT: "timeout",
                    pycurl.E_COULDNT_RESOLVE_HOST: "dns_error",
                    pycurl.E_PEER_FAILED_VERIFICATION: "tls_error",
                    pycurl.E_URL_MALFORMAT: "invalid_url",
                }
                raise FetchError(reasons.get(error.args[0], "network_error")) from None
            status = curl.getinfo(pycurl.RESPONSE_CODE)
        if status not in REDIRECTS:
            return status, response_headers, bytes(body), url
        if not response_headers.get("location") or hop == 4:
            raise FetchError("redirect_limit", "fallback")
        url = urljoin(url, response_headers["location"])
    raise AssertionError("unreachable")


def http_failure(status):
    retryable = status in (408, 425, 429) or status >= 500
    return Result("failed" if retryable else "fallback", f"http_{status}")


def clean(text):
    return (text or "").replace("\x00", "").strip() or None


def page(url, want_article):
    try:
        status, headers, body, resolved_url = request(url)
    except FetchError as error:
        return Result(error.status, str(error))
    if status != 200:
        result = http_failure(status)
        if result.status == "fallback":
            return Result(result.status, result.reason, resolved_url=resolved_url)
        return result
    content_type = headers.get("content-type", "").split(";", 1)[0].strip().lower()
    if content_type == "text/plain":
        text = clean(body.decode("utf-8", errors="replace"))
        if want_article:
            return Result("enriched" if text else "fallback", None if text else "empty_article",
                          True, resolved_url=resolved_url, article_text=text)
    if content_type not in ("", "text/html", "application/xhtml+xml"):
        return Result("fallback", "unsupported_content_type", True, resolved_url=resolved_url)
    try:
        encoding = re.search(r"charset\s*=\s*[\"']?([a-zA-Z0-9_.-]+)", headers.get("content-type", ""), re.I)
        try:
            source = body if encoding else body.decode("utf-8")
            document = html.fromstring(source, parser=html.HTMLParser(encoding=encoding[1] if encoding else None))
        except (LookupError, UnicodeDecodeError):
            document = html.fromstring(body)
    except (etree.ParserError, ValueError):
        return Result("fallback", "invalid_html", True, resolved_url=resolved_url)

    metadata = {}
    for meta in document.xpath("//head/meta[@content]"):
        name = (meta.get("name") or meta.get("property") or "").lower()
        value = clean(meta.get("content"))
        if value:
            metadata.setdefault(name, value[:4096])
    title = clean(document.xpath("string(//head/title)")) or metadata.get("og:title") or metadata.get("twitter:title")
    description = metadata.get("description") or metadata.get("og:description") or metadata.get("twitter:description")
    article = None
    if want_article:
        try:
            article = clean(trafilatura.extract(document, url=resolved_url, output_format="markdown",
                                                include_comments=False, include_tables=True))
        except (etree.LxmlError, ValueError):
            return Result("fallback", "extraction_error", True, title, description, resolved_url)
    complete = bool(article) if want_article else bool(title and description)
    reason = None if complete else ("no_main_text" if want_article else "missing_metadata")
    return Result("enriched" if complete else "fallback", reason, True, title, description, resolved_url, article)


def github_request(repo_id, suffix, token, accept, etag=None):
    headers = [f"Accept: {accept}", "X-GitHub-Api-Version: 2022-11-28"]
    if token:
        headers.append(f"Authorization: Bearer {token}")
    if etag and re.fullmatch(r'(?:W/)?"[\x21\x23-\x7e]+"', etag):
        headers.append(f"If-None-Match: {etag}")
    return request(f"https://api.github.com/repositories/{repo_id}{suffix}", headers=headers, github=True)


def github_failure(status, headers, body):
    if status == 401:
        return Result("failed", "github_authentication")
    if status == 429 or (status == 403 and (
        headers.get("retry-after") or headers.get("x-ratelimit-remaining") == "0" or b"rate limit" in body.lower()
    )):
        return Result("failed", "github_rate_limited")
    return http_failure(status)


def readme(repo_id, token, etag):
    verified_public = None
    try:
        status, headers, body, _ = github_request(repo_id, "", token, "application/vnd.github+json")
        if status in (404, 410, 451):
            return Result("ineligible", f"repository_http_{status}", repository_public=False)
        if status != 200:
            return github_failure(status, headers, body)
        try:
            repository = json.loads(body)
        except (ValueError, UnicodeError):
            return Result("failed", "invalid_repository_response")
        if not isinstance(repository, dict) or repository.get("id") != repo_id:
            return Result("failed", "repository_identity_unverified")
        if repository.get("private") is True or repository.get("visibility") in ("private", "internal"):
            return Result("ineligible", "repository_not_public", repository_public=False)
        if repository.get("private") is not False or repository.get("visibility") != "public":
            return Result("failed", "repository_visibility_unverified")

        verified_public = True
        status, headers, body, _ = github_request(
            repo_id, "/readme", token, "application/vnd.github.raw+json", etag
        )
    except FetchError as error:
        return Result(error.status, str(error), repository_public=verified_public)
    if status == 304 and etag:
        return Result("enriched", "not_modified", True, repository_public=True)
    if status != 200:
        return replace(github_failure(status, headers, body), repository_public=True)
    try:
        content = body.decode("utf-8-sig")
    except UnicodeDecodeError:
        return Result("fallback", "unsupported_readme_encoding", True, repository_public=True)
    if re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", content):
        return Result("fallback", "non_text_readme", True, repository_public=True)
    text = clean(content)
    if not text:
        return Result("fallback", "empty_readme", True, repository_public=True)
    return Result("enriched", fetched=True, readme_text=text, readme_etag=headers.get("etag"), repository_public=True)
