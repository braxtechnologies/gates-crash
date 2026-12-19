"""Call a Gemini image model with a prompt and reference images. The key is read from the
NANOBANANA_GEMINI_API_KEY environment variable (process, then Windows user/machine) and never printed.

usage: nb.py OUT.png PROMPT.txt [--size 2K] [--aspect 21:9] [--model ID] IMG...
"""
import base64, json, os, sys, urllib.request, urllib.error

NAME = 'NANOBANANA_GEMINI_API_KEY'


def key():
    k = os.environ.get(NAME)
    if k:
        return k
    import winreg
    for root, path in ((winreg.HKEY_CURRENT_USER, 'Environment'),
                       (winreg.HKEY_LOCAL_MACHINE, r'SYSTEM\CurrentControlSet\Control\Session Manager\Environment')):
        try:
            with winreg.OpenKey(root, path) as h:
                return winreg.QueryValueEx(h, NAME)[0]
        except OSError:
            pass
    sys.exit(NAME + ' is not set')


def main():
    a = sys.argv[1:]
    out, prompt = a[0], open(a[1], encoding='utf-8').read()
    size, aspect, model, imgs = '2K', None, 'gemini-nano-banana-3', []
    i = 2
    while i < len(a):
        if a[i] == '--size': size = a[i + 1]; i += 2
        elif a[i] == '--aspect': aspect = a[i + 1]; i += 2
        elif a[i] == '--model': model = a[i + 1]; i += 2
        else: imgs.append(a[i]); i += 1
    parts = [{'text': prompt}]
    for f in imgs:
        mime = 'image/png' if f.lower().endswith('.png') else 'image/webp' if f.lower().endswith('.webp') else 'image/jpeg'
        parts.append({'inline_data': {'mime_type': mime, 'data': base64.b64encode(open(f, 'rb').read()).decode()}})
    cfg = {'imageSize': size}
    if aspect: cfg['aspectRatio'] = aspect
    body = {'contents': [{'role': 'user', 'parts': parts}],
            'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': cfg}}
    req = urllib.request.Request(
        'https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent' % model,
        data=json.dumps(body).encode(), headers={'Content-Type': 'application/json', 'x-goog-api-key': key()})
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            d = json.loads(r.read())
    except urllib.error.HTTPError as e:
        sys.exit('HTTP %s: %s' % (e.code, e.read().decode('utf-8', 'replace')[:800]))
    n = 0
    for c in d.get('candidates', []):
        for p in (c.get('content') or {}).get('parts', []):
            blob = p.get('inlineData') or p.get('inline_data')
            if blob:
                name = out if n == 0 else out.replace('.png', '-%d.png' % n)
                open(name, 'wb').write(base64.b64decode(blob['data']))
                print('saved', name, blob.get('mimeType') or blob.get('mime_type'))
                n += 1
            elif p.get('text'):
                print('text:', p['text'][:300])
        if c.get('finishReason') not in (None, 'STOP'):
            print('finish:', c.get('finishReason'))
    print('usage:', json.dumps(d.get('usageMetadata', {}))[:400])
    if not n:
        print('no image returned:', json.dumps(d)[:600])


main()
