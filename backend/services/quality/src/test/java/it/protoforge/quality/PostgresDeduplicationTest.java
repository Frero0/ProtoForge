package it.protoforge.quality;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

@SpringBootTest
class PostgresDeduplicationTest extends DeduplicationCase {
    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) { QualityDatabase.register(registry); Tokens.register(registry); }
}
