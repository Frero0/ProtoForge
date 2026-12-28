# Stessa versione di infra/compose.yaml. Contesto: la radice della repository.
FROM quay.io/keycloak/keycloak:26.8.2@sha256:8671e6d0c04be1cbad611282a4f01180c548af08a2b028686b00245e90c24406
# Si fissano solo le scelte che Keycloak applica quando si costruisce. Indirizzi e credenziali arrivano all'avvio.
RUN /opt/keycloak/bin/kc.sh build --db=postgres --health-enabled=true --http-relative-path=/identity
USER 1000:0
CMD ["start", "--optimized"]
ARG REVISION
LABEL org.opencontainers.image.source="https://github.com/Frero0/ProtoForge" org.opencontainers.image.revision="$REVISION"
