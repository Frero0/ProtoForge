# Il frontend arriva già compilato: qui si copia soltanto. Contesto: la radice della repository.
FROM nginx:1.30.9-alpine@sha256:83cc137be6094da4a311e2882a048eb15d463ff06250f4c05dd611d27468bdce
COPY infra/images/frontend/nginx.conf /etc/nginx/nginx.conf
COPY frontend/dist/ /srv/protoforge/
# Utente nginx dell'immagine ufficiale. Senza il suo script di avvio, che modifica file di root.
USER 101:101
EXPOSE 8443 9443
ENTRYPOINT ["nginx", "-g", "daemon off;"]
ARG REVISION
LABEL org.opencontainers.image.source="https://github.com/Frero0/ProtoForge" org.opencontainers.image.revision="$REVISION"
