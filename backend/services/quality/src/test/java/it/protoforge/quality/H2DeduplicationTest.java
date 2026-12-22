package it.protoforge.quality;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;

/** Quick check without Docker. PostgreSQL remains the reference: see PostgresDeduplicationTest and the races. */
@SpringBootTest
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:quality;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH;DB_CLOSE_DELAY=-1",
        "spring.datasource.username=sa", "spring.datasource.password=",
        // The session limits of the service are PostgreSQL settings.
        "spring.datasource.hikari.connection-init-sql=SELECT 1",
        // Never used: the test calls the application layer. It only avoids reading the keys of a real issuer.
        "spring.security.oauth2.resourceserver.jwt.jwk-set-uri=http://127.0.0.1:1/jwks"})
class H2DeduplicationTest extends DeduplicationCase {}
