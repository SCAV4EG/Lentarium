#!/usr/bin/env bash
# Простой скрипт генерации самоподписанного SSL-сертификата для локального HTTPS (ПР 4).
# Для реального домена на хостинге используется Let's Encrypt (certbot).

set -e
mkdir -p nginx/ssl

openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout nginx/ssl/key.pem \
  -out nginx/ssl/cert.pem \
  -subj "/C=RU/ST=Saint-Petersburg/L=Saint-Petersburg/O=Lentarium/CN=localhost"

echo "SSL-сертификаты успешно созданы в nginx/ssl/"
