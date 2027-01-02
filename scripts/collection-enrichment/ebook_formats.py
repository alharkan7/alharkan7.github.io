"""Read EPUB catalog metadata and spine text from the original archive."""

import posixpath
from urllib.parse import unquote
from zipfile import ZipFile

from lxml import etree, html


EBOOK_FORMATS = {"pdf", "epub"}
CONTAINER = "META-INF/container.xml"


def read_xml(archive, name):
    return etree.fromstring(archive.read(name), parser=etree.XMLParser(resolve_entities=False, no_network=True))


def epub_package(archive):
    package = read_xml(archive, CONTAINER).find(".//{*}rootfile").attrib["full-path"]
    return package, read_xml(archive, package)


def item_path(package, href):
    return posixpath.normpath(posixpath.join(posixpath.dirname(package), unquote(href.split("#", 1)[0])))


def plain_text(data):
    parser = None
    if isinstance(data, bytes) and b"\0" not in data[:4]:
        try:
            data.decode("utf-8-sig")
            parser = html.HTMLParser(encoding="utf-8")
        except UnicodeDecodeError:
            pass
    document = html.fromstring(data, parser=parser)
    body = document.find(".//body")
    if body is None:
        body = document
    for element in body.xpath(".//script | .//style | .//nav | .//svg"):
        element.drop_tree()
    return " ".join(word for text in body.itertext() for word in text.split())


def epub_metadata(path):
    with ZipFile(path) as archive:
        _, book = epub_package(archive)
    metadata = book.find("./{*}metadata")

    def values(field):
        return [" ".join(text.split()) for element in metadata.findall(f"./{{*}}{field}")
                if (text := "".join(element.itertext()).strip())]

    def first(field):
        return next(iter(values(field)), None)

    description = first("description")
    return {
        "title": first("title"),
        "authors": values("creator"),
        "subjects": values("subject"),
        "description": plain_text(description) if description else None,
        "publisher": first("publisher"),
        "language": first("language"),
    }


def epub_text(path):
    with ZipFile(path) as archive:
        package, book = epub_package(archive)
        items = {item.get("id"): item for item in book.findall("./{*}manifest/{*}item")}
        encrypted = set()
        if "META-INF/encryption.xml" in archive.namelist():
            encrypted = {unquote(node.attrib["URI"]) for node in read_xml(
                archive, "META-INF/encryption.xml").iterfind(".//{*}CipherReference")}
        sections = []
        for ref in book.findall("./{*}spine/{*}itemref"):
            item = items.get(ref.get("idref"))
            if item is None or item.get("media-type") not in {"application/xhtml+xml", "text/html"}:
                continue
            name = item_path(package, item.attrib["href"])
            if name in encrypted:
                return "", "metadata only (encrypted EPUB content)"
            chapter = archive.read(name)
            if chapter.strip():
                sections.append(plain_text(chapter))
    body = "\n\n".join(section for section in sections if section)
    if not body.strip():
        raise RuntimeError("No usable text found in the EPUB spine")
    return body, "EPUB text"
