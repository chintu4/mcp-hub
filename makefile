port = 8787
pages_port = 8788

.PHONY: check run run-pages run-next fix push test test\:google-map

check:
	py -m ruff check .
	npx biome check .
	npx.cmd tsc --noEmit --incremental false --pretty false
build:
	npm run build

run:
	-powershell -NoProfile -Command "foreach ($$p in @($(port), $(pages_port))) { try { Get-NetTCPConnection -LocalPort $$p -State Listen -ErrorAction Stop | Select-Object -ExpandProperty OwningProcess -Unique | ForEach-Object { Stop-Process -Id $$_ -Force -ErrorAction SilentlyContinue } } catch { } }"
	powershell -NoProfile -Command "$$pages = Start-Process -FilePath 'cmd.exe' -ArgumentList '/c','npx wrangler pages dev public --ip 127.0.0.1 --port $(pages_port) --persist-to .wrangler/pages-state' -NoNewWindow -PassThru; try { $$ready = $$false; for ($$i = 0; $$i -lt 60; $$i++) { if ($$pages.HasExited) { throw 'Local Pages dev server exited early.' }; Start-Sleep -Milliseconds 500; try { Invoke-WebRequest -Uri 'http://127.0.0.1:$(pages_port)/' -UseBasicParsing -TimeoutSec 2 | Out-Null; $$ready = $$true; break } catch { } }; if (-not $$ready) { throw 'Local Pages dev server did not start on port $(pages_port).' }; npx wrangler dev --port $(port) --var PAGES_ORIGIN:http://127.0.0.1:$(pages_port) } finally { try { Get-NetTCPConnection -LocalPort $(pages_port) -State Listen -ErrorAction Stop | Select-Object -ExpandProperty OwningProcess -Unique | ForEach-Object { Stop-Process -Id $$_ -Force -ErrorAction SilentlyContinue } } catch { }; if ($$pages -and -not $$pages.HasExited) { Stop-Process -Id $$pages.Id -Force -ErrorAction SilentlyContinue } }"

run-pages:
	-powershell -NoProfile -Command "try { Get-NetTCPConnection -LocalPort $(pages_port) -State Listen -ErrorAction Stop | Select-Object -ExpandProperty OwningProcess -Unique | ForEach-Object { Stop-Process -Id $$_ -Force -ErrorAction SilentlyContinue } } catch { }"
	npx wrangler pages dev public --ip 127.0.0.1 --port $(pages_port) --persist-to .wrangler/pages-state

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
