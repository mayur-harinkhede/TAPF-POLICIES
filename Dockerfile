FROM node:22-bookworm-slim

ENV NEXT_TELEMETRY_DISABLED=1 \
    PYTHONIOENCODING=utf-8

# Install Python 3 + PyMuPDF + python-docx for PDF/DOCX extraction
RUN apt-get update && \
    apt-get install -y --no-install-recommends python3 python3-pip ca-certificates && \
    ln -sf /usr/bin/python3 /usr/bin/python && \
    pip3 install --no-cache-dir --break-system-packages "PyMuPDF>=1.23.26" "python-docx>=1.1.0" && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install ALL Node dependencies (including devDependencies like tailwindcss & typescript needed for next build)
COPY web/package.json web/package-lock.json ./web/
RUN cd web && NODE_ENV=development npm ci --include=dev --no-audit --no-fund

# Copy web app and Python PDF extractor
COPY web ./web
COPY document_service/extract_pdf.py ./document_service/extract_pdf.py

# Ensure local temp extraction folder exists
RUN mkdir -p /app/test_policies

# Optional build-time args for NEXT_PUBLIC_* passed by Render
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY

WORKDIR /app/web
RUN NODE_ENV=production npm run build

ENV NODE_ENV=production
EXPOSE 3000

CMD ["sh", "-c", "npx next start -H 0.0.0.0 -p ${PORT:-3000}"]
