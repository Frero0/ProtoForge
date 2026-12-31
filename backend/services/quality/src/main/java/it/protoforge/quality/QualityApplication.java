package it.protoforge.quality;

import java.security.Security;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class QualityApplication {
    public static void main(String[] args) {
        forgetAddressesSoon();
        SpringApplication.run(QualityApplication.class, args);
    }

    /**
     * Java remembers for 30 seconds the address of a name, and for 10 that a name does not exist: too long to find
     * again, within 10 seconds, a Production that came back with another address (ADR-0012). Java has one memory for the
     * whole process, so this holds for the database, the broker and Keycloak too: their new connections look the name up
     * more often, those already open do not change. It is read once, at the first name looked up: hence before Spring.
     */
    static void forgetAddressesSoon() {
        Security.setProperty("networkaddress.cache.ttl", "5");
        Security.setProperty("networkaddress.cache.negative.ttl", "5");
    }
}
