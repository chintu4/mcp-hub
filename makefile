check:
	py -m ruff check .
run:
	npx wrangler dev

fix:
	py -m ruff check --fix
push:
	rg -n "^(<<<<<<< |>>>>>>> )" -g "!node_modules" -g "!.next" -g "!.git"; node -e "JSON.parse(require('fs').readFileSync('package.json','utf8')); console.log('package.json OK')"
	git add .
	git push
