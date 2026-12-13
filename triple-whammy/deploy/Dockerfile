FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends r-base-core r-cran-jsonlite r-cran-mice r-cran-survival && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY public ./public
COPY analysis ./analysis
COPY server.mjs validation.mjs ./
COPY deploy/preflight.mjs deploy/import-indexed.mjs ./deploy/
USER node
ENV TW_DATA_DIR=/var/lib/tw TW_PORT=8791 TMPDIR=/var/lib/tw
CMD ["sh","-c","node deploy/preflight.mjs && exec node server.mjs"]
