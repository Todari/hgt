# Deployment

```
 Native app ──HTTPS──▶ api.hgt.todari.dev ─▶ Nginx ─▶ EC2 :8090 (apps/api)
 Vercel web ──HTTPS───┘                              └─▶ Postgres :5455 (localhost)
```

## ✅ Status (live)
Backend is **deployed and running** on `ec2-52-78-45-209.ap-northeast-2`:
- `apps/api` via systemd (`hgt-api`, auto-restart) on **:8090**
- Postgres (docker `hgt-postgres`) on **127.0.0.1:5455** (localhost-only)
- migrations applied, catalog seeded (88 keywords / 33 attribute options)
- weekly match scheduler **on**; `GET /health` → `{"ok":true}`
- Nginx + Certbot serves `https://api.hgt.todari.dev` → `127.0.0.1:8090`
- Vercel projects deployed: `hgt-landing` and `hgt-app`
- Custom domains live: `hgt.todari.dev` and `app.hgt.todari.dev`

> This EC2 already hosts other projects (Postgres on 5432–5436, web on 8080),
> so HGT auto-moved to **8090 / 5455**. Those are this box's real ports.

### ✅ External access (HTTPS only)

The API is public only through Nginx on 80/443. Direct inbound TCP 8090 was
removed from SG `sg-01f4daecf394a97da` after TLS verification:

```bash
curl https://api.hgt.todari.dev/health   # {"ok":true}
```

Ports 8090 and 5455 stay private — never add them back to the SG.

> **출시 전 전체 점검 목록**: [docs/launch-checklist.md](docs/launch-checklist.md)
> (TLS, DB 비밀번호, 푸시, 스토어 제출, PIPA 등 — 이 문서의 §4–§8과 교차 참조).

---

## 1. Backend on EC2 — the recipe (already executed)

```bash
ssh -i ~/.ssh/todari-consolidated.pem ubuntu@ec2-52-78-45-209.ap-northeast-2.compute.amazonaws.com

# toolchain (docker + git were already present; installed Node 22 + corepack)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
sudo corepack enable

# code: rsync'd from the dev machine (repo is private). To re-sync from local:
#   rsync -az --delete -e "ssh -i ~/.ssh/todari-consolidated.pem" \
#     --exclude=node_modules --exclude=.next --exclude=out --exclude=ios --exclude=android \
#     --exclude=styled-system --exclude=.turbo ~/workspace/projects/hgt-client/ \
#     ubuntu@ec2-…:~/hgt-client/
cd ~/hgt-client && pnpm install --frozen-lockfile --filter "api..."

# local Postgres on a free port (5455 here; docker-compose.yml ports edited + skip-worktree'd)
docker compose up -d postgres

# env
cp apps/api/.env.production.example apps/api/.env
#   DATABASE_URL → …localhost:5455/hgt   PORT → 8090
#   ADMIN_TOKEN  → openssl rand -hex 32   (set on server, not in git)
#   FIREBASE_SERVICE_ACCOUNT → paste to enable push (optional)

pnpm --filter api db:migrate   # prod uses migrations, not db:push
pnpm --filter api db:seed

sudo cp deploy/hgt-api.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now hgt-api
journalctl -u hgt-api -f
```

## 1b. 자동 배포 (CD) — `.github/workflows/deploy.yml`

`dev` 브랜치에 푸시하면 GitHub Actions가 lint·type·API 통합 테스트를 통과한 커밋 sha를
서버에 SSH로 넘기고, 서버의 `deploy/remote-deploy.sh`가 나머지를 수행한다:
공개 레포 `origin/dev`에서 그 커밋을 받아 `~/hgt-client`로 동기화 → install →
`db:migrate` → `systemctl restart` → `/health` 확인. 서버의 `apps/api/.env`와
포트 수정된 `docker-compose.yml`은 동기화에서 제외해 보존한다.
수동 실행도 가능(Actions → Deploy (EC2) → Run).

**배포 키는 전용·제한 키다.** EC2가 다른 프로젝트와 공용이라 CD 키는 셸 권한이
없고 `remote-deploy.sh`만 실행한다(`authorized_keys`의 `restrict,command=…`).
`dev`에 없는 커밋은 스크립트가 거부한다. `todari-consolidated.pem`은 GitHub에
올리지 않는다.

**시크릿 (레포 Settings → Secrets and variables → Actions)**
- `EC2_SSH_KEY` — CD 전용 ed25519 개인키
- `EC2_HOST` — `api.hgt.todari.dev`

키 교체: 새 키쌍 생성 → 서버 `~/.ssh/authorized_keys`의
`hgt-github-actions-deploy` 줄을 새 공개키로 교체(옵션 접두사 유지) →
`gh secret set EC2_SSH_KEY < 새_개인키`.

수동 배포·롤백(운영자 키로 접속한 뒤): `~/hgt-client/deploy/remote-deploy.sh <sha>`.

시크릿이 없으면 deploy 잡은 경고만 남기고 건너뛴다(verify는 항상 실행).
⚠️ 단일 브랜치(`dev`)→프로덕션 직접 배포다(스테이징 없음).
스키마 변경은 `db:migrate`가 자동 적용하되,
파괴적 마이그레이션은 §6 백업 후 수동 검토를 권장.

## 2. Native app → the EC2
```bash
NEXT_PUBLIC_API_URL=https://api.hgt.todari.dev \
  pnpm --filter app build:app && pnpm --filter app cap:sync
pnpm --filter app cap:ios     # Xcode → Run
```
(The native webview origin `capacitor://localhost` is already allowed by CORS.)

## 3. Web on Vercel

| Project | Root directory | Domain | Production env |
|---|---|---|---|
| `hgt-landing` | `apps/landing` | `hgt.todari.dev` | `NEXT_PUBLIC_APP_URL=https://app.hgt.todari.dev/signin` |
| `hgt-app` | `apps/app` | `app.hgt.todari.dev` | `NEXT_PUBLIC_API_URL=https://api.hgt.todari.dev`, `NEXT_PUBLIC_WEB_APP_MODE=waitlist` |

## 4. DNS + HTTPS

Gabia DNS:

| Host | Type | Value |
|---|---|---|
| `hgt` | A | `76.76.21.21` |
| `app.hgt` | A | `76.76.21.21` |
| `api.hgt` | A | `52.78.45.209` |

The Nginx vhost is versioned at `deploy/nginx-api.hgt.todari.dev.conf`.
Certbot manages the deployed TLS directives and automatic renewal:

```bash
sudo certbot --nginx -d api.hgt.todari.dev --redirect
curl -fsS https://api.hgt.todari.dev/health
```

Keep Certbot's existing TLS and redirect directives when merging vhost changes.
The template defines a log format in the HTTP context that omits query strings,
referrers and legacy device tokens. It assumes Nginx is the public edge and
forwards the observed IP. Run `sudo nginx -t` before reloading Nginx. The API
release script does not update the installed vhost or the server crontab.

The native app has been rebuilt using §2. Public SG port 8090 is closed; keep
80/443 open for Nginx and certificate renewal.

## 5. Production hardening (before real users)
- **Push:** the native bridge is versioned. Download the ignored client
  configuration files from Firebase for a fresh checkout. Set
  `FIREBASE_SERVICE_ACCOUNT`, enable the Apple App ID's Push capability, refresh
  its provisioning profile, and upload the APNs key to Firebase — full runbook:
  `apps/app/CAPACITOR.md`.
- **DB password:** rotated to a random value on 2026-11-23 (§7); it lives only in the server's env files.
- SG must never expose 5455.
- 나머지 출시 전 항목: [docs/launch-checklist.md](docs/launch-checklist.md).

Migrations `0004_verify_member_age.sql` and `0005_report_retention.sql` each add a
nullable timestamp. Apply them before
the new API starts. Do not backfill from the old year-only ages. Existing accounts
must sign in again to enter matching and chat. After deploying the API, confirm the
school record contains a full birth date with an authorized test account. Refresh
the isolated reviewer fixture for the submission week (`apps/api/scripts/demo-seed.ts`).

## 6. 백업

`deploy/backup-db.sh`는 Docker의 Postgres 덤프를 임시 파일에 쓰고 gzip 무결성과 크기를
확인한 뒤 로컬 백업을 확정한다. 로컬 보존 기간은 `RETENTION_DAYS`로 정하며 기본값은
14일이다. `BACKUP_S3_BUCKET`이 비어 있으면 로컬 백업만 실행한다.

오프사이트 복사를 켜려면 비공개 버킷과 보존 기간을 정하고, EC2 역할에 해당 버킷의
`hgt-backups/` 경로에 필요한 쓰기 권한만 부여한다. cron 사용자가 Docker와 AWS CLI를
실행할 수 있는지 확인한다. 버킷 이름은 `s3://`와 경로 없이 지정한다. 업로드에는
`--sse AES256`을 쓰고, 업로드가 실패하면 이전 로컬 사본을 지우지 않고 오류로 종료한다.
S3에서의 만료는 별도의 수명 주기 규칙으로 관리한다. 배포만으로 복사가 켜지지 않는다.

처리방침은 백업을 **최대 30일** 보관한다고 안내한다. `RETENTION_DAYS`는 28 이하로 두고,
버킷은 서울 리전에 만들며 현재 버전과 이전 버전이 합쳐서 30일 안에 만료되도록 설정한다.
배포 전 수동 백업도 `/var/backups/hgt/hgt-*.sql.gz`로 만들어야 자동 삭제된다. 다른 경로에
만든 사본은 30일 안에 직접 지운다.

```bash
sudo install -d -m 700 -o ubuntu -g ubuntu /var/backups/hgt
# Existing crontab on a UTC host, every day at 04:30 KST.
# After provisioning the bucket, enable the next line with its actual name.
# BACKUP_S3_BUCKET=approved-private-bucket
30 19 * * * /home/ubuntu/hgt-client/deploy/backup-db.sh >> /var/backups/hgt/backup.log 2>&1
```

복구 훈련은 내려받은 사본과 격리된 Postgres에서 진행한다. `hgt-restore`는 별도로 준비한
검증용 컨테이너다. 압축 파일을 확인하고 빈 DB에 복원한 뒤 테이블·행 수와 주요 기능을
대조한다. 운영 DB는 그대로 둔다. S3 업로드와 다운로드, 별도 호스트 복원까지 확인한 뒤
[출시 체크리스트](docs/launch-checklist.md)를 갱신한다.

```bash
set -euo pipefail
file=/var/backups/hgt/hgt-YYYYMMDD-HHMMSS.sql.gz
gzip -t "$file"
docker exec hgt-restore createdb -U hgt hgt_restore
gzip -dc "$file" | docker exec -i hgt-restore psql -X -v ON_ERROR_STOP=1 -U hgt -d hgt_restore
docker exec hgt-restore psql -X -U hgt -d hgt_restore -c 'SELECT count(*) FROM users'
```

로컬에서는 `bash deploy/test-backup-db.sh`로 성공과 실패 시 파일 보존 동작을 검사한다.
이 테스트의 S3 명령은 모의 실행된다.

## 7. DB 비밀번호 (운영 필수)

`docker-compose.yml`은 `POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-hgt_local_dev}` —
로컬은 기본값, **운영은 반드시 강한 비밀번호로 override** 해야 한다.

> ✅ **2026-11-23 교체 완료**: 운영 DB는 무작위 비밀번호를 쓴다(값은 서버의
> `apps/api/.env`와 루트 `.env`에만 있음). 서버 `docker-compose.yml`도
> `${POSTGRES_PASSWORD:-…}` 형태라 컨테이너를 다시 만들어도 유지된다. 아래 절차는
> 다음 교체 때 그대로 쓴다.

운영 교체 절차 (Postgres는 `POSTGRES_PASSWORD`를 **볼륨 최초 초기화 때만** 반영하므로,
이미 돌고 있는 DB는 `ALTER USER`로 바꿔야 한다):

```bash
NEW_PW="$(openssl rand -hex 24)"   # 어딘가 안전한 곳에 보관
# 1) 살아있는 DB의 비밀번호 변경
docker exec hgt-postgres psql -U hgt -d hgt -c "ALTER USER hgt WITH PASSWORD '$NEW_PW'"
# 2) API가 같은 비밀번호를 쓰도록: apps/api/.env 의 DATABASE_URL 갱신 후 재시작
#    DATABASE_URL=postgresql://hgt:$NEW_PW@localhost:5455/hgt
sudo systemctl restart hgt-api && curl -fsS localhost:8090/health
# 3) 컨테이너를 나중에 재생성해도 유지되도록 compose env 고정
#    (repo 루트 .env는 gitignore 되어 있고 docker compose가 자동으로 읽는다)
echo "POSTGRES_PASSWORD=$NEW_PW" >> ~/hgt-client/.env
```

## 8. 모니터링

- **업타임 체크** — 외부에서 `https://api.hgt.todari.dev/health`의 응답 코드 200과
  `{"ok":true}`를 확인한다. DB 연결 실패 시 503을 반환한다.
  8090 포트는 내부 점검에만 사용한다. 운영 알림 수신처와 주기는 별도로 설정한다.

- **접속 기록 보존** — 처리방침은 최대 30일로 안내한다. `/etc/logrotate.d/nginx`는
  `daily`, `rotate 14`지만 `notifempty` 때문에 비어 있는 날을 건너뛰어, 오류 기록이 30일
  넘게 남는다(2026-12-22 확인). `ifempty`로 바꾸면 15일 안에 삭제된다. 이 설정은 같은
  서버의 다른 서비스에도 적용된다. 아래 저널 보존 기간도 함께 설정한다.
- **systemd 저널 보존**: 기본값은 디스크를 잠식할 수 있다. `/etc/systemd/journald.conf`에
  `SystemMaxUse=500M`과 `MaxRetentionSec=14day` 설정 후
  `sudo systemctl restart systemd-journald`. 일회성 정리는
  `sudo journalctl --vacuum-time=14d`.
- **에러 추적** — API는 `@sentry/node`를 포함한다. `SENTRY_DSN`이 없으면 전송하지
  않는다. **2026-12-22 이전 코드에서는 켜지 않는다.** 로그인 오류 시 포털 비밀번호와
  세션 토큰이 요청 정보로 전송된다. 이후 코드는 오류 종류, SQL 문, 호출 위치, 라우트와
  메서드, 서버 환경 정보만 보내며 요청 본문·헤더·콘솔·SQL 값은 보내지 않는다
  (`pnpm --filter api test:observability`). 처리방침에 반영한 뒤 설정한다. 앱 측 도입은
  [출시 체크리스트](docs/launch-checklist.md)에서 별도 관리한다.
- **포털 인증 장애** — `journalctl -u hgt-api | grep '\[portal\]'`. `PORTAL_UNAVAILABLE`은
  연결 실패나 20초 초과, `PROFILE_UNAVAILABLE`·`birth date unreadable`·
  `academic status missing`은 학교 화면 변경 가능성을 뜻한다. 반복되면 가입이 전부 막힌다.
- **매칭 실패** — `[match-scheduler] … run failed`를 확인한다. 10분마다 다시 시도한다.

## Ops
```bash
# manual match round
curl -X POST http://localhost:8090/admin/match/run -H "X-Admin-Token: $ADMIN_TOKEN"
# reports: list, then close (deleted one year after closing)
curl http://localhost:8090/admin/reports -H "X-Admin-Token: $ADMIN_TOKEN"
curl -X POST http://localhost:8090/admin/reports/$REPORT_ID/resolve -H "X-Admin-Token: $ADMIN_TOKEN"
# lift a restriction
curl -X DELETE http://localhost:8090/admin/bans/$STUDENT_ID -H "X-Admin-Token: $ADMIN_TOKEN"
# correct a member's gender (true = 남) after they contact support; kept on re-login
docker exec -i hgt-postgres psql -U hgt -d hgt -v sid="$STUDENT_ID" <<< "update users set gender = true where student_id = :'sid'"
# redeploy after code changes (re-rsync from local, then:)
cd ~/hgt-client && pnpm install --filter "api..." && pnpm --filter api db:migrate && sudo systemctl restart hgt-api
sudo systemctl status hgt-api && journalctl -u hgt-api -n 50
```
