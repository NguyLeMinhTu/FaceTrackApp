#!/usr/bin/env python3
"""
Scan the users table for invalid email addresses, write a CSV report, and optionally
propose or apply sanitized fixes.

Usage:
  python report_bad_emails.py --report bad_emails.csv        # write report only
  python report_bad_emails.py --report bad_emails.csv --fix  # dry-run: show proposed fixes
  python report_bad_emails.py --report bad_emails.csv --fix --apply  # apply fixes

The script is safe by default: --fix without --apply will only write a CSV and print planned
changes. Use --apply to actually update the database.
"""
from __future__ import annotations
import re
import csv
import argparse
from typing import List, Dict

from app.database import SessionLocal
from app.models.user import User


EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")


def is_valid_email(s: str) -> bool:
    if not s:
        return False
    try:
        return bool(EMAIL_REGEX.match(s))
    except Exception:
        return False


def sanitize_local(local: str) -> str:
    # Keep only common allowed characters in local part
    clean = re.sub(r"[^A-Za-z0-9._%+-]", "", str(local or ""))
    # avoid empty local part
    if not clean:
        clean = re.sub(r"[^A-Za-z0-9]", "", local or "") or "user"
    return clean


def propose_email_fix(old_email: str, user_id: str, default_domain: str) -> str:
    # If the old_email contains '@', try to clean local part
    if old_email and '@' in old_email:
        local, domain = old_email.split('@', 1)
        local_clean = sanitize_local(local)
        domain = domain or default_domain
        return f"{local_clean}@{domain}"
    # no email or no @ -> fallback to user_id@domain
    lid = re.sub(r"[^A-Za-z0-9]", "", user_id or "user") or "user"
    return f"{lid}@{default_domain}"


def scan_users(session) -> List[Dict]:
    users = session.query(User).all()
    bad = []
    for u in users:
        email = (u.email or "").strip() if hasattr(u, 'email') else ''
        if not is_valid_email(email):
            bad.append({
                'user_id': getattr(u, 'user_id', ''),
                'name': getattr(u, 'name', ''),
                'old_email': email,
                'obj': u,
            })
    return bad


def write_report(rows: List[Dict], path: str, proposed_map: Dict[str, str] | None = None) -> None:
    with open(path, 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f)
        w.writerow(['user_id', 'name', 'old_email', 'proposed_email', 'note'])
        for r in rows:
            uid = r.get('user_id')
            name = r.get('name')
            old = r.get('old_email')
            prop = proposed_map.get(uid) if proposed_map else ''
            note = r.get('note', '')
            w.writerow([uid, name, old, prop or '', note])


def apply_fixes(session, rows: List[Dict], proposed_map: Dict[str, str]) -> List[Dict]:
    applied = []
    for r in rows:
        uid = r.get('user_id')
        u = r.get('obj')
        new_email = proposed_map.get(uid)
        if not u or not new_email:
            continue
        # ensure uniqueness: if another user already has new_email, append suffix
        exists = session.query(User).filter(User.email == new_email).first()
        if exists and getattr(exists, 'user_id', None) != uid:
            base, at, domain = new_email.partition('@')
            suffix = 1
            candidate = f"{base}{suffix}@{domain}"
            while session.query(User).filter(User.email == candidate).first():
                suffix += 1
                candidate = f"{base}{suffix}@{domain}"
            new_email = candidate

        u.email = new_email
        session.add(u)
        applied.append({'user_id': uid, 'old_email': r.get('old_email'), 'new_email': new_email})
    session.commit()
    return applied


def main():
    p = argparse.ArgumentParser(description='Report and optionally repair bad emails in users table')
    p.add_argument('--report', '-r', help='CSV report path', required=True)
    p.add_argument('--fix', action='store_true', help='Propose fixes (dry-run)')
    p.add_argument('--apply', action='store_true', help='Apply proposed fixes to DB (implies --fix)')
    p.add_argument('--domain', default='student.nctu.edu.vn', help='Default domain to use when constructing emails')
    args = p.parse_args()

    session = SessionLocal()
    try:
        bad = scan_users(session)
        print(f"Found {len(bad)} users with invalid or missing emails")

        proposed = {}
        for r in bad:
            uid = r.get('user_id')
            old = r.get('old_email')
            prop = propose_email_fix(old, uid, args.domain)
            proposed[uid] = prop

        # write report with proposed emails
        write_report(bad, args.report, proposed_map=proposed)
        print(f"Report written to {args.report}")

        if args.fix:
            print("Proposed fixes:")
            for uid, new in proposed.items():
                print(f"  {uid} -> {new}")

            if args.apply:
                print("Applying fixes to DB...")
                applied = apply_fixes(session, bad, proposed)
                print(f"Applied {len(applied)} fixes")
            else:
                print("Dry-run (no changes made). Rerun with --apply to apply the fixes.")

    finally:
        session.close()


if __name__ == '__main__':
    main()
