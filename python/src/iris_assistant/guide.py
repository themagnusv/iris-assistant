"""A guide written as HTML as the plain text the model reads: headings, list items and paragraphs on their own lines."""

from html.parser import HTMLParser


class _GuideText(HTMLParser):
    BLOCKS = frozenset({"p", "li", "tr", "br", "div", "section", "h1", "h2", "h3", "h4"})

    def __init__(self):
        super().__init__()
        self.parts, self.skipping = [], 0

    def handle_starttag(self, tag, attrs):
        if tag in ("style", "script"):
            self.skipping += 1
        elif tag in self.BLOCKS:
            self.parts.append("\n## " if tag.startswith("h") else "\n- " if tag == "li" else "\n")

    def handle_endtag(self, tag):
        if tag in ("style", "script"):
            self.skipping -= 1

    def handle_data(self, data):
        if not self.skipping:
            self.parts.append(data)


def guide_text(html):
    parser = _GuideText()
    parser.feed(html)
    lines = (" ".join(line.split()) for line in "".join(parser.parts).splitlines())
    return "\n".join(line for line in lines if line.strip("- #"))
