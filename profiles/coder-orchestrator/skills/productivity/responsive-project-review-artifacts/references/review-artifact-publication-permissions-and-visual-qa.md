# Review artifact publication permissions and visual QA

## Nginx publication fallback

A symlink under `/usr/share/nginx/html/prds/` can return `403 Forbidden` even when the source file is mode `0644`, because the nginx worker may not be allowed to traverse a source parent directory such as a home-directory worktree.

1. Use the normal canonical-doc symlink only when its parent path is nginx-traversable.
2. Verify the exact local and public URLs immediately; `nginx -t` proves configuration syntax, not artifact readability.
3. If either URL returns 403, remove only that artifact symlink and copy the HTML into `/usr/share/nginx/html/prds/<slug>.html` with mode `0644`.
4. After each revision, copy again and verify the cache-busted public body contains a distinctive updated phrase or CSS token, not merely HTTP 200.

Do not broaden home/worktree directory permissions just to make one artifact symlink work.

## Source-document screenshot evidence

When an improvement report is based on a supplied DOCX/PPTX/PDF that contains screenshots, preserve that visual evidence instead of presenting prose findings alone.

1. Extract embedded images at original resolution (`word/media/` for DOCX), and map each image to its nearest preceding paragraph/relationship in document order. Do not infer reading order from filenames such as `image1.png`.

   Working extraction — `python-docx` does not expose the relationship ids, so walk the XML and resolve rIds yourself:

   ```python
   from zipfile import ZipFile
   from xml.etree import ElementTree as ET
   from PIL import Image
   import io

   NS = {
       'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
       'a': 'http://schemas.openxmlformats.org/drawingml/2006/main',
       'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
   }

   with ZipFile(docx_path) as z:
       rels = {r.attrib['Id']: r.attrib['Target']
               for r in ET.fromstring(z.read('word/_rels/document.xml.rels'))}
       root = ET.fromstring(z.read('word/document.xml'))
       last_text = ''
       for para in root.findall('.//w:p', NS):
           text = ''.join(t.text or '' for t in para.findall('.//w:t', NS)).strip()
           if text:
               last_text = text          # most recent prose above the image = its context
           for blip in para.findall('.//a:blip', NS):
               rid = blip.attrib[f'{{{NS["r"]}}}embed']
               data = z.read('word/' + rels[rid])
               w, h = Image.open(io.BytesIO(data)).size
               print(rels[rid], f'{w}x{h}', 'after =', last_text[:100])
   ```

   Dimensions orient you: `1958x1015` is a full desktop capture, `270x464` is one narrow panel.
2. Inspect every image visually before captioning it. Classify it as defect evidence, state/prerequisite context, or positive/supporting evidence. A calculator screenshot may corroborate arithmetic but does not prove the application produced or persisted the result.
3. Place each screenshot beside the finding it supports. Use a concise caption stating what is visible and what it does **not** prove. Provide a full-size click target; keep thumbnails responsive and uncropped with `object-fit: contain`.
4. Group screenshots of the same issue at different zoom levels/viewports as a labeled comparison. Browser zoom is context, not responsive acceptance evidence.
5. Explicitly identify findings that have no source screenshot and name their evidence basis (tester notes, source inspection, or runtime reproduction). Never synthesize replacement evidence.
6. Publish the images with the artifact. Data URIs are acceptable for a small image set; otherwise use a sibling asset directory and verify every public image URL.
7. After the final edit, parse the HTML and assert the expected image count, meaningful `alt` text, captions, and full-size links. Then fetch the cache-busted public artifact and verify a distinctive caption plus the image references/data are present.

## Rendered visual QA

HTTP verification is transport proof only. For design-heavy review pages:

- Render desktop and 390px mobile screenshots with browser tooling or installed headless Chromium.
- Check overlap, clipping, horizontal overflow, contrast, and selector wrapping.
- Treat 10px metadata/eyebrow text as suspect on mobile; use about 12px unless the rendered result clearly remains legible.
- Fix visible issues, republish, then verify a cache-busted response contains the revised CSS/content.
- If one browser wrapper times out but headless Chromium works, use the successful rendered evidence; preserve the fallback pattern rather than a permanent negative claim about the tool.
