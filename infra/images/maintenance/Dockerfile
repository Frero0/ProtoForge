# Il JAR arriva già costruito e provato: qui si copia soltanto. Contesto: la radice della repository.
FROM eclipse-temurin:25.0.5.1_2-jre-noble@sha256:e1f573688f5faf6da5726c0edc3a52bfd8b160f512532ba3aa5a37a79d5c9ffb
COPY backend/services/maintenance/target/maintenance-0.0.1-SNAPSHOT.jar /app/service.jar
# Il profilo production rifiuta di partire se manca un valore. Lo heap è al massimo metà del limite di memoria (ADR-0011).
ENV SPRING_PROFILES_ACTIVE=production JDK_JAVA_OPTIONS=-XX:MaxRAMPercentage=50
USER 10001:10001
EXPOSE 8083
ENTRYPOINT ["java", "-jar", "/app/service.jar"]
ARG REVISION
LABEL org.opencontainers.image.source="https://github.com/Frero0/ProtoForge" org.opencontainers.image.revision="$REVISION"
