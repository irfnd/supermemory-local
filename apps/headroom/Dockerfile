ARG HEADROOM_VERSION=0.46.0
FROM ghcr.io/headroomlabs-ai/headroom:${HEADROOM_VERSION}
# 9router calls /v1/compress from another container; the route 404s for non-loopback callers without
# ALLOW_REMOTE. Binding 0.0.0.0 without a token is acceptable only while no domain points here.
ENV HEADROOM_HOST=0.0.0.0 \
    HEADROOM_PORT=8787 \
    HEADROOM_COMPRESS_ALLOW_REMOTE=1 \
    HEADROOM_ALLOW_UNAUTHENTICATED_BIND=1 \
    HEADROOM_BEACON=off
EXPOSE 8787
