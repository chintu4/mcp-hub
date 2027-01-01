port = 8787

.PHONY: check run fix push test test\:google-map

check:
	py -m ruff check .
	npx biome check .
	npx.cmd tsc --noEmit --incremental false --pretty false
build:
	npm run build

run:
	-powershell -NoProfile -Command "try { Get-NetTCPConnection -LocalPort $(port) -State Listen -ErrorAction Stop | Select-Object -ExpandProperty OwningProcess -Unique | ForEach-Object { Stop-Process -Id $$_ -Force -ErrorAction SilentlyContinue } } catch { }"
	npx wrangler dev --port $(port)
run-next:
	npm run dev -- --port $(port)
fix:
	py -m ruff check --fix

clean:
	powershell -NoProfile -Command "if (Test-Path -LiteralPath '.next') { Remove-Item -LiteralPath '.next' -Recurse -Force -ErrorAction SilentlyContinue }; exit 0"
	powershell -NoProfile -Command "if (Test-Path -LiteralPath '.wrangler') { Remove-Item -LiteralPath '.wrangler' -Recurse -Force -ErrorAction SilentlyContinue }; exit 0"

push:
	rg -n "^(<<<<<<< |>>>>>>> )" -g "!node_modules" -g "!.next" -g "!.git"; node -e "JSON.parse(require('fs').readFileSync('package.json','utf8')); console.log('package.json OK')"
	git add .
	git push
test:
	npm run test

test\:google-map:
	node scripts/test-google-calendar-browser.mjs
