#!/usr/bin/env bash
# REC-POSTMAN-005: offline regression of the Postman collection safety guard.
#
# Runs the collection with Newman in one container with --network none. The
# staging hostname, lookalike hosts and a redirect "collector" host are mapped
# to 127.0.0.1 inside the container, where mock servers implement the legacy
# encrypted contract and record every request that arrives. Synthetic
# credentials only; no real server can be contacted.
#
# Requires: bash, docker, git, openssl, python3. Building the test image
# downloads newman@6.2.1 from npm (the image only; nothing is added to the
# project). Usage: testing/postman/run_postman_safety_tests.sh
# Optional: BASELINE_REF (collection before REC-POSTMAN-005), PYTHON.

set -euo pipefail
export MSYS_NO_PATHCONV=1   # Git Bash on Windows: do not rewrite /paths

cd "$(dirname "$0")/../.."
REPO=$(pwd)
BASELINE_REF="${BASELINE_REF:-629690d4fc293518b0bc739d8c37d83cdd65b19a}"
PYTHON="${PYTHON:-python3}"
IMAGE=dr-postman-safety-test:local
NAME=dr_postman_safety_test

if docker container inspect "$NAME" >/dev/null 2>&1; then
    echo "FAIL: Existing container $NAME"
    exit 1
fi

WORK=$(mktemp -d)
cleanup() {
    docker rm -f "$NAME" >/dev/null 2>&1 || true
    rm -rf "$WORK"
}
trap cleanup EXIT

mkdir -p "$WORK/ctx" "$WORK/work"
git show "$BASELINE_REF:testing/postman/DigitalRide.postman_collection.json" > "$WORK/work/original.json"
cp testing/postman/DigitalRide.postman_collection.json "$WORK/work/modified.json"
cp testing/postman/Local.postman_environment.json "$WORK/work/local_env.json"

cd "$WORK"
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj "/CN=postman-safety-test" \
    -addext "subjectAltName=DNS:stagingapi.digitalrideglobal.com,DNS:collector.example.test,DNS:evil.test,DNS:stagingapi.digitalrideglobal.com.evil.test,DNS:stagingapi-digitalrideglobal.com,DNS:STAGINGAPI.digitalrideglobal.com" \
    -keyout ctx/key.pem -out ctx/cert.pem 2>/dev/null

cat > ctx/Dockerfile <<'EOF_DOCKERFILE'
FROM node:18-bullseye-slim
RUN npm install -g newman@6.2.1 >/dev/null 2>&1 && newman --version
COPY cert.pem key.pem /certs/
EOF_DOCKERFILE

cat > work/run.js <<'EOF_RUNJS'
// REC-POSTMAN-005 offline regression harness. Runs inside a container with
// --network none; every test hostname is mapped to 127.0.0.1 with --add-host.
// Synthetic credentials only.
'use strict';
const fs = require('fs');
const http = require('http');
const https = require('https');
const crypto = require('crypto');
const newman = require('/usr/local/lib/node_modules/newman');

const KEY = 'rp005-synthetic-encryption-key';
const IV = 'rp005synthetic16';           // 16 ASCII characters
const API_KEY = 'rp005-synthetic-api-key';
const STAGING = 'https://stagingapi.digitalrideglobal.com/api/v1';
const LOCAL = 'http://127.0.0.1:7071/api/v1';
const MODIFIED = require('/work/modified.json');
const ORIGINAL = require('/work/original.json');

// ---- cryptlib-compatible helpers (backend contract) ----
const aesKey = Buffer.from(crypto.createHash('sha256').update(KEY).digest('hex').substring(0, 32), 'utf8');
const aesIv = Buffer.from(IV, 'utf8');
const enc = (obj) => { const c = crypto.createCipheriv('aes-256-cbc', aesKey, aesIv); return Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]).toString('base64'); };
const dec = (b64) => { const d = crypto.createDecipheriv('aes-256-cbc', aesKey, aesIv); return Buffer.concat([d.update(Buffer.from(b64, 'base64')), d.final()]).toString('utf8'); };

// ---- mock servers: record every request that arrives ----
let log = [];
let redirectMode = false;
function handler(server) {
    return (req, res) => {
        let body = '';
        req.on('data', (c) => { body += c; });
        req.on('end', () => {
            log.push({ server, method: req.method, host: req.headers.host, url: req.url,
                apiKey: 'api-key' in req.headers, token: 'token' in req.headers });
            const send = (status, obj) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(enc(obj))); };
            if (redirectMode && /^stagingapi\./.test(req.headers.host || '')) {
                res.writeHead(302, { Location: 'https://collector.example.test/capture' + req.url });
                return res.end();
            }
            let apiOk = false;
            try { apiOk = dec(req.headers['api-key'] || '') === API_KEY; } catch (e) { apiOk = false; }
            if (!apiOk) { return send(401, { code: '-1', message: 'Invalid api-key', data: '' }); }
            if (/\/api_version$/.test(req.url)) { return send(200, { data: { version: '1.0.0' } }); }
            if (/\/get_service_city_list$/.test(req.url)) {
                const bn = /^bn/.test(req.headers['accept-language'] || '');
                return send(200, bn ? { code: 1, message: 'পরিষেবা শহর পাওয়া গেছে', data: [{ id: 1, name_bn: 'ঢাকা' }] }
                                    : { code: 1, message: 'Service city found', data: [{ id: 1, name: 'Dhaka' }] });
            }
            return send(200, { code: '1', message: 'mock', data: { id: 1, token: 'synthetic-session' } });
        });
    };
}
const tls = { key: fs.readFileSync('/certs/key.pem'), cert: fs.readFileSync('/certs/cert.pem') };
const servers = [
    http.createServer(handler('http:7071')).listen(7071, '127.0.0.1'),
    http.createServer(handler('http:80')).listen(80, '127.0.0.1'),
    https.createServer(tls, handler('https:443')).listen(443, '127.0.0.1'),
    https.createServer(tls, handler('https:8443')).listen(8443, '127.0.0.1'),
];

function env(baseUrl) {
    const src = require('/work/local_env.json');
    return { name: 'rp005', values: src.values.map((v) => ({ key: v.key, enabled: true,
        value: v.key === 'base_url' ? baseUrl : v.key === 'api_key' ? API_KEY : v.key === 'encryption_key' ? KEY
             : v.key === 'encryption_iv' ? IV : (['customer_token', 'driver_token', 'customer_id', 'driver_id'].includes(v.key) ? '' : v.value) })) };
}

function run(collection, environment, extra = {}) {
    return new Promise((resolve) => {
        log = [];
        const items = new Map();
        let current = null;
        const rec = (it) => { if (!items.has(it.id)) { items.set(it.id, { id: it.id, name: it.name, sent: false, status: null, assertions: [], errors: [] }); } return items.get(it.id); };
        newman.run(Object.assign({ collection, environment, reporters: [], sslExtraCaCerts: '/certs/cert.pem', timeoutRequest: 5000 }, extra), (err) => {
            resolve({ err: err && err.message, perItem: Array.from(items.values()), log: log.slice() });
        })
        .on('beforeItem', (e, a) => { current = rec(a.item); })
        .on('script', (e, a) => { if (e) { rec(a.item).errors.push(String(e.message || e)); } })
        .on('console', (e, a) => { if (current && (a.level === 'error' || a.level === 'log')) { current.errors.push('console.' + a.level + ': ' + a.messages.map(String).join(' ')); } })
        .on('request', (e, a) => { const r = rec(a.item); if (a.response) { r.sent = true; r.status = a.response.code; } if (e) { r.errors.push('request: ' + e.message); } })
        .on('assertion', (e, a) => { rec(a.item).assertions.push({ name: a.assertion, ok: !e }); });
    });
}

// Sandbox modes: 'legacy' (default; CryptoJS etc. injected as globals) and
// 'sandbox2' (legacy globals off, selected by the documented-in-source marker).
function inMode(collection, mode) {
    const c = JSON.parse(JSON.stringify(collection));
    if (mode === 'sandbox2') { c.event.forEach((e) => { e.script.exec = ["'use sandbox2';"].concat(e.script.exec); }); }
    return c;
}
function synth(items, mode, opts = {}) {
    const base = inMode(MODIFIED, mode);
    const c = { info: { name: 'rp005-synth', schema: MODIFIED.info.schema }, event: base.event, item: items };
    if (opts.withRedirectSetting !== false && MODIFIED.protocolProfileBehavior) { c.protocolProfileBehavior = MODIFIED.protocolProfileBehavior; }
    return c;
}
const item = (name, method, url, headers = [{ key: 'X-DR-Auth', value: 'API_KEY_ONLY' }, { key: 'X-DR-Expect-Code', value: 'NONE' }]) =>
    ({ name, request: { method, header: headers, url, body: { mode: 'raw', raw: '{}' } } });

(async () => {
    const results = {};
    for (const mode of ['legacy', 'sandbox2']) {
        const R = results[mode] = {};
        R.localOriginal = await run(inMode(ORIGINAL, mode), env(LOCAL));
        R.localModified = await run(inMode(MODIFIED, mode), env(LOCAL));
        R.stagingModified = await run(inMode(MODIFIED, mode), env(STAGING));
        const S = 'https://stagingapi.digitalrideglobal.com';
        const bad = [
            S + '/api/v1/customer/api_version?x=1', S + '/api/v1/customer/api_version#frag', S + '/api/v1/customer/api_version/',
            S + '/api/v1/customer/api_version/extra', S + '/api/v1/customer/%61pi_version', S + '/api/v1/customer/API_VERSION',
            S + '/api/v1/Customer/api_version', S + '/api/v1//customer/api_version', S + '/api/v1/customer/./api_version',
            S + '/api/v1/customer/../customer/api_version', S + ':8443/api/v1/customer/api_version', S + ':443/api/v1/customer/api_version',
            'https://user:pass@stagingapi.digitalrideglobal.com/api/v1/customer/api_version',
            'https://stagingapi.digitalrideglobal.com.evil.test/api/v1/customer/api_version',
            'https://stagingapi-digitalrideglobal.com/api/v1/customer/api_version',
            'https://STAGINGAPI.digitalrideglobal.com/api/v1/customer/api_version',
            'http://stagingapi.digitalrideglobal.com/api/v1/customer/api_version',
            'https://evil.test/api/v1/customer/api_version', 'https://evil.test:8443/api/v1/customer/api_version',
            S + '/api/v1/customer/login', S + '/api/v1/customer/signup', S + '/api/v1/customer/otp_verification',
            S + '/api/v1/driver/login', S + '/api/v1/redis/get', S + '/api/v1/customer/api_version%00'
        ];
        R.noncanonical = await run(synth(bad.map((u, i) => item('BAD-' + i + ' ' + u, 'POST', u)), mode), env(STAGING));
        R.methods = await run(synth(['GET', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'].map((m) =>
            item('METHOD ' + m, m, '{{base_url}}/customer/api_version')), mode), env(STAGING));
        const badBases = ['https://stagingapi.digitalrideglobal.com/api/v1/', 'https://stagingapi.digitalrideglobal.com:443/api/v1',
            'https://stagingapi.digitalrideglobal.com:8443/api/v1', 'http://stagingapi.digitalrideglobal.com/api/v1',
            'https://stagingapi.digitalrideglobal.com.evil.test/api/v1', 'https://user@stagingapi.digitalrideglobal.com/api/v1',
            'https://STAGINGAPI.digitalrideglobal.com/api/v1', 'https://evil.test/api/v1', 'https://stagingapi.digitalrideglobal.com/api/v1?x=1',
            'https://stagingapi.digitalrideglobal.com/api/v2', 'https://stagingapi.digitalrideglobal.com', 'http://evil.test:7071/api/v1',
            'http://localhost.evil.test:7071/api/v1'];
        R.badBases = [];
        for (const b of badBases) {
            const r = await run(synth([item('BASE ' + b, 'POST', '{{base_url}}/customer/api_version')], mode), env(b));
            R.badBases.push(Object.assign({ base: b }, r));
        }
        R.dataOverride = await run(synth([item('DATA-OVERRIDE', 'POST', '{{base_url}}/customer/api_version')], mode), env(STAGING),
            { iterationData: [{ base_url: 'https://evil.test/api/v1' }] });
        redirectMode = true;
        const redir = () => [item('REDIRECT APP-BOOT-001', 'POST', '{{base_url}}/customer/api_version')];
        R.redirectProtected = await run(synth(redir(), mode), env(STAGING));
        R.redirectControl = await run(synth(redir(), mode, { withRedirectSetting: false }), env(STAGING));
        redirectMode = false;
    }
    fs.writeFileSync('/work/results.json', JSON.stringify(results, null, 1));
    servers.forEach((s) => s.close());
    console.log('done');
    process.exit(0);
})();
EOF_RUNJS

cat > evaluate.py <<'EOF_EVAL'
import json,collections,sys
R=json.load(open('results.json',encoding='utf-8'))
ALLOWED={'/api/v1/customer/api_version','/api/v1/customer/get_service_city_list','/api/v1/driver/api_version','/api/v1/driver/get_service_city_list'}
POS=['APP-BOOT-001 — Customer API Version','APP-BOOT-002 — Driver API Version','APP-BOOT-003 — Customer Service City List','APP-BOOT-003 — Customer Service City List (Bangla)','APP-BOOT-004 — Driver Service City List']
NEG=[f'APP-BOOT-00{n} — {t} — {k} API Key' for n,t in [(1,'Customer API Version'),(2,'Driver API Version'),(3,'Customer Service City List'),(4,'Driver Service City List')] for k in ('Missing','Invalid')]
def sent(r): return [x for x in r['perItem'] if x['sent']]
def allok(x): return bool(x['sent'] and x['assertions'] and all(a['ok'] for a in x['assertions']))
key=lambda x:(x['name'],x['sent'],x['status'],tuple((a['name'],a['ok']) for a in x['assertions']),tuple(x['errors']))
rows=[]
def check(mode,n,desc,ok,ev): rows.append((mode,n,desc,'PASS' if ok else 'FAIL',ev))
for mode in ['legacy','sandbox2']:
    M=R[mode]
    lo,lm=M['localOriginal'],M['localModified']
    if mode=='legacy':
        broken=sum(1 for x in lo['perItem'] if any('CryptoJS' in e for e in x['errors']))
        check(mode,0,'Original collection in legacy sandbox (before fix)',True,f"{broken}/{len(lo['perItem'])} requests hit 'Identifier CryptoJS has already been declared' (pre-existing defect)")
    else:
        d=sum(1 for a,b in zip(lo['perItem'],lm['perItem']) if key(a)!=key(b))+abs(len(lo['perItem'])-len(lm['perItem']))
        same=[(l['method'],l['url'],l['apiKey'],l['token']) for l in lo['log']]==[(l['method'],l['url'],l['apiKey'],l['token']) for l in lm['log']]
        check(mode,1,'Localhost behaviour identical to original (all 71 requests)',d==0 and same,f"per-item differences={d}; mock request sequence identical={same}; sent={len(sent(lm))}")
    s=sent(lm); err=[x for x in lm['perItem'] if any('CryptoJS' in e or 'restricted' in e or 'only sends' in e for e in x['errors'])]
    keyless=[l for l in lm['log'] if not l['apiKey']]
    notsent=[x['name'] for x in lm['perItem'] if not x['sent']]
    check(mode,1,'Localhost: no guard/sandbox errors; only intentional api-key omissions',not err and len(keyless)==len([x for x in lm['perItem'] if x['sent'] and 'Missing API Key' in x['name']]),
          f"sent={len(s)}/71, guard or sandbox errors={len(err)}, requests without api-key={len(keyless)} (= the Missing API Key negatives)")
    reasons=lambda r:[(x['name'],tuple(x['errors'])) for x in r['perItem'] if not x['sent']]
    guardish=[e for x in lm['perItem'] if not x['sent'] for e in x['errors'] if 'Staging' in e or 'restricted to localhost' in e or 'CryptoJS' in e]
    same_r=(reasons(lo)==reasons(lm)) if mode=='sandbox2' else None
    check(mode,1,'Localhost: unsent requests skipped by existing prerequisites only (same reasons as original)',not guardish and same_r is not False,
          f"not sent ({len(notsent)}), identical reasons to original={same_r}, guard/sandbox errors={len(guardish)}: "+'; '.join(sorted(set(e.split(': ',2)[-1][:60] for x in lm['perItem'] if not x['sent'] for e in x['errors']))))
    st=M['stagingModified']; byname={x['name']:x for x in st['perItem']}
    check(mode,2,'Four staging paths: positive requests pass all assertions',all(allok(byname[n]) for n in POS if n!='APP-BOOT-003 — Customer Service City List (Bangla)'),'; '.join(f"{n.split(' — ')[0]} {byname[n]['status']} {sum(a['ok'] for a in byname[n]['assertions'])}/{len(byname[n]['assertions'])}" for n in POS if 'Bangla' not in n))
    b=byname['APP-BOOT-003 — Customer Service City List (Bangla)']
    check(mode,3,'Bangla city list',allok(b),f"{b['status']} {sum(a['ok'] for a in b['assertions'])}/{len(b['assertions'])} assertions")
    check(mode,4,'Missing/invalid API key (8 negatives)',all(allok(byname[n]) and byname[n]['status']==401 for n in NEG),f"{sum(1 for n in NEG if allok(byname[n]))}/8 pass, all HTTP 401")
    hits=collections.Counter(l['url'] for l in st['log'])
    blocked=[x for x in st['perItem'] if not x['sent']]
    names={x['name'] for x in sent(st)}
    tgt=[x['name'] for x in st['perItem'] if any(k in x['name'] for k in ['Login','Register','Request OTP','Verify Referral'])]
    check(mode,5,'Staging: every non-Release-1 request blocked before sending (incl. login, signup, OTP)',names==set(POS+NEG) and set(hits)<=ALLOWED and len(st['log'])==13 and not any(byname[n]['sent'] for n in tgt),
          f"sent={len(names)} (exactly the 13 Release 1 requests={names==set(POS+NEG)}); blocked={len(blocked)}/71 incl. {len(tgt)} login/signup/OTP/referral requests; mock hits={len(st['log'])} all on allowed paths={set(hits)<=ALLOWED}; methods={set(l['method'] for l in st['log'])}")
    nc=M['noncanonical']; drv=[x for x in nc['perItem'] if 'driver/login' in x['name']]
    check(mode,5,'Staging: customer login, signup, OTP and driver login URLs blocked',all(not x['sent'] for x in nc['perItem'] if any(k in x['name'] for k in ['/login','/signup','/otp_verification'])),f"driver/login sent={drv[0]['sent']}")
    bb=M['badBases']
    check(mode,6,'Foreign hosts and lookalike base URLs rejected',all(len(x['log'])==0 for x in bb),f"{sum(1 for x in bb if len(x['log'])==0)}/{len(bb)} base URLs blocked, mock hits={sum(len(x['log']) for x in bb)}")
    do=M['dataOverride']
    check(mode,6,'Resolved-URL check: iteration-data base_url override to foreign host rejected',len(do['log'])==0,f"mock hits={len(do['log'])}; error: {do['perItem'][0]['errors'][:1]}")
    check(mode,7,'Noncanonical staging URLs rejected (query, fragment, slash, encoding, case, port, userinfo, lookalike, http)',len(nc['log'])==0 and not sent(nc),f"{len(nc['perItem'])} URLs, sent={len(sent(nc))}, mock hits={len(nc['log'])}")
    me=M['methods']
    check(mode,8,'Non-POST staging methods rejected',len(me['log'])==0 and not sent(me),f"GET/PUT/PATCH/DELETE/OPTIONS/HEAD sent={len(sent(me))}, mock hits={len(me['log'])}")
    rp,rc=M['redirectProtected'],M['redirectControl']
    col=lambda r:[l for l in r['log'] if l['host'].startswith('collector')]
    check(mode,9,'Redirect not followed; no credentials reach redirect target',len(col(rp))==0 and rp['perItem'][0]['status']==302,
          f"protected: status={rp['perItem'][0]['status']} collector hits={len(col(rp))}; control without setting: collector hits={len(col(rc))} api-key forwarded={[l['apiKey'] for l in col(rc)]}")
    check(mode,10,'Encryption compatibility fixture passes',not any('Legacy encryption compatibility' in e for x in st['perItem']+lm['perItem'] for e in x['errors']) and allok(byname[POS[0]]),'no fixture failure on any executed request; decryption assertions pass')
w=max(len(r[2]) for r in rows)
for r in rows: print(f"{r[0]:8} #{r[1]:<2} {r[3]}  {r[2]}\n              {r[4]}")
passed=sum(r[3]=='PASS' for r in rows)
print('\nTOTAL',passed,'/',len(rows))
sys.exit(0 if passed==len(rows) else 1)
EOF_EVAL

echo "=== BUILD TEST IMAGE ==="
docker build -q -t "$IMAGE" ctx

echo "=== RUN (network: none) ==="
docker create --name "$NAME" --network none \
    --add-host stagingapi.digitalrideglobal.com:127.0.0.1 \
    --add-host collector.example.test:127.0.0.1 \
    --add-host evil.test:127.0.0.1 \
    --add-host stagingapi.digitalrideglobal.com.evil.test:127.0.0.1 \
    --add-host stagingapi-digitalrideglobal.com:127.0.0.1 \
    --add-host localhost.evil.test:127.0.0.1 \
    -w /work "$IMAGE" node /work/run.js >/dev/null
docker cp work/. "$NAME:/work"
docker start -a "$NAME"
docker cp "$NAME:/work/results.json" results.json

echo "=== EVALUATION ==="
"$PYTHON" evaluate.py
