check:
	py -m ruff check .
run:
	npx wrangler dev

fix:
	py -m ruff check --fix
