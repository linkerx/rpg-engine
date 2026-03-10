.PHONY: up down logs install clean

up:
	docker compose up -d --build

down:
	docker compose down

logs:
	docker compose logs -f

install:
	docker compose run --rm game npm install

clean:
	docker compose down -v
