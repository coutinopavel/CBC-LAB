FROM mcr.microsoft.com/playwright:v1.65.2-noble@sha256:d25b33f3d4d72b7cdc149823ebe8ced8df5d9cd2ceb543cfc92e1bfac071d2e5
RUN apt-get update -qq && apt-get install -y -qq --no-install-recommends libnss3-tools \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/cbc
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
RUN npm ci
COPY infrastructure/https-validacion/playwright/package*.json /opt/navegador/
RUN npm ci --prefix /opt/navegador --no-audit
COPY apps/api/ apps/api/
COPY infrastructure/https-validacion/*.mjs infrastructure/https-validacion/
ENV HOME=/tmp/perfil-cbc
CMD ["node", "--disable-warning=ExperimentalWarning", "infrastructure/https-validacion/navegador.mjs"]
