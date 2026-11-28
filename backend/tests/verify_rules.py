"""End-to-end check that the platform's guardrails hold.

Hits a running API and asserts the rules that must not be bypassable: tenant
isolation, authentication, the business rules enforced in endpoints rather than
the client, disclosure control, and idempotent offline retry.

    ./.venv/bin/uvicorn app.main:app --port 8000     # in one shell
    ./.venv/bin/python tests/verify_rules.py         # in another

Assumes the demo seed. Re-run `python -m app.seed.demo --reset` first if the
database has drifted, and restart the API afterwards so its connection pool
does not hold the old file.
"""
import json
import urllib.error
import urllib.request

BASE = 'http://localhost:8000/api/v1'


def call(path, data=None, token=None, method=None):
    m = method or ('POST' if data is not None else 'GET')
    req = urllib.request.Request(
        BASE + path, method=m,
        data=json.dumps(data).encode() if data is not None else None,
        headers={'Content-Type': 'application/json',
                 **({'Authorization': 'Bearer ' + token} if token else {})})
    try:
        return json.load(urllib.request.urlopen(req)), None
    except urllib.error.HTTPError as e:
        body = e.read().decode()
        try:
            detail = json.loads(body).get('detail')
        except Exception:
            detail = body[:160]
        return None, (e.code, detail)


def check(label, ok, note=''):
    print(f"  {'PASS' if ok else 'FAIL'}  {label}")
    if note:
        print(f"        {note}")


demo, e1 = call('/auth/login', {'email': 'demo@oona.health', 'password': 'oona-demo'})
admin, e2 = call('/auth/login', {'email': 'admin@oona.health', 'password': 'oona-admin'})
dt, at = demo['access_token'], admin['access_token']

print("\n── TENANCY ─────────────────────────────────────────────────")
d_studies, ed = call('/studies', token=dt)
a_studies, ea = call('/studies', token=at)
check('Demo tenant sees its own studies', len(d_studies) == 3, f'{len(d_studies)} studies')
check('Empty tenant sees none of them', len(a_studies) == 0,
      'Same endpoint and code path — isolated purely by organization_id')
_, err = call(f"/studies/{d_studies[0]['id']}", token=at)
check('Cross-tenant read by id refused', bool(err) and err[0] == 404,
      f'HTTP {err[0]} — {err[1]}' if err else 'LEAKED')

print("\n── AUTH ────────────────────────────────────────────────────")
_, err = call('/studies')
check('Unauthenticated request refused', bool(err) and err[0] == 401, f'HTTP {err[0]}')
_, err = call('/auth/login', {'email': 'demo@oona.health', 'password': 'wrong'})
check('Wrong password refused', bool(err) and err[0] == 401, f'HTTP {err[0]} — {err[1]}')

print("\n── BUSINESS RULES, enforced in the API not the UI ──────────")
insts, _ = call('/instruments', token=dt)
draft = next(i for i in insts if i['status'] == 'draft')
_, err = call(f"/instruments/{draft['id']}/publish", {}, dt)
check('Publish blocked while a question is untranslated',
      bool(err) and err[0] == 400, err[1] if err else 'ALLOWED — bug')

runs, _ = call('/lab/runs', token=dt)
mine, _ = call('/lab/results', {'run_id': runs[0]['id'], 'analyte': 'verify-check',
                                'value_text': 'Not detected'}, dt)
_, err = call(f"/lab/results/{mine['id']}/release", {}, dt)
check('Self-release refused — a second person must verify',
      bool(err) and err[0] == 400, err[1] if err else 'ALLOWED — bug')
lab2, _ = call('/auth/login', {'email': 'lab2@oona.health', 'password': 'oona-demo'})
rel, err2 = call(f"/lab/results/{mine['id']}/release", {}, lab2['access_token'])
check('A different person can release it',
      bool(rel) and rel['status'] == 'released',
      f"status={rel['status']} released_at={(rel.get('released_at') or '')[:19]}" if rel else str(err2))

sess, _ = call('/qualitative/sessions?kind=photovoice', token=dt)
photos, _ = call(f"/qualitative/sessions/{sess[0]['id']}/photos", token=dt)
blocked = next(p for p in photos if p['contains_people'] and not p['consent_for_display'])
_, err = call(f"/qualitative/photos/{blocked['id']}/review", {'approve': True}, dt)
check('Approving an image of people without consent refused',
      bool(err) and err[0] == 400, err[1] if err else 'ALLOWED — bug')

inv, _ = call('/lab/inventory', token=dt)
_, err = call(f"/lab/inventory/{inv[0]['id']}/adjust", {'delta': -99999, 'reason': 'test'}, dt)
check('Stock cannot be driven below zero', bool(err) and err[0] == 400,
      err[1] if err else 'ALLOWED — bug')

pub = next(i for i in insts if i['status'] == 'published')
sub, _ = call('/submissions', {
    'study_id': d_studies[0]['id'], 'instrument_id': pub['id'],
    'data': {'distance_km': 9999, 'age_band': '1'},
    'client_reference': 'verify-range'}, dt)
check('Out-of-range answer flagged on write, not silently stored',
      bool(sub) and sub['status'] == 'flagged',
      f"status={sub['status']} flags={[f['rule'] for f in sub['flags']]}" if sub else '')

print("\n── DISCLOSURE CONTROL ──────────────────────────────────────")
low, _ = call('/analysis/breakdown?field=education&min_cell=50', token=dt)
sup = [k for k, v in low['values'].items() if v == 'suppressed']
check('Small groups withheld at a high threshold', len(sup) >= 2,
      f"{low['suppressed_cells']} of {len(low['values'])} groups withheld at min_cell=50")
check('Never exactly one suppressed cell', len(sup) != 1,
      'A lone suppressed cell is recoverable by subtracting from the total')

print("\n── OFFLINE RETRY ───────────────────────────────────────────")
payload = {'study_id': d_studies[0]['id'], 'instrument_id': pub['id'],
           'data': {'age_band': '2'}, 'client_reference': 'verify-retry-xyz'}
a, _ = call('/submissions', payload, dt)
b, _ = call('/submissions', payload, dt)
check('Replayed submission returns the original record, not a duplicate',
      a['id'] == b['id'], f"both -> {a['id'][:12]}…")
print()
